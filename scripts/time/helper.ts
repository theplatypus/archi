// The real helper with the real Codex and the ChatGPT plan of whoever runs it, but with pairings of its own and no window of the system.
// It only lets in the page whose sign the script has seen.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { signInWithChatGpt } from "../../src/chat/agents/chatgpt-sign-in";
import { codex } from "../../src/chat/agents/codex";
import { runHelper } from "../../src/chat/helper";
import { playRole } from "../../src/chat/roles";

const [name, ...args] = process.argv.slice(2);
const role = (which: string, ...given: readonly string[]) => [process.execPath, fileURLToPath(import.meta.url), which, ...given];

if (!playRole(name, args)) {
  const folder = process.env["TIME_FOLDER"] ?? "";
  const signIn = signInWithChatGpt({ file: join(homedir(), "Library/Application Support/Archi Chat/chatgpt.json"), openPage: () => {} });
  await runHelper({
    pairings: join(folder, "pairings.json"),
    ask: async (sign, signal) => {
      writeFileSync(join(folder, "sign"), sign);
      const allowed = join(folder, "allowed");
      while (!signal.aborted && !existsSync(allowed)) await wait(50);
      return !signal.aborted && readFileSync(allowed, "utf8") === sign;
    },
    agent: codex({ signIn, adapter: role("adapt") }),
    role,
  });
}
