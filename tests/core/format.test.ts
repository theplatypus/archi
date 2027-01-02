import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type FloorStep, type Home, type Plan, computed, coveringsIn, floorName, readProject, sameHome, writeProject } from "../../src/core";
import { floorOf, homeOf } from "../../src/core/home/home";
import { startingPlan } from "../../src/core/plan/model";
import { BOTTOM, LEFT, TOP, partitioned, rectangle, withLock, withOpening, withPiece } from "./build";

const contracts = resolve(import.meta.dirname, "../../specs/008-several-levels/part-b/contracts");
const earlier = readFileSync(resolve(contracts, "../../../001-draw-and-reshape/contracts/example.archi"), "utf8");
const openingsOnly = readFileSync(resolve(contracts, "../../../002-doors-and-windows/contracts/example.archi"), "utf8");
const furnished = readFileSync(resolve(contracts, "../../../005-furniture/contracts/example.archi"), "utf8");
const windows = readFileSync(resolve(contracts, "../../../007-window-openings/contracts/example.archi"), "utf8");
const floorsOnly = readFileSync(resolve(contracts, "../../contracts/example.archi"), "utf8");
const example = readFileSync(resolve(contracts, "example.archi"), "utf8");
const schema = z.fromJSONSchema(JSON.parse(readFileSync(resolve(contracts, "project-file.schema.json"), "utf8")));

const awkward: Plan = {
  ...withLock(partitioned(1_000 / 3), LEFT),
  rooms: [{ name: 'Léa\'s "den"\n— 居間', x: 0.1 + 0.2, y: 4_000 }],
};

/** Saved, checked against the schema, and opened again. */
function expectSame(home: Home) {
  const text = writeProject(home);
  expect(schema.safeParse(JSON.parse(text)).success).toBe(true);
  const reading = readProject(text);
  expect(reading).toEqual({ home });
  expect("home" in reading && sameHome(reading.home, home)).toBe(true);
}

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
    expectSame(homeOf(plan));
  });

  test("steps, heights and lower edges, at every limit, come back identical", () => {
    const steps: FloorStep[] = [
      { id: "t1", points: [{ x: 1_000 / 3, y: 0 }, { x: 1_000 / 3, y: 8_000 }], closed: false, from: { wall: TOP }, to: { wall: BOTTOM } },
      { id: "t2", points: [{ x: 5_000, y: 1_000 }, { x: 6_000, y: 1_000 }, { x: 6_000, y: 2_000.123_4 }], closed: true },
      { id: "platform", points: [{ x: 1_000 / 3, y: 4_000 }, { x: 3_000, y: 4_000 }], closed: false, from: { step: "t1" } },
    ];
    const openings = new Map(
      ([["o1", "door", -3_000], ["o2", "window", 13_000], ["o3", "plain", 0.1 + 0.2]] as const).map(([id, kind, bottom], i) => {
        const opening = withOpening(rectangle, id, TOP, 2_000 + i * 2_500, kind).openings.get(id);
        if (!opening) throw new Error(id);
        return [id, { ...opening, bottom }];
      }),
    );
    const levels = [
      { x: 100, y: 4_000, height: -3_000 },
      { x: 5_900, y: 1_100, height: 3_000, ceiling: 1_000 },
      { x: 9_000, y: 4_000, height: 0, ceiling: 10_000 },
    ];
    expectSame(homeOf({ ...rectangle, openings, steps: new Map(steps.map((step) => [step.id, step])), levels }));
  });

  test("another point, end or height is another home", () => {
    const plan = (point: number, end: string, height: number): Plan => ({
      ...rectangle,
      steps: new Map([["t1", { id: "t1", points: [{ x: 3_000, y: 0 }, { x: point, y: 8_000 }], closed: false, from: { wall: TOP }, to: { wall: end } }]]),
      levels: [{ x: 100, y: 100, height }],
    });
    const same = (other: Plan) => sameHome(homeOf(plan(3_000, BOTTOM, 150)), homeOf(other));
    expect(same(plan(3_000, BOTTOM, 150))).toBe(true);
    expect([plan(3_001, BOTTOM, 150), plan(3_000, LEFT, 150), plan(3_000, BOTTOM, 151)].map(same)).toEqual([false, false, false]);
  });

  test("several floors, with and without a name, at every limit, come back identical", () => {
    const floor = (id: string, plan: Plan, more: object = {}) => ({ id, ceiling: 2_500, thickness: 200, plan, ...more });
    expectSame({
      ground: "s7",
      floors: [
        floor("s2", startingPlan("blank"), { ceiling: 1_000, thickness: 0 }),
        floor("s7", awkward, { name: 'Léa\'s "floor"\n— 階' }),
        floor("attic", withPiece(rectangle, "f1", 2_000, 300), { ceiling: 10_000, thickness: 1_000 }),
        floor("s1", withPiece(rectangle, "f1", 2_000, 300), { ceiling: 2_123.4 }),
      ],
    });
    expectSame({ ground: "s20", floors: Array.from({ length: 20 }, (_, i) => floor(`s${i + 1}`, rectangle)) });
  });

  test("the documented example opens, and is written the same way", () => {
    const reading = readProject(example);
    if (!("home" in reading)) throw new Error(reading.problem);
    const { home } = reading;
    expect(writeProject(home)).toBe(example);
    expect(home.floors.map(({ id, ceiling }) => [floorName(home, id), ceiling])).toEqual([["Basement", 2_100], ["Ground floor", 2_500], ["Floor 1", 2_500], ["Attic", 1_900]]);
    const { plan } = floorOf(home, home.ground);
    expect([...plan.steps.values()].map(({ id, closed, from, to }) => [id, closed, from, to])).toEqual([
      ["t1", false, { wall: "w5" }, { wall: "w2" }],
      ["t2", true, undefined, undefined],
      ["t3", false, { step: "t1" }, undefined],
    ]);
    expect(plan.levels).toEqual([{ x: 7_000, y: 7_000, height: -300 }, { x: 1_000, y: 7_000, height: 150, ceiling: 2_200 }]);
    expect([...plan.openings.values()].map(({ bottom }) => bottom)).toEqual([-300, 0, 0, 700, 800, 0, -300, 1_200, 1_600, 1_200]);
    expect(plan.walls.get("w4")?.locked).toBe(true);
    expect([...plan.openings.values()].map((opening) => (opening.kind === "plain" ? "plain" : `${opening.type} ${opening.kind}`))).toEqual([
      "single door", "sliding door", "double door", "double window", "sliding window", "plain", "double window", "single window", "tilting window", "fixed window",
    ]);
    expect([...plan.pieces.values()].map(({ kind, name }) => name ?? kind)).toEqual(["sink-unit", "base-cabinet", "wall-cabinet", "Grandmother's table", "chair", "double-bed", "wardrobe", "Outside"]);
    expect(coveringsIn(plan).map(({ piece, opening }) => [piece, opening])).toEqual([["f2", "o4"]]);
    const rooms = computed(plan).rooms.map(({ name, area }) => [name, (area / 1e6).toFixed(1)]);
    expect(rooms).toEqual(expect.arrayContaining([["Kitchen", "31.7"], ["Bedroom", "47.7"]]));
  });

  test("each element has a line of its own", () => {
    const lines = example.split("\n");
    for (const id of ["c1", "w1", "f1"]) expect(lines.filter((line) => line.includes(`{ "id": "${id}"`)).length).toBeGreaterThan(1);
    for (const id of ["t1", "t2", "t3"]) expect(lines.filter((line) => line.includes(`{ "id": "${id}"`))).toHaveLength(1);
    expect(lines.filter((line) => line.includes('"height": ') && !line.includes('"id"'))).toHaveLength(2);
    expect(Math.max(...lines.map((line) => line.split('"id"').length - 1))).toBe(1);
  });
});

const NOT_A_PROJECT = "This file isn't an Archi project.";
const DAMAGED = "This project is damaged and can't be opened.";

type Item = Record<string, unknown>;
interface Content extends Item {
  ground: string;
  floors: FloorContent[];
}
interface FloorContent extends Item {
  corners: Item[];
  walls: Item[];
  openings: Item[];
  steps: Item[];
  pieces: Item[];
  rooms: Item[];
  levels: Item[];
}

/** The example after a change that nothing in Archi would make. */
function broken(change: (content: Content) => void): string {
  const content = JSON.parse(example) as Content;
  change(content);
  return JSON.stringify(content);
}
/** The same on its ground floor. */
const brokenFloor = (change: (floor: FloorContent) => void) =>
  broken(({ floors }) => {
    const ground = floors.find(({ id }) => id === "s1");
    if (ground) change(ground);
  });
const set = (list: "corners" | "walls" | "openings" | "steps" | "pieces" | "rooms" | "levels", index: number, values: Item) =>
  brokenFloor((floor) => Object.assign(floor[list][index] ?? {}, values));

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

  test.each([0, 1, 2, 3, 4, 5, 99])("format %d isn't supported, whatever else is in the file", (version) => {
    const problem = `This project uses format ${version}. This version of Archi opens format 6.`;
    expect(readProject(broken((content) => Object.assign(content, { version, floors: "new" })))).toEqual({ problem });
  });

  test("projects of the earlier formats aren't supported", () => {
    expect(readProject(earlier)).toEqual({ problem: "This project uses format 1. This version of Archi opens format 6." });
    expect(readProject(openingsOnly)).toEqual({ problem: "This project uses format 2. This version of Archi opens format 6." });
    expect(readProject(furnished)).toEqual({ problem: "This project uses format 3. This version of Archi opens format 6." });
    expect(readProject(windows)).toEqual({ problem: "This project uses format 4. This version of Archi opens format 6." });
    expect(readProject(floorsOnly)).toEqual({ problem: "This project uses format 5. This version of Archi opens format 6." });
  });

  test.each([
    ["no version", broken((content) => delete content["version"])],
    ["a version in words", broken((content) => Object.assign(content, { version: "one" }))],
    ["another unit", broken((content) => Object.assign(content, { unit: "cm" }))],
    ["no walls", brokenFloor((floor) => delete (floor as Item)["walls"])],
    ["an unknown field", broken((content) => Object.assign(content, { doors: [] }))],
    ["the lists of the earlier formats", broken((content) => Object.assign(content, { corners: [], walls: [], openings: [], pieces: [], rooms: [] }))],
    ["no floors", broken((content) => delete (content as Item)["floors"])],
    ["an empty list of floors", broken((content) => Object.assign(content, { floors: [] }))],
    ["21 floors", broken((content) => Object.assign(content, { floors: Array.from({ length: 21 }, (_, i) => ({ ...content.floors[1], id: `s${i + 1}` })) }))],
    ["two floors with one id", broken(({ floors }) => Object.assign(floors[0] ?? {}, { id: "s1" }))],
    ["no ground floor", broken((content) => delete (content as Item)["ground"])],
    ["a ground floor that isn't there", broken((content) => Object.assign(content, { ground: "s9" }))],
    ["an unknown field in a floor", brokenFloor((floor) => Object.assign(floor, { height: 1 }))],
    ["a floor without a ceiling height", brokenFloor((floor) => delete floor["ceiling"])],
    ["a ceiling that is too low", brokenFloor((floor) => Object.assign(floor, { ceiling: 999 }))],
    ["a ceiling that is too high", brokenFloor((floor) => Object.assign(floor, { ceiling: 10_001 }))],
    ["a thickness below nothing", brokenFloor((floor) => Object.assign(floor, { thickness: -1 }))],
    ["a floor that is too thick", brokenFloor((floor) => Object.assign(floor, { thickness: 1_001 }))],
    ["an empty floor name", brokenFloor((floor) => Object.assign(floor, { name: "" }))],
    ["a long floor name", brokenFloor((floor) => Object.assign(floor, { name: "x".repeat(61) }))],
    ["a floor name with spaces around it", brokenFloor((floor) => Object.assign(floor, { name: " Attic " }))],
    ["an impossible plan on another floor", broken(({ floors }) => Object.assign(floors[3]?.corners[2] ?? {}, { x: -5_000 }))],
    ["an unknown field in a wall", set("walls", 0, { colour: "red" })],
    ["a thickness below the limit", set("walls", 0, { thickness: 9 })],
    ["a thickness above the limit", set("walls", 0, { thickness: 2_001 })],
    ["an unknown kind", set("walls", 0, { kind: "hedge" })],
    ["an unknown reference", set("walls", 0, { reference: "top" })],
    ["a lock that isn't yes or no", set("walls", 0, { locked: 1 })],
    ["an id that isn't allowed", set("corners", 0, { id: "Corner 1" })],
    ["a position too far away", set("corners", 0, { x: 10_000_001 })],
    ["a position that isn't a number", example.replace('"x": 0,', '"x": 1e999,')],
    ["no list of openings", brokenFloor((floor) => delete (floor as Item)["openings"])],
    ["an opening past the end of its wall", set("openings", 3, { at: 9_500 })],
    ["an opening in the place of a partition", set("openings", 3, { at: 4_000 })],
    ["an opening over another one", set("openings", 5, { at: 5_500 })],
    ["an opening without its wall", set("openings", 0, { wall: "w9" })],
    ["two openings with one id", set("openings", 1, { id: "o1" })],
    ...["type", "hinges", "opensTo", "alsoTilts"].map((field) => [`a window without ${field}`, brokenFloor(({ openings }) => delete openings[3]?.[field])] as [string, string]),
    ["a window with another type", set("openings", 3, { type: "folding" })],
    ["a window with other hinges", set("openings", 3, { hinges: "left" })],
    ["a window that opens to nowhere", set("openings", 3, { opensTo: "inside" })],
    ["a window that tilts a little", set("openings", 3, { alsoTilts: 1 })],
    ["a door that tilts", set("openings", 0, { type: "tilting" })],
    ["a fixed door", set("openings", 0, { type: "fixed" })],
    ["a door that also tilts", set("openings", 0, { alsoTilts: false })],
    ["a plain opening with hinges", set("openings", 5, { hinges: "start" })],
    ["a height above the floor, as in the earlier formats", set("openings", 3, { aboveFloor: 700 })],
    ...[0, 3, 5].map((index) => [`opening ${index} without its lower edge`, brokenFloor(({ openings }) => delete openings[index]?.["bottom"])] as [string, string]),
    ["a lower edge that is too low", set("openings", 0, { bottom: -3_001 })],
    ["a lower edge that is too high", set("openings", 3, { bottom: 13_001 })],
    ["a door without a type", brokenFloor(({ openings }) => delete openings[0]?.["type"])],
    ["an unknown kind of opening", set("openings", 5, { kind: "hatch" })],
    ["a locked opening", set("openings", 5, { locked: true })],
    ["an opening that is too narrow", set("openings", 5, { width: 299 })],
    ["an opening that is too high", set("openings", 5, { height: 10_001 })],
    ["no list of steps", brokenFloor((floor) => delete (floor as Item)["steps"])],
    ["two steps with one id", set("steps", 1, { id: "t1" })],
    ["a step with one point", set("steps", 0, { points: [{ x: 4_000, y: 5_200 }] })],
    ["a closed step with two points", set("steps", 1, { points: [{ x: 300, y: 6_300 }, { x: 2_000, y: 6_300 }] })],
    ["a step with 101 points", set("steps", 1, { points: Array.from({ length: 101 }, (_, i) => ({ x: 300 + i * 10, y: 6_300 + i * i * 0.1 })) })],
    ["a point too far away", set("steps", 2, { points: [{ x: 7_000, y: 5_200 }, { x: 7_000, y: 10_000_001 }] })],
    ["a closed step that is attached", set("steps", 1, { from: { wall: "w4" } })],
    ["a step without closed", brokenFloor(({ steps }) => delete steps[0]?.["closed"])],
    ["a step attached to a wall that isn't there", set("steps", 0, { to: { wall: "w9" } })],
    ["a step attached to a step that isn't there", set("steps", 2, { from: { step: "t9" } })],
    ["a step attached to itself", set("steps", 2, { from: { step: "t3" } })],
    ["a step attached to a wall and a step", set("steps", 2, { from: { wall: "w1", step: "t1" } })],
    ["a locked step", set("steps", 0, { locked: true })],
    ["a step that crosses another one", set("steps", 2, { points: [{ x: 7_000, y: 5_200 }, { x: 1_000, y: 7_000 }] })],
    ["a step that is attached beside its wall", set("steps", 0, { points: [{ x: 4_100, y: 5_200 }, { x: 10_000, y: 5_200 }] })],
    ["a line of a step that is too short", set("steps", 2, { points: [{ x: 7_000, y: 5_200 }, { x: 7_000, y: 5_279 }] })],
    ["two levels in one space", set("levels", 1, { x: 7_100, y: 7_000, ceiling: undefined })],
    ["a level that reaches the ceiling", set("levels", 0, { height: 2_500 })],
    ["no list of levels", brokenFloor((floor) => delete (floor as Item)["levels"])],
    ["a level without a height", brokenFloor(({ levels }) => delete levels[0]?.["height"])],
    ["a level that is too low", set("levels", 0, { height: -3_001 })],
    ["a level that is too high", set("levels", 1, { height: 3_001 })],
    ["a level with a ceiling that is too low", set("levels", 1, { ceiling: 999 })],
    ["a level with a ceiling that is too high", set("levels", 1, { ceiling: 10_001 })],
    ["a level too far away", set("levels", 0, { x: 10_000_001 })],
    ["a level with a name", set("levels", 0, { name: "Den" })],
    ["no list of pieces", brokenFloor((floor) => delete (floor as Item)["pieces"])],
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
    ["a corner without a wall", brokenFloor(({ corners }) => corners.push({ id: "c9", x: 1, y: 1 }))],
    ["a corner attached to nothing", set("corners", 4, { attachedTo: "w9" })],
    ["a corner attached to its own wall", set("corners", 4, { attachedTo: "w5" })],
    ["a corner beside the wall it is attached to", set("corners", 4, { y: 10 })],
    ["walls that cross", set("corners", 2, { x: -5_000 })],
    ["a wall that is too short", set("corners", 1, { x: 50 })],
  ])("%s: damaged", (_name, text) => {
    expect(readProject(text)).toEqual({ problem: DAMAGED });
  });
});
