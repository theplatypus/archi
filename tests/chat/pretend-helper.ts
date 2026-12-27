// The real helper with the pretend agent, and without the window of the system. Built like the real one.
// Its settings come from the environment, so that the program for users has none for tests.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Lacks, type Agent, type Lacking } from "../../src/chat/agent";
import { codex } from "../../src/chat/agents/codex";
import { runHelper } from "../../src/chat/helper";
import { playRole } from "../../src/chat/roles";

/** Files in this folder say what happens: `missing`, `answer`. */
const folder = process.env["PRETEND_FOLDER"] ?? "";
const said = (name: string) => (existsSync(join(folder, name)) ? readFileSync(join(folder, name), "utf8") : undefined);

const [name, ...args] = process.argv.slice(2);
const role = (which: string, ...given: readonly string[]) => [process.execPath, fileURLToPath(import.meta.url), which, ...given];

/** Its answers and failures are read as those of Codex are. */
const { readCall, readFailure } = codex({
  signIn: { open: () => Promise.resolve(true), pass: () => Promise.resolve(undefined), forget: () => {}, signOut: () => Promise.resolve(true) },
  adapter: [],
});

let starts = 0;
const agent: Agent = {
  name: "Codex",
  signIn: () => {
    writeFileSync(join(folder, "missing"), "");
    return Promise.resolve(true);
  },
  prepare: () => {
    const missing = said("missing");
    if (missing) return Promise.reject(new Lacks(missing as Lacking));
    return Promise.resolve({
      command: process.execPath,
      args: [process.env["PRETEND_AGENT"] ?? ""],
      env: { PATH: "/usr/bin:/bin", ACCESS_TOKEN: `pass ${++starts}` },
      isGood: () => true,
    });
  },
  readCall,
  readFailure,
};

if (!playRole(name, args)) {
  await runHelper({
    pairings: join(folder, "pairings.json"),
    ask: (sign) => {
      writeFileSync(join(folder, "sign"), sign);
      return Promise.resolve(said("answer") !== "no");
    },
    agent,
    role,
  });
}
