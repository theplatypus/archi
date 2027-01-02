// Which files of the 3D view may use what. See plan.md of the 3D view.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const root = resolve(import.meta.dirname, "../../..");
const filesIn = (folder: string) =>
  readdirSync(resolve(root, folder), { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => ({ name: `${folder}/${name}`, text: readFileSync(resolve(root, folder, name), "utf8") }));
const importsOf = (text: string) => [...text.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map(([, from = ""]) => from);

const [editor, ui] = [filesIn("src/editor/solid"), filesIn("src/ui/solid")];
const RENDERER = "src/ui/solid/renderer.ts";

test("there is something to check", () => expect([editor.length, ui.length]).toEqual([expect.any(Number), expect.any(Number)]));

test("shapes, scene and viewpoint know nothing of the store, the page or Three.js", () => {
  for (const { name, text } of editor) {
    expect(importsOf(text).filter((from) => /^three|\/ui\/|store|^react/.test(from)), name).toEqual([]);
    expect(text, name).not.toMatch(/\b(document|window)\./);
  }
});

test("only the renderer uses Three.js, and it knows nothing of homes", () => {
  const users = filesIn("src").filter(({ text }) => importsOf(text).some((from) => from.startsWith("three")));
  expect(users.map(({ name }) => name)).toEqual([RENDERER]);
  expect(importsOf(users[0]?.text ?? "")).toEqual(["three", "../../editor/solid/shapes"]);
});

test("colours are only written in their list", () => {
  for (const { name, text } of [...editor, ...ui]) {
    if (!name.endsWith("/colours.ts")) expect(text.match(/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(/gi), name).toBeNull();
  }
});

test("nothing changes a home except through a command", () => {
  // The functions of core that make another home or plan are only reached through a session.
  for (const { name, text } of [...editor, ...ui]) {
    expect(importsOf(text).filter((from) => /core\/./.test(from)), name).toEqual([]);
    expect(text, name).not.toMatch(/\b(runCommand|new Session|readProject)\b/);
    expect(text, name).not.toMatch(/\b(plan|home)\.\w+(\.(set|delete|clear|push|splice|sort|reverse)\(|\s*=[^=>])/);
  }
});
