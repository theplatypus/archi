import { describe, expect, test } from "vitest";
import { type Call, type Home, Session, call, listCommands } from "../../src/core";
import { homeOf } from "../../src/core/home/home";
import { runCommand } from "../../src/core/commands/registry";
import { RIGHT, rectangle } from "./build";

const two: Home = { ground: "s1", floors: [...homeOf().floors, { id: "s2", ceiling: 2_500, thickness: 200, plan: rectangle }] };
const move = (more: object = {}): Call => ({ name: "move-wall", input: { wall: RIGHT, distance: 500, ...more } });
const ABOUT_THE_HOME = ["describe-plan", "add-floor", "set-floor", "delete-floor"];

function refusalOf(home: Home, given: Call) {
  const ran = runCommand(home, given);
  if (!("refusal" in ran)) throw new Error("Not refused");
  return ran.refusal;
}

describe("which floor a command is about", () => {
  test("every command about a plan takes a floor, which it doesn't require", () => {
    for (const { name, inputSchema } of listCommands()) {
      if (ABOUT_THE_HOME.includes(name)) continue;
      const { properties, required, additionalProperties } = inputSchema as { properties: Record<string, { description?: string }>; required: string[]; additionalProperties: boolean };
      expect(properties["floor"]?.description, name).toContain("floor");
      expect(required, name).not.toContain("floor");
      expect(additionalProperties, name).toBe(false);
    }
  });

  test("with one floor, it can be left out or given", () => {
    for (const more of [{}, { floor: "s1" }]) {
      expect(runCommand(homeOf(), move(more))).toMatchObject({ result: { floor: "s1", created: [], removed: [] } });
    }
  });

  test("with several, only the one that is given changes", () => {
    const ran = runCommand(two, move({ floor: "s2" }));
    if ("refusal" in ran) throw new Error(ran.refusal.message);
    expect(ran.result.floor).toBe("s2");
    expect(ran.home.floors[0]).toBe(two.floors[0]);
    expect(ran.home.floors[1]?.plan.corners.get("c2")?.x).toBe(9_500);
  });

  test("with several and none given, it is refused and the floors are listed", () => {
    expect(refusalOf(two, move())).toMatchObject({
      code: "invalid-input",
      message: "This home has several floors. Say which one: s1 is Ground floor, s2 is Floor 1.",
    });
  });

  test("one that isn't there is refused, also with a single floor", () => {
    for (const home of [homeOf(), two]) expect(refusalOf(home, move({ floor: "s9" }))).toEqual({ code: "unknown-element", message: "The home has no floor s9.", id: "s9" });
  });

  test("anything else than an id is refused", () => {
    for (const floor of [1, null, "", "No Such Id", {}]) expect(refusalOf(two, move({ floor }))).toMatchObject({ code: "invalid-input" });
  });

  test("refusals about a plan have the floor", () => {
    expect(refusalOf(two, { name: "move-wall", input: { floor: "s2", wall: "nope", distance: 1 } })).toMatchObject({ code: "unknown-element", id: "nope", floor: "s2" });
    expect(refusalOf(two, { name: "move-wall", input: { floor: "s2", wall: RIGHT, distance: 9_990 } })).toMatchObject({ code: "impossible", floor: "s2" });
  });
});

describe("a session with several floors", () => {
  const user = { kind: "user" } as const;

  test("starts with one floor and the starting room", () => {
    expect(new Session().home).toEqual(homeOf());
  });

  test("a view of one floor has its plan, and changes that one only", () => {
    const session = new Session(two);
    const upper = session.on("s2");
    const answer = upper.run({ commands: [call("move-wall", { wall: RIGHT, distance: 500 })], origin: user });
    if (answer.status !== "accepted") throw new Error(answer.status);
    expect(answer.plan).toBe(upper.plan);
    expect(upper.plan.corners.get("c2")?.x).toBe(9_500);
    expect(session.home.floors[0]).toBe(two.floors[0]);
    session.undo();
    expect(upper.plan).toBe(rectangle);
  });

  test("a view of a floor that isn't there is an error of the program", () => {
    expect(() => new Session(two).on("s9").plan).toThrow("s9");
  });

  test("a dry run makes one new plan, and every other floor stays the same object", () => {
    const session = new Session(two);
    const answer = session.run({ commands: [call("move-wall", { wall: RIGHT, distance: 500, floor: "s2" })], origin: user, dryRun: true });
    if (answer.status !== "accepted") throw new Error(answer.status);
    expect(answer.home.floors[0]).toBe(two.floors[0]);
    expect(session.home).toBe(two);
  });

  test("changes to several floors are one step, and a refusal among them changes none", () => {
    const session = new Session(two);
    const both = [move({ floor: "s1" }), move({ floor: "s2" })];
    expect(session.run({ commands: [...both, move({ floor: "s3" })], origin: user })).toMatchObject({ status: "refused", command: 2 });
    expect(session.home).toBe(two);
    session.run({ commands: both, origin: user });
    expect(session.history.done).toHaveLength(1);
    expect(session.history.done[0]?.before).toBe(two);
    session.undo();
    expect(session.home).toBe(two);
  });

  test("a change that leaves the home identical adds no step", () => {
    const session = new Session(two);
    session.run({ commands: [move({ floor: "s2" }), move({ floor: "s2", distance: -500 })], origin: user });
    expect(session.home).toBe(two);
    expect(session.history.done).toEqual([]);
  });
});
