import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type Plan, computed, readProject, samePlan, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { LEFT, partitioned, withLock } from "./build";

const contracts = resolve(import.meta.dirname, "../../specs/001-draw-and-reshape/contracts");
const example = readFileSync(resolve(contracts, "example.archi"), "utf8");
const schema = z.fromJSONSchema(JSON.parse(readFileSync(resolve(contracts, "project-file.schema.json"), "utf8")));

const awkward: Plan = {
  ...withLock(partitioned(1_000 / 3), LEFT),
  rooms: [{ name: 'Léa\'s "den"\n— 居間', x: 0.1 + 0.2, y: 4_000 }],
};

describe("saving and opening", () => {
  test.each([
    ["the rectangle", startingPlan("rectangle")],
    ["the L-shape", startingPlan("l-shape")],
    ["a blank plan", startingPlan("blank")],
    ["a partition, a lock, a long number and a strange name", awkward],
  ])("%s comes back identical, and matches the documented schema", (_name, plan) => {
    const text = writeProject(plan);
    expect(schema.safeParse(JSON.parse(text)).success).toBe(true);
    const reading = readProject(text);
    expect(reading).toEqual({ plan });
    expect("plan" in reading && samePlan(reading.plan, plan)).toBe(true);
  });

  test("the documented example opens, and is written the same way", () => {
    const reading = readProject(example);
    if (!("plan" in reading)) throw new Error(reading.problem);
    expect(writeProject(reading.plan)).toBe(example);
    expect(reading.plan.walls.get("w4")?.locked).toBe(true);
    const rooms = computed(reading.plan).rooms.map(({ name, area }) => [name, (area / 1e6).toFixed(1)]);
    expect(rooms).toEqual(expect.arrayContaining([["Kitchen", "31.7"], ["Living room", "47.7"]]));
  });
});

const NOT_A_PROJECT = "This file isn't an Archi project.";
const DAMAGED = "This project is damaged and can't be opened.";

type Item = Record<string, unknown>;
interface Content extends Item {
  corners: Item[];
  walls: Item[];
  rooms: Item[];
}

/** The example after a change that nothing in Archi would make. */
function broken(change: (content: Content) => void): string {
  const content = JSON.parse(example) as Content;
  change(content);
  return JSON.stringify(content);
}
const set = (list: "corners" | "walls" | "rooms", index: number, values: Item) =>
  broken((content) => Object.assign(content[list][index] ?? {}, values));

describe("refusals", () => {
  test.each([
    ["nothing", ""],
    ["text", "Hello"],
    ["a number", "12"],
    ["null", "null"],
    ["a list", "[]"],
    ["other JSON", '{ "version": 1 }'],
    ["another format", broken((content) => Object.assign(content, { format: "kozikaza" }))],
    ["half a file", example.slice(0, 400)],
  ])("%s isn't a project", (_name, text) => {
    expect(readProject(text)).toEqual({ problem: NOT_A_PROJECT });
  });

  test.each([0, 2, 99])("format %d isn't supported, whatever else is in the file", (version) => {
    const problem = `This project uses format ${version}. This version of Archi opens format 1.`;
    expect(readProject(broken((content) => Object.assign(content, { version, corners: "new" })))).toEqual({ problem });
  });

  test.each([
    ["no version", broken((content) => delete content["version"])],
    ["a version in words", broken((content) => Object.assign(content, { version: "one" }))],
    ["another unit", broken((content) => Object.assign(content, { unit: "cm" }))],
    ["no walls", broken((content) => delete (content as Item)["walls"])],
    ["an unknown field", broken((content) => Object.assign(content, { doors: [] }))],
    ["an unknown field in a wall", set("walls", 0, { colour: "red" })],
    ["a thickness below the limit", set("walls", 0, { thickness: 9 })],
    ["a thickness above the limit", set("walls", 0, { thickness: 2_001 })],
    ["an unknown kind", set("walls", 0, { kind: "hedge" })],
    ["an unknown reference", set("walls", 0, { reference: "top" })],
    ["a lock that isn't yes or no", set("walls", 0, { locked: 1 })],
    ["an id that isn't allowed", set("corners", 0, { id: "Corner 1" })],
    ["a position too far away", set("corners", 0, { x: 10_000_001 })],
    ["a position that isn't a number", example.replace('"x": 0,', '"x": 1e999,')],
    ["an empty room name", set("rooms", 0, { name: "" })],
    ["a long room name", set("rooms", 0, { name: "x".repeat(61) })],
    ["two corners with one id", set("corners", 1, { id: "c1" })],
    ["two walls with one id", set("walls", 1, { id: "w1" })],
    ["a wall without its corner", set("walls", 0, { end: "c9" })],
    ["a wall from a corner to itself", set("walls", 0, { end: "c1" })],
    ["a corner without a wall", broken(({ corners }) => corners.push({ id: "c9", x: 1, y: 1 }))],
    ["a corner attached to nothing", set("corners", 4, { attachedTo: "w9" })],
    ["a corner attached to its own wall", set("corners", 4, { attachedTo: "w5" })],
    ["a corner beside the wall it is attached to", set("corners", 4, { y: 10 })],
    ["walls that cross", set("corners", 2, { x: -5_000 })],
    ["a wall that is too short", set("corners", 1, { x: 50 })],
  ])("%s: damaged", (_name, text) => {
    expect(readProject(text)).toEqual({ problem: DAMAGED });
  });
});
