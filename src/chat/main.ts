// Archi Chat, the program that lets the page talk to an agent on this computer. It starts itself again for the smaller parts,
// so that everything is in one file. It ends by itself when no page uses it.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { signInWithChatGpt } from "./agents/chatgpt-sign-in";
import { codex } from "./agents/codex";
import { askInWindow } from "./ask-in-window";
import { runHelper } from "./helper";
import { playRole } from "./roles";

const folder = join(homedir(), "Library/Application Support/Archi Chat");
const role = (name: string, ...args: readonly string[]) => [process.execPath, fileURLToPath(import.meta.url), name, ...args];
const signIn = signInWithChatGpt({ file: join(folder, "chatgpt.json"), openPage: (address) => void execFile("/usr/bin/open", [address]) });

const [name, ...args] = process.argv.slice(2);
if (name === "sign-out") {
  console.log((await signIn.signOut()) ? "Signed out." : "The pass is deleted here, but OpenAI couldn't be told. Remove Archi in the settings of ChatGPT.");
} else if (!playRole(name, args)) {
  await runHelper({ pairings: join(folder, "pairings.json"), ask: askInWindow, agent: codex({ signIn, adapter: role("adapt") }), role });
}
