// One page, one agent and one connection to the plan, from the start of a chat to its end.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { HelperMessage, Outcome, Prompt } from "../bridge/chat";
import { type Door, openDoor } from "../mcp/door";
import { type Talk, talkTo } from "./acp";
import { type Agent, Lacks, Offline } from "./agent";
import type { Request, Service, Visitor } from "./door";
import { type Running, start } from "./processes";
import { takeRequests } from "./tools";

export interface ConversationSettings {
  readonly agent: Agent;
  /** What starts this program with another role. */
  readonly role: (name: "keep" | "tools", ...args: readonly string[]) => readonly string[];
  /** Milliseconds that the agent has to stop when it is asked to. */
  readonly patience?: number;
}

/** The agent while it runs. */
interface Current {
  readonly running: Running;
  readonly talk: Talk;
  readonly isGood: () => boolean;
}

export function converse({ say, close }: Visitor, { agent, role, patience = 5_000 }: ConversationSettings): Service {
  let state: "new" | "starting" | "sign-in" | "ready" | "working" | "over" = "new";
  const gone = new AbortController();
  let folder: string | undefined;
  let door: Door | undefined;
  let stopTaking: (() => void) | undefined;
  /** Set as soon as it is started, before it can talk. */
  let running: Running | undefined;
  let current: Current | undefined;
  /** To go on with the same conversation after another start. */
  let session: string | undefined;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;

  const isOver = () => state === "over";

  function end(message?: HelperMessage): void {
    if (isOver()) return;
    state = "over";
    if (message) say(message);
    gone.abort();
    clearTimeout(stopTimer);
    if (running) void running.end();
    else removeFolder();
    stopTaking?.();
    door?.close();
    close();
  }

  const removeFolder = () => {
    if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
  };

  /** The connection to the plan, as for any assistant: the page asks its user. */
  async function reachPlan(code: string): Promise<void> {
    door = await openDoor();
    if (!door) throw new Error("Too many assistants are running");
    if (isOver()) return door.close();
    void enter(door, code);
  }

  async function enter({ connect }: Door, code: string): Promise<void> {
    for (;;) {
      const { status } = await connect(code, agent.name);
      if (isOver() || status === "connected") return;
      // The page ends the chat itself when the user refuses.
      if (status !== "waiting") return end({ type: "ended" });
    }
  }

  /** Starts the agent, or starts it again for the same conversation. */
  async function startAgent(): Promise<Current> {
    if (folder === undefined) {
      folder = mkdtempSync(join(tmpdir(), "archi-chat-"));
      mkdirSync(join(folder, "work"));
      stopTaking = await takeRequests(join(folder, "plan"), (request) => door?.ask(request) ?? Promise.resolve({ status: "not-connected" }));
    }
    const { isGood, ...command } = await agent.prepare(folder);
    if (isOver()) {
      // Written after the end.
      removeFolder();
      throw new Error("The chat is over");
    }
    const cwd = join(folder, "work");
    const started = start(command, { keeper: role("keep"), folder, cwd });
    running = started;
    // By itself, or by force.
    void started.ended.then(() => {
      if (running === started) end({ type: "ended" });
    });
    const talk = await talkTo(started, { agent, cwd, tools: role("tools", join(folder, "plan")), session });
    return { running: started, talk, isGood };
  }

  async function begin(code: string): Promise<void> {
    state = "starting";
    // Not before: the user only has to approve an agent that can answer. The plan then waits for them, while the agent starts.
    current = await prepared(startAgent);
    if (isOver()) return;
    if (!door) await reachPlan(code);
    if (isOver()) return;
    state = "ready";
    say({ type: "ready", name: current.talk.name, pictures: current.talk.pictures });
  }

  /** Tries again after the user has signed in, when that is what is missing. */
  async function prepared<Result>(what: () => Promise<Result>): Promise<Result> {
    for (;;) {
      try {
        return await what();
      } catch (error) {
        if (!(error instanceof Lacks) || error.what !== "sign-in" || isOver()) throw error;
        await signedIn();
      }
    }
  }

  let askToSignIn: (() => void) | undefined;

  async function signedIn(): Promise<void> {
    const before = state;
    let isDone = false;
    while (!isDone && !isOver()) {
      state = "sign-in";
      say({ type: "missing", what: "sign-in" });
      let attempt = new AbortController();
      isDone = await new Promise<boolean>((resolve) => {
        gone.signal.addEventListener("abort", () => resolve(false), { once: true });
        askToSignIn = () => {
          // Again, when the page of the service was closed: only the last one counts.
          attempt.abort();
          const mine = (attempt = new AbortController());
          void agent.signIn(AbortSignal.any([mine.signal, gone.signal])).then((done) => {
            if (!mine.signal.aborted) resolve(done);
          });
        };
      });
      askToSignIn = undefined;
    }
    if (!isOver()) state = before;
  }

  async function answer(prompt: Prompt): Promise<Outcome> {
    if (!current?.isGood()) {
      const before = current?.running;
      current = undefined;
      // Not the end of the chat.
      running = undefined;
      await before?.end(true);
      current = await startAgent();
    }
    const heard = {
      text: (text: string) => say({ type: "text", text }),
      action: (action: Omit<Extract<HelperMessage, { type: "action" }>, "type">) => say({ type: "action", ...action }),
    };
    // Before the first request, there is nothing to go on with.
    ({ session } = current.talk);
    return { reason: await current.talk.prompt(prompt, heard) };
  }

  async function work(prompt: Prompt): Promise<void> {
    state = "working";
    let isStopped = false;
    stop = () => {
      isStopped = true;
      current?.talk.stop();
      stopTimer ??= setTimeout(() => end({ type: "ended" }), patience);
    };
    let outcome: Outcome;
    try {
      outcome = await answer(prompt);
    } catch (error) {
      const failure = readFailure(error);
      if (failure instanceof Lacks) {
        if (failure.what !== "sign-in") return end({ type: "missing", what: failure.what });
        // The page gives the request back to its user. The next one starts the agent again.
        endStop();
        await signedIn();
        if (isOver()) return;
        const { name, pictures } = current?.talk ?? { name: agent.name, pictures: true };
        const before = running;
        running = current = undefined;
        await before?.end(true);
        state = "ready";
        return say({ type: "ready", name, pictures });
      }
      outcome = failure;
    }
    // An agent that breaks off may have ended, which says more.
    if (outcome.reason === "failed") await Promise.race([running?.ended, new Promise((resolve) => setTimeout(resolve, 300))]);
    endStop();
    if (isOver()) return;
    state = "ready";
    say({ type: "done", outcome: isStopped ? { reason: "stopped" } : outcome });
  }

  let stop: (() => void) | undefined;

  /** Nothing is being answered, so there is nothing to stop. */
  function endStop(): void {
    clearTimeout(stopTimer);
    stopTimer = stop = undefined;
  }

  const readFailure = (error: unknown) => (error instanceof Lacks ? error : error instanceof Offline ? ({ reason: "offline" } as const) : agent.readFailure(error));

  function fail(error: unknown): void {
    if (error instanceof Lacks) end({ type: "missing", what: error.what });
    else end({ type: "ended" });
  }

  return {
    hear(request: Request) {
      if (request.type === "start" && state === "new") begin(request.code).catch(fail);
      else if (request.type === "sign-in" && askToSignIn) askToSignIn();
      else if (request.type === "prompt" && state === "ready") work({ text: request.text, files: request.files }).catch(fail);
      // Too late is no mistake: the answer may have just ended.
      else if (request.type === "stop") stop?.();
      else if (request.type !== "sign-in") end();
    },
    end: () => end(),
  };
}
