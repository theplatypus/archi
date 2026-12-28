// Puts the licence of Archi, and those of the packages whose code is inside, at the top of each built file. People pass these files on
// alone, without this folder.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import type { Plugin } from "vite";

const root = resolve(import.meta.dirname, "..");
const IS_NOTICE = /^(licen[cs]e|copying|notice)/i;

/** The folder of the package that a module is from. Nothing for Archi's own ones, and for what the build adds. */
function packageOf(id: string): string | undefined {
  return /^([^\0].*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1];
}

interface Notice {
  readonly name: string;
  readonly text: string;
}

/** The packages whose code a package brings inside its own files, as the comments there say. */
function packagesIn(file: string): string[] {
  const names = readFileSync(file, "utf8").matchAll(/^\/\/(?:#region)? ?(?:\S*\/)?node_modules\/((?:@[^/\s]+\/)?[^/\s]+)\//gm);
  return [...new Set(Array.from(names, ([, name = ""]) => name))];
}

/** Its folder, or its name when it isn't installed by itself. Then its licence is in the folder `licences`. */
const placeOf = (name: string, within: string) => [join(within, "node_modules", name), join(root, "node_modules", name)].find((folder) => existsSync(folder)) ?? name;

/** Stops the build when there is none: such a package may not be passed on just like that. */
function noticeOf(folder: string): Notice {
  if (!isAbsolute(folder)) {
    const copy = join(root, "licences", `${folder.replace("/", "+")}.txt`);
    if (!existsSync(copy)) throw new Error(`${folder} is inside another package, without its licence. Put the licence into ${copy}.`);
    return { name: folder, text: readFileSync(copy, "utf8").trim() };
  }
  const { name, version } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { name: string; version: string };
  const files = readdirSync(folder).filter((file) => IS_NOTICE.test(file)).toSorted();
  if (files.length === 0) throw new Error(`${name} has no licence in its folder. Look which one it has before it goes into Archi.`);
  return { name: `${name} ${version}`, text: files.map((file) => readFileSync(join(folder, file), "utf8").trim()).join("\n\n") };
}

/** Many packages have the same text, which is there once. */
function noticesOf(folders: Iterable<string>): string {
  const byText = Map.groupBy([...folders].toSorted().map(noticeOf), ({ text }) => text);
  const line = "-".repeat(78);
  return [
    readFileSync(join(root, "NOTICE"), "utf8").trim(),
    ...[...byText].map(([text, notices]) => `${notices.map(({ name }) => name).join(", ")}\n\n${text}`),
    readFileSync(join(root, "LICENSE"), "utf8").trim(),
  ].join(`\n\n${line}\n\n`);
}

/** Has to come after everything that changes the files. */
export function addNotices(): Plugin {
  const folders = new Set<string>();
  return {
    name: "archi:notices",
    apply: "build",
    enforce: "post",
    renderChunk(_code, chunk) {
      for (const [id, { renderedLength }] of Object.entries(chunk.modules)) {
        const folder = renderedLength > 0 ? packageOf(id) : undefined;
        if (folder === undefined) continue;
        folders.add(folder);
        for (const name of packagesIn(id.replace(/\?.*/, ""))) folders.add(placeOf(name, folder));
      }
      return null;
    },
    // Also in this order, because the page takes in its script in this step.
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const text = noticesOf(folders);
        for (const file of Object.values(bundle)) {
          if (file.type === "chunk") file.code = `/*!\n${text.replaceAll("*/", "* /")}\n*/\n${file.code}`;
          else if (file.fileName.endsWith(".html")) file.source = String(file.source).replace(/^<!doctype html>/i, (start) => `${start}\n<!--\n${text.replaceAll(/--(!?)>/g, "-- $1>")}\n-->`);
        }
      },
    },
  };
}
