// "Check the shared layer" of quickstart.md: a home made without a screen, the way an agent will do it through MCP.
// It writes plain JSON, and knows only what the registry lists, what describe-plan says and what each answer returns.
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { type Answer, type Call, type Origin, Session, listCommands, readProject, samePlan, writeProject } from "../../src/core";

const origin: Origin = { kind: "agent", name: "Test agent" };

/** What describe-plan says, as far as this agent needs it. */
const Description = z.object({
  corners: z.array(z.object({ id: z.string(), x: z.number(), y: z.number() })),
  walls: z.array(z.object({ id: z.string(), start: z.string(), end: z.string(), thickness: z.number(), locked: z.boolean() })),
  openings: z.array(z.object({ id: z.string(), wall: z.string(), kind: z.string(), at: z.number(), width: z.number(), before: z.number(), after: z.number() })),
  freeSpaces: z.array(z.object({ wall: z.string(), from: z.number(), to: z.number() })),
  rooms: z.array(
    z.object({
      name: z.string(),
      area: z.number(),
      inside: z.object({ x: z.number(), y: z.number() }),
      sizes: z.array(z.object({ wall: z.string(), side: z.string(), from: z.string(), to: z.string(), length: z.number() })),
    }),
  ),
  totalArea: z.number(),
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

function agentOn(session: Session) {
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
    return Description.parse(result?.data);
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
    expect(list).toHaveLength(16);
    expect(list.map(({ name }) => name)).toEqual(expect.arrayContaining(["place-opening", "move-opening", "set-opening", "delete-openings"]));
    for (const { name, title, description, capability, inputSchema } of list) {
      expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(title).not.toBe("");
      expect(description.length).toBeGreaterThan(40);
      expect(["read", "edit", "lock", "delete", "replace"]).toContain(capability);
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
    }
  });

  test("creates two named rooms in one transaction, which one undo removes", () => {
    const session = new Session();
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
    const session = new Session();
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
    const session = new Session();
    const agent = agentOn(session);
    const { plan } = session;
    const wall = agent.across("top");
    const answer = agent.run([ask("set-thickness", { wall, thickness: 200 }), ask("move-wall", { wall, distance: 20_000 })]);
    expect(overWire(answer)).toMatchObject({ status: "refused", command: 1, refusal: { code: "impossible", reason: "no-space", message: expect.any(String) as string } });
    expect(session).toMatchObject({ plan, revision: 0 });
  });

  test("is told when it looked at another revision or project", () => {
    const session = new Session();
    const agent = agentOn(session);
    const commands = [ask("set-thickness", { wall: agent.across("top"), thickness: 200 })];
    session.run({ commands: [ask("start-plan", { shape: "l-shape" })], origin: { kind: "user" } });
    const { plan } = session;
    expect(agent.run(commands, { baseRevision: 0 })).toEqual({ status: "outdated", sessionId: session.id, revision: 1 });
    expect(statusOf(agent.run(commands, { sessionId: new Session().id }))).toBe("outdated");
    expect(session.plan).toBe(plan);
    expect(statusOf(agent.run(commands))).toBe("accepted");
  });

  test("uses every command to make a home, whose steps are all marked as its own", () => {
    const session = new Session();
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

    const reading = readProject(writeProject(session.plan));
    expect("plan" in reading && samePlan(reading.plan, session.plan)).toBe(true);
  });

  /** The only free space on a wall, as the description lists it. */
  const spaceOn = ({ look }: ReturnType<typeof agentOn>, wall: string) => {
    const [space, ...others] = look().freeSpaces.filter((free) => free.wall === wall);
    if (!space || others.length > 0) throw new Error("There isn't one free space.");
    return space;
  };

  test("places a door where the description says there is space, and is refused where there is none", () => {
    const session = new Session();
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
    const session = new Session();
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
    const session = new Session();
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
    const session = new Session();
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
    const reading = readProject(writeProject(session.plan));
    expect("plan" in reading && samePlan(reading.plan, session.plan)).toBe(true);
    expect("plan" in reading && [...reading.plan.openings.values()]).toEqual([...session.plan.openings.values()]);
  });
});
