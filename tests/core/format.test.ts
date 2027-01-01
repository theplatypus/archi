import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type Plan, computed, coveringsIn, readProject, samePlan, writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { LEFT, TOP, partitioned, rectangle, withLock, withOpening, withPiece } from "./build";

const contracts = resolve(import.meta.dirname, "../../specs/007-window-openings/contracts");
const earlier = readFileSync(resolve(contracts, "../../001-draw-and-reshape/contracts/example.archi"), "utf8");
const openingsOnly = readFileSync(resolve(contracts, "../../002-doors-and-windows/contracts/example.archi"), "utf8");
const furnished = readFileSync(resolve(contracts, "../../005-furniture/contracts/example.archi"), "utf8");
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
    ["a door, a window and a plain opening", withOpening(withOpening(withOpening(awkward, "o1", TOP, 2_000 / 3 + 1_000, "door"), "o2", TOP, 5_000.123_456), "o3", LEFT, 4_000, "plain")],
    ["a window of every type", ["a", "b", "c", "d", "e"].reduce((plan, id, i) => {
      const window = withOpening(plan, id, LEFT, 800 + i * 1_500).openings.get(id);
      const type = (["single", "double", "sliding", "tilting", "fixed"] as const)[i];
      return window?.kind === "window" && type ? { ...plan, openings: new Map(plan.openings).set(id, { ...window, type, hinges: "end", opensTo: "left", alsoTilts: i % 2 === 0 }) } : plan;
    }, rectangle)],
    ["pieces at an angle, with a strange name, and in front of a window", withPiece(withPiece(withPiece(withOpening(awkward, "o1", TOP, 2_000), "f1", 2_000, 300, { height: 2_000 }), "f2", 2_000.123_456, 5_000, { angle: 100 / 3, width: 1_234.5, depth: 1_987, height: 456, aboveFloor: 12, name: 'Léa\'s "bed"\n— 床', kind: "single-bed" }), "f3", 20_000, 0)],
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
    expect([...reading.plan.openings.values()].map((opening) => (opening.kind === "plain" ? "plain" : `${opening.type} ${opening.kind}`))).toEqual([
      "single door", "sliding door", "double door", "double window", "sliding window", "plain", "double window", "single window", "tilting window", "fixed window",
    ]);
    expect([...reading.plan.pieces.values()].map(({ kind, name }) => name ?? kind)).toEqual(["sink-unit", "base-cabinet", "wall-cabinet", "Grandmother's table", "chair", "double-bed", "wardrobe", "Outside"]);
    expect(coveringsIn(reading.plan).map(({ piece, opening }) => [piece, opening])).toEqual([["f2", "o4"]]);
    const rooms = computed(reading.plan).rooms.map(({ name, area }) => [name, (area / 1e6).toFixed(1)]);
    expect(rooms).toEqual(expect.arrayContaining([["Kitchen", "31.7"], ["Bedroom", "47.7"]]));
  });
});

const NOT_A_PROJECT = "This file isn't an Archi project.";
const DAMAGED = "This project is damaged and can't be opened.";

type Item = Record<string, unknown>;
interface Content extends Item {
  corners: Item[];
  walls: Item[];
  openings: Item[];
  pieces: Item[];
  rooms: Item[];
}

/** The example after a change that nothing in Archi would make. */
function broken(change: (content: Content) => void): string {
  const content = JSON.parse(example) as Content;
  change(content);
  return JSON.stringify(content);
}
const set = (list: "corners" | "walls" | "openings" | "pieces" | "rooms", index: number, values: Item) =>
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

  test.each([0, 1, 2, 3, 99])("format %d isn't supported, whatever else is in the file", (version) => {
    const problem = `This project uses format ${version}. This version of Archi opens format 4.`;
    expect(readProject(broken((content) => Object.assign(content, { version, corners: "new" })))).toEqual({ problem });
  });

  test("projects of the earlier formats aren't supported", () => {
    expect(readProject(earlier)).toEqual({ problem: "This project uses format 1. This version of Archi opens format 4." });
    expect(readProject(openingsOnly)).toEqual({ problem: "This project uses format 2. This version of Archi opens format 4." });
    expect(readProject(furnished)).toEqual({ problem: "This project uses format 3. This version of Archi opens format 4." });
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
    ["no list of openings", broken((content) => delete (content as Item)["openings"])],
    ["an opening past the end of its wall", set("openings", 3, { at: 9_500 })],
    ["an opening in the place of a partition", set("openings", 3, { at: 4_000 })],
    ["an opening over another one", set("openings", 5, { at: 5_500 })],
    ["an opening without its wall", set("openings", 0, { wall: "w9" })],
    ["two openings with one id", set("openings", 1, { id: "o1" })],
    ...["type", "hinges", "opensTo", "alsoTilts"].map((field) => [`a window without ${field}`, broken(({ openings }) => delete openings[3]?.[field])] as [string, string]),
    ["a window with another type", set("openings", 3, { type: "folding" })],
    ["a window with other hinges", set("openings", 3, { hinges: "left" })],
    ["a window that opens to nowhere", set("openings", 3, { opensTo: "inside" })],
    ["a window that tilts a little", set("openings", 3, { alsoTilts: 1 })],
    ["a door that tilts", set("openings", 0, { type: "tilting" })],
    ["a fixed door", set("openings", 0, { type: "fixed" })],
    ["a door that also tilts", set("openings", 0, { alsoTilts: false })],
    ["a plain opening with hinges", set("openings", 5, { hinges: "start" })],
    ["a door above the floor", set("openings", 0, { aboveFloor: 100 })],
    ["a door without a type", broken(({ openings }) => delete openings[0]?.["type"])],
    ["an unknown kind of opening", set("openings", 5, { kind: "hatch" })],
    ["a locked opening", set("openings", 5, { locked: true })],
    ["an opening that is too narrow", set("openings", 5, { width: 299 })],
    ["an opening that is too high", set("openings", 5, { height: 10_001 })],
    ["no list of pieces", broken((content) => delete (content as Item)["pieces"])],
    ["a piece inside a wall", set("pieces", 0, { y: 290 })],
    ["a piece through a partition", set("pieces", 3, { x: 4_000 })],
    ["an unknown kind of piece", set("pieces", 0, { kind: "throne" })],
    ["a piece that is too narrow", set("pieces", 0, { width: 99 })],
    ["a piece that is too wide", set("pieces", 7, { width: 10_001 })],
    ["a piece that is too deep", set("pieces", 7, { depth: 10_001 })],
    ["a piece that is too flat", set("pieces", 0, { height: 9 })],
    ["a piece below the floor", set("pieces", 0, { aboveFloor: -1 })],
    ["a full turn", set("pieces", 3, { angle: 360 })],
    ["a negative angle", set("pieces", 3, { angle: -1 })],
    ["an empty piece name", set("pieces", 0, { name: "" })],
    ["a long piece name", set("pieces", 0, { name: "x".repeat(61) })],
    ["a locked piece", set("pieces", 0, { locked: true })],
    ["two pieces with one id", set("pieces", 1, { id: "f1" })],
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
