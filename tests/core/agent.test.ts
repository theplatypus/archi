// "Check the shared layer" of quickstart.md: a home made without a screen, the way an agent will do it through MCP.
// It writes plain JSON, and knows only what the registry lists, what describe-plan says and what each answer returns.
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type Answer, type Call, type Origin, Session, listCommands, readProject, sameHome, samePlan, writeProject } from "../../src/core";
import { OneFloor, writePlan, readPlan } from "./build";

const origin: Origin = { kind: "agent", name: "Test agent" };

/** What describe-plan says, as far as this agent needs it. */
const FloorDescription = z.object({
  id: z.string(),
  name: z.string(),
  isGround: z.boolean(),
  liesAt: z.number(),
  tooTall: z.array(z.object({ piece: z.string().optional(), opening: z.string().optional(), message: z.string() })),
  corners: z.array(z.object({ id: z.string(), x: z.number(), y: z.number() })),
  walls: z.array(z.object({ id: z.string(), start: z.string(), end: z.string(), thickness: z.number(), locked: z.boolean() })),
  openings: z.array(z.object({ id: z.string(), wall: z.string(), kind: z.string(), at: z.number(), width: z.number(), before: z.number(), after: z.number(), aboveFloor: z.number().optional(), standsAt: z.number().optional(), type: z.string().optional(), hinges: z.string().optional(), opensTo: z.string().optional(), alsoTilts: z.boolean().optional() })),
  freeSpaces: z.array(z.object({ wall: z.string(), from: z.number(), to: z.number() })),
  pieces: z.array(
    z.object({ id: z.string(), kind: z.string(), x: z.number(), y: z.number(), angle: z.number(), width: z.number(), depth: z.number(), height: z.number(), aboveFloor: z.number(), room: z.string().optional() }),
  ),
  coverings: z.array(z.object({ piece: z.string(), opening: z.string(), message: z.string() })),
  rooms: z.array(
    z.object({
      name: z.string(),
      area: z.number(),
      inside: z.object({ x: z.number(), y: z.number() }),
      sizes: z.array(z.object({ wall: z.string(), side: z.string(), from: z.string(), to: z.string(), length: z.number() })),
      levels: z.array(z.object({ inside: z.object({ x: z.number(), y: z.number() }), height: z.number(), area: z.number(), upToCeiling: z.number(), ceiling: z.number().optional() })).optional(),
    }),
  ),
  totalArea: z.number(),
  steps: z
    .array(z.object({ id: z.string(), points: z.array(z.object({ x: z.number(), y: z.number() })), closed: z.boolean(), lines: z.array(z.object({ length: z.number(), lowerSide: z.string().optional(), difference: z.number().optional() })) }))
    .optional(),
});
const Description = z.object({
  floors: z.array(FloorDescription),
  pieceKinds: z.array(z.object({ kind: z.string(), sizes: z.array(z.tuple([z.number(), z.number()])), height: z.number(), aboveFloor: z.number() })),
});

const overWire = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const schemas = new Map(
  overWire(listCommands()).map(({ name, inputSchema }) => [name, z.fromJSONSchema(inputSchema as Parameters<typeof z.fromJSONSchema>[0])]),
);

/** A command as JSON, checked first against the published schema, as an MCP client does. */
function ask(name: string, input: object): Call {
  const schema = schemas.get(name);
  if (!schema) throw new Error(`The registry doesn't list ${name}.`);
  expect(schema.safeParse(input).error).toBeUndefined();
  return overWire({ name, input });
}

function agentOn(session: OneFloor) {
  const run = (commands: Call[], more: { dryRun?: boolean; sessionId?: string; baseRevision?: number } = {}) =>
    session.run({ commands, origin, sessionId: session.id, baseRevision: session.revision, ...more });
  const change = (...commands: Call[]) => {
    const answer = run(commands);
    if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
    return answer.results;
  };
  const look = () => {
    const [result] = change(ask("describe-plan", {}));
    expect(overWire(result?.data)).toEqual(result?.data);
    const { floors, pieceKinds } = Description.parse(result?.data);
    const [floor] = floors;
    if (!floor || floors.length > 1) throw new Error("This agent expects one floor.");
    return { ...floor, pieceKinds };
  };
  /** The upper wall of the starting room, found by where its corners are. */
  const across = (y: "top" | "bottom") => {
    const { corners, walls } = look();
    const level = (y === "top" ? Math.min : Math.max)(...corners.map((corner) => corner.y));
    const on = new Set(corners.filter((corner) => corner.y === level).map((corner) => corner.id));
    const wall = walls.find(({ start, end }) => on.has(start) && on.has(end));
    if (!wall) throw new Error(`There is no ${y} wall.`);
    return wall.id;
  };
  return { run, change, look, across };
}

/** A partition from the top wall to the bottom one, and a name for each side. */
const twoRooms = ({ across }: ReturnType<typeof agentOn>) => [
  ask("add-wall", { from: { wall: across("top"), distance: 4_000 }, to: { wall: across("bottom"), distance: 6_000 }, kind: "partition", newWall: "divider" }),
  ask("name-room", { x: 1_000, y: 1_000, name: "Kitchen" }),
  ask("name-room", { x: 9_000, y: 1_000, name: "Living room" }),
];

const statusOf = ({ status }: Answer) => status;

describe("an agent, without a screen", () => {
  test("finds every command, with a description and a JSON Schema", () => {
    const list = overWire(listCommands());
    expect(list).toHaveLength(28);
    expect(list.map(({ name }) => name)).toEqual(expect.arrayContaining(["place-opening", "move-opening", "set-opening", "delete-openings", "place-piece", "move-piece", "set-piece", "delete-pieces", "add-floor", "set-floor", "delete-floor", "add-step", "move-step-line", "move-step-point", "delete-steps", "set-level"]));
    for (const { name, title, description, capability, inputSchema } of list) {
      expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(title).not.toBe("");
      expect(description.length).toBeGreaterThan(40);
      expect(["read", "edit", "lock", "delete", "replace"]).toContain(capability);
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
    }
  });

  test("creates two named rooms in one transaction, which one undo removes", () => {
    const session = new OneFloor();
    const before = session.plan;
    const agent = agentOn(session);
    const results = agent.change(...twoRooms(agent));
    expect(results[0]?.created).toContain("divider");
    expect(agent.look().rooms.map(({ name, area }) => [name, area])).toEqual([["Kitchen", 31.72], ["Living room", 47.72]]);
    expect(session.history.done).toHaveLength(1);
    session.undo();
    expect(session.plan).toBe(before);
  });

  test("tries things with a dry run, which changes nothing", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { plan, revision, history } = session;
    const commands = twoRooms(agent);
    const tried = agent.run(commands, { dryRun: true });
    expect(session).toMatchObject({ plan, revision, history });
    const done = agent.run(commands);
    if (tried.status !== "accepted" || done.status !== "accepted") throw new Error("Not accepted.");
    expect(tried.revision).toBe(0);
    expect(tried.plan).toEqual(done.plan);
    expect(tried.results).toEqual(done.results);
  });

  test("is refused as a whole when the second command is impossible, and learns which one and why", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { plan } = session;
    const wall = agent.across("top");
    const answer = agent.run([ask("set-thickness", { wall, thickness: 200 }), ask("move-wall", { wall, distance: 20_000 })]);
    expect(overWire(answer)).toMatchObject({ status: "refused", command: 1, refusal: { code: "impossible", reason: "no-space", message: expect.any(String) as string } });
    expect(session).toMatchObject({ plan, revision: 0 });
  });

  test("is told when it looked at another revision or project", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const commands = [ask("set-thickness", { wall: agent.across("top"), thickness: 200 })];
    session.run({ commands: [ask("start-plan", { shape: "l-shape" })], origin: { kind: "user" } });
    const { plan } = session;
    expect(agent.run(commands, { baseRevision: 0 })).toEqual({ status: "outdated", sessionId: session.id, revision: 1 });
    expect(statusOf(agent.run(commands, { sessionId: new OneFloor().id }))).toBe("outdated");
    expect(session.plan).toBe(plan);
    expect(statusOf(agent.run(commands))).toBe("accepted");
  });

  test("uses every command to make a home, whose steps are all marked as its own", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { change, look } = agent;
    change(ask("start-plan", { shape: "rectangle" }));
    change(ask("start-plan", { shape: "l-shape" }));
    change(ask("start-plan", { shape: "rectangle" }));
    change(...twoRooms(agent));
    // Sizes come from the description, exactly as it lists them.
    const face = look().rooms.find((room) => room.name === "Kitchen")?.sizes.find(({ wall }) => wall === agent.across("top"));
    if (!face) throw new Error("The kitchen has no top wall.");
    const { length: _length, ...size } = face;
    change(ask("set-size", { ...size, length: 3_000, moves: face.from === look().walls.find(({ id }) => id === "divider")?.start ? "from" : "to", keepAngles: false }));
    expect(look().rooms.flatMap((room) => room.sizes)).toContainEqual({ ...face, length: 3_000 });
    const [half] = change(ask("split-wall", { wall: agent.across("bottom"), distance: 2_000 }))[0]?.created.filter((id) => look().walls.some((wall) => wall.id === id)) ?? [];
    change(ask("move-wall", { wall: half ?? "none", distance: 1_000 }));
    // A wall on its own, then joined to the room.
    change(ask("add-wall", { from: { x: 6_000, y: 3_000, newCorner: "loose" }, to: { x: 8_000, y: 3_000 }, kind: "wall", newWall: "inner" }));
    change(ask("move-corner", { corner: "loose", x: 6_500, y: 3_500 }));
    change(ask("attach-end", { corner: "loose", to: { wall: "divider", distance: 3_000 } }));
    change(ask("set-thickness", { wall: "inner", thickness: 150 }));
    change(ask("set-locked", { walls: ["divider"], locked: true }));
    expect(agent.run([ask("delete-walls", { walls: ["divider"] })])).toMatchObject({ refusal: { reason: "locked", wall: "divider" } });
    change(ask("delete-walls", { walls: ["inner"] }));

    const { rooms, walls } = look();
    expect(rooms.map((room) => room.name).sort((a, b) => a.localeCompare(b))).toEqual(["Kitchen", "Living room"]);
    expect(walls.filter((wall) => wall.locked).map((wall) => wall.id)).toEqual(["divider"]);
    expect(session.history.done.length).toBeGreaterThan(10);
    for (const step of session.history.done) expect(step).toMatchObject({ origin, label: expect.stringMatching(/\S/) as string });

    const reading = readPlan(writePlan(session.plan));
    expect("plan" in reading && samePlan(reading.plan, session.plan)).toBe(true);
  });

  /** The only free space on a wall, as the description lists it. */
  const spaceOn = ({ look }: ReturnType<typeof agentOn>, wall: string) => {
    const [space, ...others] = look().freeSpaces.filter((free) => free.wall === wall);
    if (!space || others.length > 0) throw new Error("There isn't one free space.");
    return space;
  };

  test("places a door where the description says there is space, and is refused where there is none", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const wall = agent.across("top");
    const { from, to } = spaceOn(agent, wall);
    agent.change(ask("place-opening", { wall, at: from + 450, kind: "door", newOpening: "entrance" }));
    expect(agent.look().openings).toMatchObject([{ id: "entrance", wall, width: 900, before: 0, after: to - from - 900 }]);
    expect(spaceOn(agent, wall)).toEqual({ wall, from: from + 900, to });

    const { plan } = session;
    for (const at of [from + 1_000, to, to + 5_000]) {
      const answer = overWire(agent.run([ask("place-opening", { wall, at, kind: "door" })]));
      expect(answer).toMatchObject({ status: "refused", command: 0, refusal: { code: "impossible", reason: "no-space-door", wall, message: expect.any(String) as string } });
    }
    expect(session.plan).toBe(plan);
  });

  test("places a door and a window in one transaction, which one undo removes", () => {
    const session = new OneFloor();
    const before = session.plan;
    const agent = agentOn(session);
    const results = agent.change(
      ask("place-opening", { wall: agent.across("bottom"), at: 5_000, kind: "door", type: "double" }),
      ask("place-opening", { wall: agent.across("top"), at: 5_000, kind: "window", width: 1_800, aboveFloor: 1_000 }),
    );
    expect(results.flatMap(({ created }) => created)).toEqual(agent.look().openings.map(({ id }) => id));
    expect(agent.look().openings.map(({ kind, width }) => [kind, width])).toEqual([["door", 1_400], ["window", 1_800]]);
    expect(session.history.done).toHaveLength(1);
    session.undo();
    expect(session.plan).toBe(before);
  });

  test("moves a wall into a window, which is pushed aside, until there is no space left", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const top = agent.across("top");
    const space = spaceOn(agent, top);
    agent.change(ask("place-opening", { wall: top, at: space.to - 1_100, kind: "window", newOpening: "view" }));
    const view = () => agent.look().openings.find(({ id }) => id === "view");
    expect(view()).toMatchObject({ after: 500 });
    // The wall at the end of the top one. Its right side is the inside of the home.
    const { end } = agent.look().walls.find(({ id }) => id === top) ?? {};
    const side = agent.look().walls.find(({ id, start }) => id !== top && start === end)?.id ?? "none";
    const step = session.plan;
    agent.change(ask("move-wall", { wall: side, distance: 2_000 }));
    expect(view()).toMatchObject({ width: 1_200, after: 0, before: space.to - space.from - 3_200 });
    session.undo();
    expect(session.plan).toBe(step);

    const answer = overWire(agent.run([ask("move-wall", { wall: side, distance: 9_200 })]));
    expect(answer).toMatchObject({ status: "refused", refusal: { code: "impossible", reason: "no-space-window", wall: top, opening: "view" } });
    expect(session.plan).toBe(step);
  });

  test("uses every command on openings, and the saved project reopens identical", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { change, look } = agent;
    change(...twoRooms(agent));
    change(ask("place-opening", { wall: "divider", at: 2_000, kind: "door", newOpening: "between" }));
    change(ask("place-opening", { wall: agent.across("top"), at: 7_000, kind: "window", newOpening: "view" }));
    change(ask("place-opening", { wall: agent.across("bottom"), at: 2_000, kind: "plain", newOpening: "gone" }));
    change(ask("move-opening", { opening: "view", wall: agent.across("bottom"), at: 7_500 }));
    change(ask("set-opening", { opening: "between", type: "sliding", hinges: "end", opensTo: "left", width: 800, keeps: "start" }));
    change(ask("set-opening", { opening: "view", height: 1_350, aboveFloor: 0 }));
    change(ask("delete-openings", { openings: ["gone"] }));
    expect(look().openings).toMatchObject([
      { id: "between", wall: "divider", kind: "door", at: 1_950, width: 800 },
      { id: "view", wall: agent.across("bottom"), kind: "window", at: 7_500, width: 1_200 },
    ]);
    for (const step of session.history.done) expect(step).toMatchObject({ origin, label: expect.stringMatching(/\S/) as string });
    const reading = readPlan(writePlan(session.plan));
    expect("plan" in reading && samePlan(reading.plan, session.plan)).toBe(true);
    expect("plan" in reading && [...reading.plan.openings.values()]).toEqual([...session.plan.openings.values()]);
  });

  test("gives windows every way of opening, in and out of the rooms", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { change, look } = agent;
    change(...twoRooms(agent));
    const view = () => look().openings.find(({ id }) => id === "view");
    /** The side of a wall that faces the rooms, as the sizes of the rooms tell. */
    const insideOf = (wall: string) => {
      const sides = new Set(look().rooms.flatMap(({ sizes }) => sizes.filter((size) => size.wall === wall).map(({ side }) => side)));
      return sides.size === 1 ? [...sides][0] : undefined;
    };

    for (const { id } of look().walls.filter((wall) => wall.id !== "divider")) {
      change(ask("place-opening", { wall: id, at: 2_000, kind: "window", newOpening: "view" }));
      expect(view()).toMatchObject({ type: "double", opensTo: insideOf(id), alsoTilts: false });
      change(ask("delete-openings", { openings: ["view"] }));
    }
    expect(insideOf("divider")).toBeUndefined();
    change(ask("place-opening", { wall: "divider", at: 2_000, kind: "window", newOpening: "view" }));
    expect(view()).toMatchObject({ opensTo: "right" });
    change(ask("delete-openings", { openings: ["view"] }));

    const [top, bottom] = [agent.across("top"), agent.across("bottom")];
    change(ask("place-opening", { wall: top, at: 2_000, kind: "window", width: 1_400, type: "single", hinges: "end", alsoTilts: true, newOpening: "view" }));
    const first = view();
    for (const type of ["double", "sliding", "tilting", "fixed", "single"]) {
      change(ask("set-opening", { opening: "view", type }));
      expect(view()).toEqual({ ...first, type });
    }
    change(ask("move-opening", { opening: "view", wall: bottom, at: 2_000 }));
    expect(view()).toMatchObject({ wall: bottom, opensTo: insideOf(bottom) });
    const outside = insideOf(bottom) === "left" ? "right" : "left";
    change(ask("set-opening", { opening: "view", opensTo: outside }));
    change(ask("move-opening", { opening: "view", wall: top, at: 2_000 }));
    expect(view()?.opensTo).not.toBe(insideOf(top));

    change(ask("place-opening", { wall: top, at: 7_000, kind: "door", newOpening: "door" }), ask("place-opening", { wall: bottom, at: 7_000, kind: "plain", newOpening: "gap" }));
    const { plan } = session;
    for (const input of [{ opening: "door", type: "tilting" }, { opening: "door", alsoTilts: true }, { opening: "gap", type: "single" }]) {
      expect(agent.run([ask("set-opening", input)])).toMatchObject({ status: "refused", refusal: { code: "invalid-input" } });
      expect(session.plan).toBe(plan);
    }

    const text = writePlan(plan);
    const reading = readPlan(text);
    expect("plan" in reading && samePlan(reading.plan, plan)).toBe(true);
    expect(readPlan(text.replace('"type": "single", "hinges": "end", ', '"hinges": "end", '))).toHaveProperty("problem");
  });

  test("places a wardrobe against a wall and a bed by its middle, and is refused inside a wall", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    agent.change(...twoRooms(agent));
    const wardrobe = agent.look().pieceKinds.find(({ kind }) => kind === "wardrobe");
    expect(wardrobe?.sizes[0]).toEqual([1_500, 600]);
    const wall = agent.across("top");
    agent.change(ask("place-piece", { kind: "wardrobe", place: { wall, side: "right", at: 2_000 }, newPiece: "wardrobe" }));
    agent.change(ask("place-piece", { kind: "double-bed", place: { x: 8_000, y: 6_000, angle: 180 }, newPiece: "bed" }));
    expect(agent.look().pieces).toMatchObject([
      { id: "wardrobe", x: 2_000, y: 300, angle: 0, room: "Kitchen" },
      { id: "bed", x: 8_000, y: 6_000, angle: 180, room: "Living room" },
    ]);

    const { plan } = session;
    for (const command of [
      ask("place-piece", { kind: "wardrobe", place: { x: 2_000, y: 100 } }),
      ask("move-piece", { piece: "bed", place: { x: 8_000, y: 0 } }),
      ask("set-piece", { piece: "wardrobe", depth: 700, keeps: "front" }),
    ]) {
      const answer = overWire(agent.run([command]));
      expect(answer).toMatchObject({ status: "refused", refusal: { code: "impossible", reason: "no-space-piece", wall, piece: expect.any(String) as string, message: expect.stringMatching(/^No space for the /) as string } });
    }
    expect(session.plan).toBe(plan);
  });

  test("puts a cabinet of 90 cm under a window at 70 cm, and reads that it covers it", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const wall = agent.across("top");
    agent.change(
      ask("place-opening", { wall, at: 5_000, kind: "window", aboveFloor: 700, newOpening: "view" }),
      ask("place-piece", { kind: "base-cabinet", place: { wall, side: "right", at: 5_000 }, newPiece: "cabinet" }),
    );
    expect(agent.look().coverings).toEqual([{ piece: "cabinet", opening: "view", message: "The base cabinet is 90 cm high, the window starts at 70 cm" }]);
    agent.change(ask("set-opening", { opening: "view", aboveFloor: 900 }));
    expect(agent.look().coverings).toEqual([]);
  });

  test("moves a wall into a piece, which moves aside, until there is no space left", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const wall = agent.across("top");
    agent.change(ask("place-piece", { kind: "wardrobe", place: { wall, side: "right", at: 5_000 }, newPiece: "wardrobe" }));
    const step = session.plan;
    agent.change(ask("move-wall", { wall, distance: 1_000 }));
    expect(agent.look().pieces).toMatchObject([{ id: "wardrobe", x: 5_000, y: 1_300 }]);
    session.undo();
    expect(session.plan).toBe(step);
    // The room is 8 m deep, and the wardrobe needs 60 cm.
    const answer = overWire(agent.run([ask("move-wall", { wall, distance: 7_500 })]));
    expect(answer).toMatchObject({ status: "refused", refusal: { reason: "no-space-piece", piece: "wardrobe", message: "No space for the wardrobe." } });
    expect(session.plan).toBe(step);
  });

  test("furnishes in one transaction, which one undo removes, and the saved project reopens identical", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const before = session.plan;
    const wall = agent.across("bottom");
    const results = agent.change(
      ask("place-piece", { kind: "double-bed", place: { wall, side: "right", at: 5_000 }, name: "Our bed" }),
      ask("place-piece", { kind: "bedside-table", place: { wall, side: "right", at: 3_800 } }),
      ask("place-piece", { kind: "bedside-table", place: { wall, side: "right", at: 6_200 } }),
      ask("place-piece", { kind: "armchair", place: { x: 2_000, y: 2_000, angle: 100 / 3 } }),
    );
    expect(results.flatMap(({ created }) => created)).toEqual(agent.look().pieces.map(({ id }) => id));
    const after = session.plan;
    const reading = readPlan(writePlan(after));
    expect("plan" in reading && samePlan(reading.plan, after)).toBe(true);
    expect("plan" in reading && [...reading.plan.pieces.values()]).toEqual([...after.pieces.values()]);
    agent.change(ask("delete-pieces", { pieces: ["f2", "f3"] }));
    expect(agent.look().pieces.map(({ id }) => id)).toEqual(["f1", "f4"]);
    session.undo();
    session.undo();
    expect(session.plan).toBe(before);
  });

  test("makes levels: a step, a platform, a wall across it, and what is refused", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { change, look } = agent;
    const [top, bottom] = [agent.across("top"), agent.across("bottom")];
    const [before] = look().rooms;
    expect(before).not.toHaveProperty("levels");
    /** From the smallest. */
    const levels = () => look().rooms.flatMap((room) => room.levels ?? []).toSorted((a, b) => a.area - b.area).map(({ height, area }) => [height, area]);

    // The bottom wall goes from right to left.
    const [made] = change(ask("add-step", { points: [{ wall: top, distance: 4_000 }, { wall: bottom, distance: 6_000 }], newStep: "edge" }));
    expect(made).toMatchObject({ created: ["edge"] });
    expect(levels()).toEqual([[150, 32], [0, 48]]);
    const { levels: _levels, ...after } = look().rooms[0] ?? {};
    expect(after).toEqual(before);
    change(ask("set-level", { ...made?.level, height: -300 }));
    expect(look().steps).toMatchObject([{ id: "edge", lines: [{ length: 8_000, lowerSide: "right", difference: 300 }] }]);

    const [platform] = change(ask("add-step", { closed: true, points: [{ x: 6_000, y: 2_000 }, { x: 8_000, y: 2_000 }, { x: 8_000, y: 4_000 }, { x: 6_000, y: 4_000 }], newStep: "platform" }));
    expect(levels()).toEqual([[150, 4], [-300, 32], [0, 44]]);
    change(ask("add-wall", { from: { wall: top, distance: 7_000 }, to: { wall: bottom, distance: 3_000 }, kind: "partition", newWall: "across" }));
    expect(look().rooms.map((room) => room.levels?.length)).toEqual([3, 2]);
    change(ask("delete-walls", { walls: ["across"] }));
    expect(levels()).toEqual([[150, 4], [-300, 32], [0, 44]]);

    const { plan } = session;
    for (const [command, reason, message] of [
      [ask("add-step", { points: [{ wall: top, distance: 3_000 }, { wall: bottom, distance: 4_000 }] }), "steps-cross", "Steps can't cross."],
      [ask("add-step", { closed: true, points: [{ x: 9_000, y: 5_000 }, { x: 11_000, y: 5_000 }, { x: 9_000, y: 6_000 }] }), "step-outside", "A step stays inside a room."],
      [ask("split-wall", { wall: top, distance: 4_000 }), "step-in-the-way", "There is a step here."],
      [ask("set-level", { ...platform?.level, height: 2_500 }), "reaches-ceiling", "Room at +250 cm would reach the ceiling."],
    ] as const) {
      expect(overWire(agent.run([command]))).toMatchObject({ status: "refused", refusal: { code: "impossible", reason, message } });
    }
    expect(session.plan).toBe(plan);

    change(ask("set-level", { ...platform?.level, height: 2_400 }));
    expect(overWire(agent.run([ask("set-floor", { floor: look().id, ceiling: 2_300 })]))).toMatchObject({ refusal: { message: "Room at +240 cm would reach the ceiling." } });

    // The larger side stays when the step goes.
    change(ask("move-step-line", { step: "edge", line: 1, distance: 1_000 }));
    change(ask("move-step-point", { step: "platform", point: 1, to: { x: 6_500, y: 1_500 } }));
    change(ask("delete-steps", { steps: ["edge", "platform"] }));
    expect(levels()).toEqual([]);
    for (const step of session.history.done) expect(step).toMatchObject({ origin, label: expect.stringMatching(/\S/) as string });
    while (session.undo());
    expect(look().rooms).toEqual([before]);
  });

  test("raises the floor beside a window, and lowers it on both sides of a door: both keep their place", () => {
    const session = new OneFloor();
    const agent = agentOn(session);
    const { change, look } = agent;
    change(...twoRooms(agent));
    change(ask("place-opening", { wall: agent.across("top"), at: 2_000, kind: "window", newOpening: "view" }), ask("place-opening", { wall: "divider", at: 2_000, kind: "door", newOpening: "door" }));
    const at = (id: string) => look().openings.find((opening) => opening.id === id);
    const kitchen = { x: 1_000, y: 1_000 };
    change(ask("set-level", { ...kitchen, height: 200 }));
    expect(at("view")).toMatchObject({ aboveFloor: 700, standsAt: 200 });
    change(ask("set-level", { ...kitchen, height: 0 }));
    expect(at("view")).toMatchObject({ aboveFloor: 900 });
    change(ask("set-level", { ...kitchen, height: -300 }), ask("set-level", { x: 9_000, y: 1_000, height: -300 }));
    expect(at("door")).toMatchObject({ aboveFloor: 300, standsAt: -300 });
    change(ask("set-opening", { opening: "door", aboveFloor: 0 }));
    expect(at("door")).not.toHaveProperty("aboveFloor");

    const text = writePlan(session.plan);
    const reading = readPlan(text);
    expect("plan" in reading && samePlan(reading.plan, session.plan)).toBe(true);
    expect(readPlan(text.replace('"format": 6', '"format": 5').replace('"version": 6', '"version": 5'))).toHaveProperty("problem");
  });
});

describe("an agent in a home with several floors", () => {
  function agentAt(session: Session) {
    const run = (...commands: Call[]) => session.run({ commands, origin, sessionId: session.id, baseRevision: session.revision });
    const change = (...commands: Call[]) => {
      const answer = run(...commands);
      if (answer.status !== "accepted") throw new Error(JSON.stringify(answer));
      return answer.results;
    };
    const look = () => Description.parse(overWire(change(ask("describe-plan", {}))[0]?.data)).floors;
    return { run, change, look };
  }
  const upstairs = [
    ask("add-floor", { where: "above", walls: "same", newFloor: "up" }),
    ask("add-wall", { floor: "up", from: { wall: "w1", distance: 5_000 }, to: { wall: "w3", distance: 5_000 }, kind: "partition", newWall: "between" }),
    ask("name-room", { floor: "up", x: 1_000, y: 1_000, name: "Bedroom" }),
    ask("name-room", { floor: "up", x: 9_000, y: 1_000, name: "Second bedroom" }),
  ];

  test("adds one with two bedrooms in one transaction, which one undo removes", () => {
    const session = new Session();
    const { home } = session;
    const { change, look } = agentAt(session);
    expect(change(...upstairs)[0]).toMatchObject({ floor: "up", floorCreated: true });
    const [ground, up] = look();
    expect([ground?.name, up?.name]).toEqual(["Ground floor", "Floor 1"]);
    expect(up?.rooms.map(({ name }) => name).toSorted()).toEqual(["Bedroom", "Second bedroom"]);
    expect(up?.walls.some(({ locked }) => locked)).toBe(false);
    expect(session.home.floors[0]).toBe(home.floors[0]);
    session.undo();
    expect(session.home).toBe(home);
  });

  test("has to say which floor, and the others stay the same object", () => {
    const session = new Session();
    const { run, change, look } = agentAt(session);
    change(...upstairs);
    const { home } = session;
    const wall = look()[1]?.walls[0]?.id ?? "none";
    expect(run(ask("move-wall", { wall, distance: 500 }))).toMatchObject({ refusal: { message: "This home has several floors. Say which one: s1 is Ground floor, up is Floor 1." } });
    expect(run(ask("move-wall", { floor: "attic", wall, distance: 500 }))).toMatchObject({ refusal: { code: "unknown-element", id: "attic" } });
    expect(session.home).toBe(home);
    change(ask("move-wall", { floor: "up", wall, distance: 500 }));
    expect(session.home.floors[0]).toBe(home.floors[0]);
    expect(session.home.floors[1]).not.toBe(home.floors[1]);
  });

  test("sets heights, and the floors above follow", () => {
    const { change, look } = agentAt(new Session());
    change(...upstairs, ask("add-floor", { where: "above", walls: "none", ceiling: 2_800 }));
    const heights = () => look().map(({ liesAt }) => liesAt);
    expect(heights()).toEqual([0, 2_700, 5_400]);
    change(ask("set-floor", { floor: "s1", ceiling: 2_600 }));
    expect(heights()).toEqual([0, 2_800, 5_500]);
    change(ask("set-floor", { floor: "up", thickness: 300 }));
    expect(heights()).toEqual([0, 2_800, 5_600]);
  });

  test("lowers a ceiling over a wardrobe, which is only a warning", () => {
    const { change, look } = agentAt(new Session());
    change(ask("place-piece", { kind: "wardrobe", place: { x: 5_000, y: 4_000 }, newPiece: "wardrobe" }), ask("set-piece", { piece: "wardrobe", height: 2_000 }));
    expect(look()[0]?.tooTall).toEqual([]);
    change(ask("set-floor", { floor: "s1", ceiling: 1_900 }));
    expect(look()[0]?.tooTall).toEqual([{ piece: "wardrobe", message: "The wardrobe goes up to 200 cm, the ceiling is at 190 cm" }]);
  });

  test("deletes the ground floor, but not the last one, and the saved home reopens identical", () => {
    const session = new Session();
    const { run, change, look } = agentAt(session);
    expect(run(ask("delete-floor", { floor: "s1" }))).toMatchObject({ refusal: { reason: "last-floor" } });
    change(...upstairs, ask("set-floor", { floor: "up", name: "Bedrooms" }));
    const reading = readProject(writeProject(session.home));
    expect("home" in reading && sameHome(reading.home, session.home)).toBe(true);
    expect(change(ask("delete-floor", { floor: "s1" }))[0]).toMatchObject({ floor: "s1", floorRemoved: true });
    expect(look().map(({ id, isGround, liesAt }) => [id, isGround, liesAt])).toEqual([["up", true, 0]]);
  });
});
