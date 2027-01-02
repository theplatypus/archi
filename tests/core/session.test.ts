import { describe, expect, test, vi } from "vitest";
import { type Agent, type Answer, type Origin, type Transaction, call, computed, listCommands } from "../../src/core";
import { problemIn } from "../../src/core/plan/rules";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withWall, OneFloor, type PlanAnswer } from "./build";

const user: Origin = { kind: "user" };
const agent: Agent = { kind: "agent", name: "Test agent" };
const move = (wall: string, distance: number) => call("move-wall", { wall, distance });
const area = (session: OneFloor) => Math.round(computed(session.plan).totalArea / 1e4) / 100;

function accepted(answer: PlanAnswer) {
  if (answer.status !== "accepted") throw new Error(`Not accepted: ${JSON.stringify(answer)}`);
  return answer;
}

function refusal(answer: Answer) {
  if (answer.status !== "refused") throw new Error(`Not refused: ${answer.status}`);
  return answer;
}

describe("transactions", () => {
  test("an accepted change gives the new plan and revision", () => {
    const session = new OneFloor();
    const answer = accepted(session.run({ commands: [move(RIGHT, -1_000)], origin: user }));
    expect(answer.revision).toBe(1);
    expect(answer.plan).toBe(session.plan);
    expect(area(session)).toBe(88);
  });

  test("a refusal in the middle changes nothing and names the command", () => {
    const session = new OneFloor();
    const before = session.plan;
    const answer = refusal(session.run({ commands: [move(RIGHT, -1_000), move("nope", 10), move(TOP, 10)], origin: user }));
    expect(answer).toMatchObject({ command: 1, refusal: { code: "unknown-element", id: "nope" } });
    expect(session.plan).toBe(before);
    expect(session.revision).toBe(0);
    expect(session.history.done).toEqual([]);
  });

  test("several commands are one step to undo", () => {
    const session = new OneFloor();
    const before = session.plan;
    accepted(session.run({ commands: [move(RIGHT, -1_000), move(BOTTOM, -500)], origin: user }));
    expect(session.history.done).toHaveLength(1);
    expect(session.undo()).toBe(true);
    expect(session.plan).toBe(before);
    expect(session.redo()).toBe(true);
    expect(area(session)).toBe(93.5);
  });

  test("a dry run gives the same plan as the real one, and changes nothing", () => {
    const session = new OneFloor();
    const before = session.plan;
    const listener = vi.fn();
    session.subscribe(listener);
    const transaction: Transaction = { commands: [move(RIGHT, -700)], origin: user };
    const dry = accepted(session.run({ ...transaction, dryRun: true }));
    expect(session.plan).toBe(before);
    expect(dry.revision).toBe(0);
    expect(listener).not.toHaveBeenCalled();
    expect(accepted(session.run(transaction)).plan).toEqual(dry.plan);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("a change that leaves the plan identical adds no step", () => {
    const session = new OneFloor();
    accepted(session.run({ commands: [move(RIGHT, 0)], origin: user }));
    accepted(session.run({ commands: [move(RIGHT, -500), move(RIGHT, 500)], origin: user }));
    expect(session.history.done).toEqual([]);
    expect(session.revision).toBe(0);
  });

  test("a new step clears what could be redone", () => {
    const session = new OneFloor();
    session.run({ commands: [move(RIGHT, -500)], origin: user });
    session.undo();
    session.run({ commands: [move(TOP, -500)], origin: user });
    expect(session.redo()).toBe(false);
  });

  test("undo and redo with nothing to do change nothing", () => {
    const session = new OneFloor();
    expect([session.undo(), session.redo(), session.revision]).toEqual([false, false, 0]);
  });
});

describe("who is asking", () => {
  test("an agent has to say which plan it was looking at", () => {
    const session = new OneFloor();
    const current = { sessionId: session.id, revision: 0 };
    const commands = [move(RIGHT, -500)];
    expect(session.run({ commands, origin: agent })).toEqual({ status: "outdated", ...current });
    expect(session.run({ commands, origin: agent, sessionId: session.id })).toEqual({ status: "outdated", ...current });
    accepted(session.run({ commands, origin: agent, sessionId: session.id, baseRevision: 0 }));
    expect(session.run({ commands, origin: agent, sessionId: session.id, baseRevision: 0 }).status).toBe("outdated");
  });

  test("an agent can read without knowing the revision", () => {
    const answer = accepted(new OneFloor().run({ commands: [call("describe-plan", {})], origin: agent }));
    expect(answer.results[0]?.data).toMatchObject({ totalArea: 80 });
  });

  test("a revision is never used twice, and another project has another id", () => {
    const session = new OneFloor();
    session.run({ commands: [move(RIGHT, -500)], origin: user });
    session.undo();
    expect(session.revision).toBe(2);
    expect(new OneFloor().id).not.toBe(session.id);
  });

  test("user and agent share one history, which remembers who did what", () => {
    const session = new OneFloor();
    session.run({ commands: [move(RIGHT, -500)], origin: user });
    session.run({ commands: [move(TOP, -500)], origin: agent, sessionId: session.id, baseRevision: 1, label: "Bigger" });
    expect(session.history.done.map(({ label, origin }) => [label, origin.kind])).toEqual([
      ["Move wall", "user"],
      ["Bigger", "agent"],
    ]);
    session.undo();
    expect(area(session)).toBe(84);
  });
});

describe("undo asked for by an agent", () => {
  const seen = (session: OneFloor) => ({ sessionId: session.id, baseRevision: session.revision });
  const byAgent = (session: OneFloor, distance = -500, origin = agent) =>
    accepted(session.run({ commands: [move(RIGHT, distance)], origin, ...seen(session), label: "Smaller" }));
  const byUser = (session: OneFloor) => accepted(session.run({ commands: [move(TOP, -500)], origin: user }));

  test("reverses its own latest step, which the user can redo", () => {
    const session = new OneFloor();
    const before = session.plan;
    byAgent(session);
    expect(session.undoOwn({ origin: agent, ...seen(session) })).toEqual({ status: "undone", label: "Smaller", revision: 2 });
    expect(session.plan).toBe(before);
    expect(session.redo()).toBe(true);
    expect(area(session)).toBe(84);
  });

  test("goes back through several of its steps, and stops at one of the user", () => {
    const session = new OneFloor();
    byUser(session);
    byAgent(session);
    byAgent(session);
    expect(session.undoOwn({ origin: agent, ...seen(session) }).status).toBe("undone");
    expect(session.undoOwn({ origin: agent, ...seen(session) }).status).toBe("undone");
    expect(session.undoOwn({ origin: agent, ...seen(session) })).toEqual({ status: "not-yours" });
    expect(session.history.done).toHaveLength(1);
  });

  test.each<[string, (session: OneFloor) => void]>([
    ["with nothing to undo", () => {}],
    ["after a step of the user", (session) => { byAgent(session); byUser(session); }],
    ["after a step of another agent", (session) => byAgent(session, -500, { kind: "agent", name: "Another" })],
    ["after the user undid its step", (session) => { byAgent(session); session.undo(); }],
  ])("is refused %s", (_name, prepare) => {
    const session = new OneFloor();
    prepare(session);
    const { plan, revision } = session;
    expect(session.undoOwn({ origin: agent, ...seen(session) })).toEqual({ status: "not-yours" });
    expect([session.plan, session.revision]).toEqual([plan, revision]);
  });

  test("is refused when it hasn't seen the latest version, or meant another project", () => {
    const session = new OneFloor();
    byAgent(session);
    const outdated = { status: "outdated", sessionId: session.id, revision: 1 };
    expect(session.undoOwn({ origin: agent, sessionId: session.id, baseRevision: 0 })).toEqual(outdated);
    expect(session.undoOwn({ origin: agent, sessionId: "other", baseRevision: 1 })).toEqual(outdated);
    expect(session.history.done).toHaveLength(1);
  });

  test("doesn't stop the user from undoing a step of an agent", () => {
    const session = new OneFloor();
    byAgent(session);
    expect(session.undo()).toBe(true);
  });
});

describe("commands", () => {
  test("the list describes every command, with a schema that refuses other inputs", () => {
    const list = listCommands();
    expect(list.map(({ name, capability }) => [name, capability])).toEqual([
      ["describe-plan", "read"],
      ["start-plan", "replace"],
      ["add-wall", "edit"],
      ["move-wall", "edit"],
      ["move-corner", "edit"],
      ["attach-end", "edit"],
      ["set-size", "edit"],
      ["split-wall", "edit"],
      ["set-thickness", "edit"],
      ["set-locked", "lock"],
      ["delete-walls", "delete"],
      ["place-opening", "edit"],
      ["move-opening", "edit"],
      ["set-opening", "edit"],
      ["delete-openings", "delete"],
      ["place-piece", "edit"],
      ["move-piece", "edit"],
      ["set-piece", "edit"],
      ["delete-pieces", "delete"],
      ["name-room", "edit"],
      ["add-step", "edit"],
      ["move-step-line", "edit"],
      ["move-step-point", "edit"],
      ["delete-steps", "delete"],
      ["set-level", "edit"],
      ["add-floor", "edit"],
      ["set-floor", "edit"],
      ["delete-floor", "delete"],
    ]);
    for (const { title, description, inputSchema } of list) {
      expect(title && description).toBeTruthy();
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
    }
  });

  test.each([
    ["an unknown command", { name: "explode" }, "unknown-command"],
    ["a missing input", { name: "move-wall", input: { wall: RIGHT } }, "invalid-input"],
    ["a wrong type", { name: "move-wall", input: { wall: RIGHT, distance: "10" } }, "invalid-input"],
    ["not a number", { name: "move-wall", input: { wall: RIGHT, distance: Number.NaN } }, "invalid-input"],
    ["an extra input", { name: "move-wall", input: { wall: RIGHT, distance: 1, force: true } }, "invalid-input"],
    ["no input", { name: "start-plan" }, "invalid-input"],
  ])("%s is refused", (_name, command, code) => {
    expect(refusal(new OneFloor().run({ commands: [command], origin: user })).refusal.code).toBe(code);
  });

  test("describe-plan tells everything about the room", () => {
    const answer = accepted(new OneFloor().run({ commands: [call("describe-plan", {})], origin: user }));
    expect(answer.results[0]?.data).toMatchObject({
      unit: "mm",
      totalArea: 80,
      floors: [
        {
          id: "s1", name: "Ground floor", isGround: true, liesAt: 0, ceiling: 2_500, thickness: 200, totalArea: 80,
          rooms: [{ name: "Room", area: 80, inside: { x: 5_000, y: 4_000 } }],
        },
      ],
    });
  });

  test("start-plan replaces everything, even a locked wall, and can be undone", () => {
    const locked = withLock(rectangle, RIGHT);
    const session = new OneFloor(locked);
    accepted(session.run({ commands: [call("start-plan", { shape: "blank" })], origin: user }));
    expect(session.plan.walls.size).toBe(0);
    session.undo();
    expect(session.plan).toBe(locked);
  });
});

describe("move-wall", () => {
  const moved = (session: OneFloor, wall: string, distance: number) =>
    session.run({ commands: [move(wall, distance)], origin: user });

  test("neighbours stretch, and nothing else moves", () => {
    const session = new OneFloor();
    accepted(moved(session, RIGHT, -1_500));
    expect([...session.plan.corners.values()].map(({ x, y }) => [x, y])).toEqual([
      [0, 0], [11_500, 0], [11_500, 8_000], [0, 8_000],
    ]);
  });

  test("a partition moves along the walls it ends on", () => {
    const session = new OneFloor(partitioned());
    accepted(moved(session, "p", -1_000));
    expect(session.plan.corners.get("p-a")).toMatchObject({ x: 5_000, y: 0, attachedTo: TOP });
    expect(area(session)).toBe(79.44);
  });

  test("a partition follows the wall it ends on, and keeps its direction", () => {
    const slanted = withWall(rectangle, "s", [3_000, 0, TOP], [6_000, 8_000, BOTTOM], { thickness: 70 });
    const session = new OneFloor(slanted);
    accepted(moved(session, TOP, -800));
    expect(session.plan.corners.get("s-a")?.x).toBeCloseTo(2_700, 6);
    expect(session.plan.corners.get("s-a")?.y).toBeCloseTo(-800, 6);
    expect(session.plan.corners.get("s-b")).toMatchObject({ x: 6_000, y: 8_000 });
  });

  test("a wall attached to an attached wall follows too", () => {
    const plan = withWall(partitioned(), "q", [0, 3_000, LEFT], [4_000, 3_000, "p"], { kind: "partition", thickness: 70 });
    const session = new OneFloor(plan);
    accepted(moved(session, "p", -1_000));
    expect(session.plan.corners.get("q-b")).toMatchObject({ x: 5_000, y: 3_000 });
    expect(problemIn(session.plan)).toBeUndefined();
  });

  test.each([
    ["through the opposite wall", RIGHT, 12_000, rectangle, "no-space"],
    ["against a locked neighbour", RIGHT, -500, withLock(rectangle, TOP), "locked"],
    ["past the end of the walls it stands on", "p", -7_000, partitioned(), "past-the-end"],
  ])("%s is refused", (_name, wall, distance, plan, reason) => {
    expect(refusal(moved(new OneFloor(plan), wall, distance)).refusal).toMatchObject({ code: "impossible", reason });
  });
});
