// Starts an agent so that it can always be ended, with everything that it has started: when the chat closes, and also
// when this program is ended by force. A second small program stays beside the agent for that. See contracts/agent.md.
import { type ChildProcess, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { Socket } from "node:net";
import type { Duplex, Readable, Writable } from "node:stream";

/** Milliseconds that an agent has to end by itself. */
const GRACE = 1_000;

export interface Command {
  readonly command: string;
  readonly args: readonly string[];
  /** All of it: nothing is added. */
  readonly env: Readonly<Record<string, string>>;
}

export interface Running {
  readonly input: Writable;
  readonly output: Readable;
  /** When nothing of it runs any more, for whatever reason. */
  readonly ended: Promise<void>;
  /** Its folder is deleted too, unless the same conversation goes on with another start. */
  readonly end: (keepsFolder?: boolean) => Promise<void>;
}

/** `keeper` is what starts this program with the role of `keep`. */
export function start({ command, args, env }: Command, { keeper, folder, cwd }: { readonly keeper: readonly string[]; readonly folder: string; readonly cwd: string }): Running {
  const [program = "", ...role] = keeper;
  // Away from this program, so that a signal to it doesn't end the keeper before its work is done.
  const child = spawn(program, [...role, folder, command, ...args], { cwd, env: { ...env }, detached: true, stdio: ["pipe", "pipe", "ignore", "pipe"] });
  const [input, output, , control] = child.stdio as unknown as [Writable, Readable, null, Duplex];
  // Writing to a program that has just ended.
  input.on("error", () => {});
  control.on("error", () => {});
  let group: number | undefined;
  control.on("data", (data: Buffer) => (group = Number(data.toString())));
  let keepsFolder = false;
  const ended = gone(child).then(() => {
    // When the keeper itself was ended by force, this does its work.
    if (group !== undefined) endGroup(group);
    if (!keepsFolder) remove(folder);
  });
  return {
    input,
    output,
    ended,
    end: (keeps = false) => {
      keepsFolder = keeps;
      input.end();
      control.end(keeps ? "keep the folder" : "");
      return ended;
    },
  };
}

/** The role of the second program: starts the agent, and ends it as soon as the first one lets go. */
export function keep([folder = "", command = "", ...args]: readonly string[]): void {
  // In a group of its own, which its children share.
  const agent = spawn(command, args, { detached: true, stdio: ["inherit", "inherit", "ignore"] });
  const control = new Socket({ fd: 3 });
  let keepsFolder = false;
  let isOver = false;
  const finish = () => {
    if (agent.pid !== undefined) endGroup(agent.pid);
    if (!keepsFolder) remove(folder);
    process.exit();
  };
  const stop = () => {
    if (isOver) return;
    isOver = true;
    setTimeout(finish, GRACE);
  };
  if (agent.pid !== undefined) control.write(String(agent.pid));
  control.on("data", () => (keepsFolder = true));
  control.on("error", stop);
  control.on("end", stop);
  control.on("close", stop);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, stop);
  void gone(agent).then(finish);
}

const gone = (child: ChildProcess) =>
  new Promise<void>((resolve) => {
    child.once("error", () => resolve());
    child.once("exit", () => resolve());
  });

function endGroup(leader: number): void {
  try {
    process.kill(-leader, "SIGKILL");
  } catch {
    // Nothing of it is left.
  }
}

const remove = (folder: string) => rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
