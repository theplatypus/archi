// The smaller programs that the helper needs beside itself. They are in the same file, started with the name of their role.
import { adapt } from "./agents/codex";
import { keep } from "./processes";
import { serveTools } from "./tools";

/** False when it isn't one of them. */
export function playRole(name: string | undefined, args: readonly string[]): boolean {
  if (name === "keep") keep(args);
  else if (name === "tools") serveTools(args[0] ?? "");
  else if (name === "adapt") void adapt();
  else return false;
  return true;
}
