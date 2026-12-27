// The helper as the build makes it, from the code as it is now, with an agent played by the test.
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "vite";

const root = resolve(import.meta.dirname, "../..");

export interface Program {
  readonly program: string;
  readonly remove: () => void;
}

export async function buildHelper(): Promise<Program> {
  const folder = mkdtempSync(join(tmpdir(), "archi-helper-"));
  await build({
    root,
    configFile: join(root, "vite.chat.config.ts"),
    logLevel: "error",
    build: { outDir: folder, ssr: join(import.meta.dirname, "pretend-helper.ts") },
  });
  return { program: join(folder, "archi-chat.mjs"), remove: () => rmSync(folder, { recursive: true }) };
}

export interface Helper {
  readonly process: ChildProcess;
  /** Changes what happens next, see pretend-helper.ts. */
  readonly set: (name: "missing" | "answer", value: string) => void;
  readonly folder: string;
  readonly hasEnded: () => boolean;
  readonly end: () => Promise<void>;
}

export function startHelper({ program }: Program): Helper {
  const folder = mkdtempSync(join(tmpdir(), "archi-pretend-"));
  const child = spawn(process.execPath, [program], {
    env: { PATH: "/usr/bin:/bin", TMPDIR: tmpdir(), PRETEND_FOLDER: folder, PRETEND_AGENT: join(import.meta.dirname, "pretend-agent.ts"), OPENAI_API_KEY: "a key of the user" },
    stdio: "ignore",
  });
  const hasEnded = () => child.exitCode !== null || child.signalCode !== null;
  return {
    process: child,
    folder,
    hasEnded,
    set: (name, value) => writeFileSync(join(folder, name), value),
    end: async () => {
      if (!hasEnded()) {
        child.kill();
        await once(child, "exit");
      }
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
