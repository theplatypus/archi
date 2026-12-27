// A conversation without the door: the page is played by the test, the agent is a program of its own.
import { join } from "node:path";
import type { ChatFile, HelperMessage } from "../../src/bridge/chat";
import { ports } from "../../src/bridge/messages";
import { makeCode } from "../../src/bridge/proof";
import { type Agent, Lacks, type Lacking } from "../../src/chat/agent";
import { codex } from "../../src/chat/agents/codex";
import { converse } from "../../src/chat/conversation";
import { TestPage } from "../mcp/test-page";
import type { Program } from "./helper-program";

/** Answers and failures are read as those of Codex. Nobody signs in. */
export const { readCall, readFailure } = codex({
  signIn: { open: () => Promise.resolve(true), pass: () => Promise.resolve(undefined), forget: () => {}, signOut: () => Promise.resolve(true) },
  adapter: [],
});

export interface Pretend {
  missing?: Lacking | undefined;
  /** The number of the start whose pass has ended. */
  ended?: number;
  env?: Record<string, string>;
  signIn?: Agent["signIn"];
}

/** `pretend` may be changed while they talk. */
export function talk({ program }: Program, pretend: Pretend = {}, patience?: number, other?: Agent) {
  const said: HelperMessage[] = [];
  let isClosed = false;
  let starts = 0;
  let folder = "";
  const agent: Agent = other ?? {
    name: "Codex",
    signIn: pretend.signIn ?? (() => Promise.resolve(true)),
    prepare: (given) => {
      folder = given;
      const number = ++starts;
      if (pretend.missing) return Promise.reject(new Lacks(pretend.missing));
      return Promise.resolve({
        command: process.execPath,
        args: [join(import.meta.dirname, "pretend-agent.ts")],
        env: { PATH: "/usr/bin:/bin", ACCESS_TOKEN: `pass ${number}`, ...pretend.env },
        isGood: () => pretend.ended !== number,
      });
    },
    readCall,
    readFailure,
  };
  const service = converse(
    { say: (message) => void said.push(message), close: () => void (isClosed = true) },
    { agent, role: (name, ...args) => [process.execPath, program, name, ...args], ...(patience !== undefined && { patience }) },
  );
  const code = makeCode();

  /** Waits for the next message of a kind, and takes everything up to it. */
  async function until<Type extends HelperMessage["type"]>(type: Type): Promise<Extract<HelperMessage, { type: Type }>> {
    const started = Date.now();
    for (;;) {
      const at = said.findIndex((message) => message.type === type);
      if (at >= 0) return said.splice(0, at + 1).at(-1) as Extract<HelperMessage, { type: Type }>;
      if (Date.now() - started > 8_000) throw new Error(`No ${type}, but ${JSON.stringify(said)}`);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  /** What the agent answers, and how it ended. */
  async function ask(text: string, files: ChatFile[] = []) {
    service.hear({ type: "prompt", text, files });
    const outcome = async () => {
      const started = Date.now();
      while (!said.some(({ type }) => type === "done")) {
        if (Date.now() - started > 8_000) throw new Error(`No end, but ${JSON.stringify(said)}`);
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      return said.splice(0, said.findIndex(({ type }) => type === "done") + 1);
    };
    const heard = await outcome();
    const last = heard.at(-1);
    return {
      text: heard.map((message) => (message.type === "text" ? message.text : "")).join(""),
      actions: heard.flatMap((message) => (message.type === "action" ? [message] : [])),
      outcome: last?.type === "done" ? last.outcome : undefined,
    };
  }

  return {
    service,
    code,
    said,
    until,
    ask,
    folder: () => folder,
    isClosed: () => isClosed,
    start: () => service.hear({ type: "start", code }),
    /** Starts the agent, and waits until it can answer. */
    begin: async () => {
      service.hear({ type: "start", code });
      return until("ready");
    },
    /** The plan, whose user approves. */
    approve: async (permission: "change" | "look" = "change") => {
      for (;;) {
        for (const port of ports) {
          const page = await TestPage.enter(port).catch(() => undefined);
          if (!page) continue;
          // Other tools may be there, which wait for another page.
          const isRight = await Promise.race([page.prove(code).catch(() => undefined), new Promise<undefined>((resolve) => setTimeout(resolve, 200, undefined))]);
          if (isRight) {
            page.approve(permission);
            return page;
          }
          page.close();
        }
      }
    },
  };
}
