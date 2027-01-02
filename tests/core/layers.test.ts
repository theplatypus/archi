// What may use what inside the core. See "Structure Decision" in plan.md of several levels.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { capabilityOf } from "../../src/core";

const core = resolve(import.meta.dirname, "../../src/core");
const filesIn = (folder: string) => readdirSync(resolve(core, folder)).map((name) => ({ name, text: readFileSync(resolve(core, folder, name), "utf8") }));
const importsOf = (text: string) => [...text.matchAll(/^import [^;]*;/gms)].map(([line]) => line).join("\n");

test("a plan knows nothing of the home it is in", () => {
  const files = filesIn("plan");
  expect(files.length).toBeGreaterThan(8);
  for (const { name, text } of files) expect(importsOf(text), name).not.toContain("/home/");
});

/** What only warns or shows. */
const ONLY_SHOWN = /coverings"|too-tall"|\b(partsApart|gapTo|outsideFaces)\b/;

test("no rule, and no command that changes something, asks for what only warns or shows", () => {
  const rules = filesIn("plan").filter(({ name }) => ["rules.ts", "pieces.ts", "openings.ts", "names.ts", "steps.ts"].includes(name));
  const commands = filesIn("commands").filter(({ name }) => capabilityOf(name.replace(".ts", "")) !== "read");
  expect(rules).toHaveLength(5);
  expect(commands.length).toBeGreaterThan(20);
  for (const { name, text } of [...rules, ...commands]) expect(importsOf(text), name).not.toMatch(ONLY_SHOWN);
  // What a plan allows doesn't depend on heights.
  for (const { name, text } of rules) expect(importsOf(text), name).not.toMatch(/\/(levels|standing|keep-levels)"/);
  // Guards against a test that can't fail.
  expect(importsOf(filesIn("commands").find(({ name }) => name === "describe-plan.ts")?.text ?? "")).toMatch(ONLY_SHOWN);
});
