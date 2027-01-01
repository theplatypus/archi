// Adding, changing and deleting floors. See contracts/commands.md of several levels.
import { describe, expect, test } from "vitest";
import { type Call, type Home, Session, call, floorName, liesAt } from "../../src/core";
import { runCommand } from "../../src/core/commands/registry";
import { startingPlan } from "../../src/core/plan/model";
import { LEFT, RIGHT, TOP, homeWith, partitioned, rectangle, withLock, withOpening, withPiece } from "./build";

const user = { kind: "user" } as const;
const one = homeWith([rectangle]);
const blank = startingPlan("blank");

function ran(home: Home, command: Call) {
  const done = runCommand(home, command);
  if ("refusal" in done) throw new Error(done.refusal.message);
  return done;
}

function refusalOf(home: Home, command: Call) {
  const done = runCommand(home, command);
  if (!("refusal" in done)) throw new Error("Not refused");
  return done.refusal;
}

const ids = ({ floors }: Home) => floors.map(({ id }) => id);

describe("add-floor", () => {
  test("goes above the highest or below the lowest, and the ground floor stays the same one", () => {
    let { home } = ran(one, call("add-floor", { where: "above", walls: "none" }));
    home = ran(home, call("add-floor", { where: "below", walls: "none" })).home;
    home = ran(home, call("add-floor", { where: "above", walls: "none" })).home;
    home = ran(home, call("add-floor", { where: "below", walls: "none" })).home;
    expect(ids(home)).toEqual(["s5", "s3", "s1", "s2", "s4"]);
    expect(home.ground).toBe("s1");
    expect(home.floors[2]).toBe(one.floors[0]);
    expect(home.floors.map(({ id }) => floorName(home, id))).toEqual(["Basement 2", "Basement", "Ground floor", "Floor 1", "Floor 2"]);
    expect(home.floors.map(({ id }) => liesAt(home, id))).toEqual([-5_400, -2_700, 0, 2_700, 5_400]);
  });

  test("gets the outside walls of the floor next to it, unlocked, and nothing else of it", () => {
    const furnished = withPiece(withOpening(withLock(partitioned(), TOP), "o1", LEFT, 3_000), "f1", 7_000, 4_000);
    const home = homeWith([rectangle, { ...furnished, rooms: [{ name: "Kitchen", x: 2_000, y: 4_000 }] }]);
    const above = ran(home, call("add-floor", { where: "above", walls: "same" }));
    expect(above.home.floors[2]).toEqual({ id: "s3", ceiling: 2_500, thickness: 200, plan: rectangle });
    expect(above.result).toEqual({ floor: "s3", created: ["c1", "c2", "c3", "c4", "w1", "w2", "w3", "w4"], removed: [], floorCreated: true });
    expect(above.home.floors[1]).toBe(home.floors[1]);
  });

  test("blank has nothing on it", () => {
    const { home, result } = ran(one, call("add-floor", { where: "below", walls: "none" }));
    expect(home.floors[0]?.plan).toEqual(blank);
    expect(result).toEqual({ floor: "s2", created: [], removed: [], floorCreated: true });
  });

  test("takes a name, heights and an id, within their limits", () => {
    const { home } = ran(one, call("add-floor", { where: "above", walls: "none", name: " Attic ", ceiling: 1_000, thickness: 0, newFloor: "attic" }));
    expect(home.floors[1]).toMatchObject({ id: "attic", name: "Attic", ceiling: 1_000, thickness: 0 });
    for (const wrong of [{ ceiling: 999 }, { ceiling: 10_001 }, { thickness: -1 }, { thickness: 1_001 }, { name: "x".repeat(61) }, { newFloor: "No Id" }, { walls: "some" }, { floor: "s1" }]) {
      expect(refusalOf(one, { name: "add-floor", input: { where: "above", walls: "none", ...wrong } }), JSON.stringify(wrong)).toMatchObject({ code: "invalid-input" });
    }
    expect(ran(one, call("add-floor", { where: "above", walls: "none", name: "  " })).home.floors[1]).not.toHaveProperty("name");
  });

  test("its id can be used later in the same transaction, and one undo removes all of it", () => {
    const session = new Session(one);
    const answer = session.run({
      commands: [
        call("add-floor", { where: "above", walls: "same", newFloor: "up" }),
        call("add-wall", { floor: "up", from: { wall: TOP, distance: 4_000 }, to: { x: 4_000, y: 8_000 }, kind: "partition" }),
      ],
      origin: user,
    });
    expect(answer).toMatchObject({ status: "accepted", results: [{ floor: "up", floorCreated: true }, { floor: "up" }] });
    expect(session.home.floors[0]).toBe(one.floors[0]);
    session.undo();
    expect(session.home).toBe(one);
  });

  test("is refused for an id in use, without walls to copy, and for a 21st floor", () => {
    expect(refusalOf(one, call("add-floor", { where: "above", walls: "none", newFloor: "s1" }))).toMatchObject({ code: "invalid-input", message: "The id s1 is already in use." });
    expect(refusalOf(homeWith([blank]), call("add-floor", { where: "above", walls: "same" }))).toEqual({
      code: "impossible", reason: "no-outside-walls", floor: "s1", message: "Ground floor has no closed room, so there are no outside walls to copy.",
    });
    const full = homeWith(Array.from({ length: 20 }, () => blank));
    expect(refusalOf(full, call("add-floor", { where: "above", walls: "none" }))).toEqual({ code: "impossible", reason: "too-many-floors", message: "A home can have 20 floors at most." });
  });
});

describe("set-floor", () => {
  const home = homeWith([rectangle, rectangle, rectangle]);

  test("changes only what is named, and no plan", () => {
    const named = ran(home, call("set-floor", { floor: "s2", name: " Children " }));
    expect(named.home.floors[1]).toEqual({ ...home.floors[1], name: "Children" });
    const high = ran(named.home, call("set-floor", { floor: "s2", ceiling: 2_800 }));
    expect(high.home.floors[1]).toEqual({ ...home.floors[1], name: "Children", ceiling: 2_800 });
    expect(high.home.floors[1]?.plan).toBe(rectangle);
    expect(high.home.floors[0]).toBe(home.floors[0]);
    expect(high.result).toEqual({ floor: "s2", created: [], removed: [] });
  });

  test("the floors above follow", () => {
    const heights = (given: Home) => given.floors.map(({ id }) => liesAt(given, id));
    expect(heights(home)).toEqual([0, 2_700, 5_400]);
    expect(heights(ran(home, call("set-floor", { floor: "s1", ceiling: 3_000, thickness: 300 })).home)).toEqual([0, 3_300, 6_000]);
  });

  test("an empty name brings back the usual one", () => {
    const named = ran(home, call("set-floor", { floor: "s3", name: "Attic" })).home;
    const usual = ran(named, call("set-floor", { floor: "s3", name: " " })).home;
    expect(usual.floors[2]).not.toHaveProperty("name");
    expect(floorName(usual, "s3")).toBe("Floor 2");
  });

  test("nothing new is no change", () => {
    expect(ran(home, call("set-floor", { floor: "s1", ceiling: 2_500 })).home).toBe(home);
  });

  test("is refused without anything to change, out of range, and for a floor that isn't there", () => {
    for (const wrong of [{}, { ceiling: 999 }, { ceiling: 10_001 }, { thickness: 1_001 }, { name: "x".repeat(61) }]) {
      expect(refusalOf(home, { name: "set-floor", input: { floor: "s1", ...wrong } }), JSON.stringify(wrong)).toMatchObject({ code: "invalid-input" });
    }
    expect(refusalOf(home, { name: "set-floor", input: { ceiling: 2_600 } })).toMatchObject({ code: "invalid-input" });
    expect(refusalOf(home, call("set-floor", { floor: "s9", ceiling: 2_600 }))).toEqual({ code: "unknown-element", id: "s9", message: "The home has no floor s9." });
  });
});

describe("delete-floor", () => {
  const home = homeWith([rectangle, rectangle, rectangle], { ground: "s2" });

  test.each([
    ["s1", ["s2", "s3"], "s2"],
    ["s2", ["s1", "s3"], "s3"],
    ["s3", ["s1", "s2"], "s2"],
  ])("%s leaves %j, with %s as the ground floor", (floor, left, ground) => {
    const { home: after, result } = ran(home, call("delete-floor", { floor }));
    expect(ids(after)).toEqual(left);
    expect(after.ground).toBe(ground);
    expect(result).toEqual({ floor, created: [], removed: ["c1", "c2", "c3", "c4", "w1", "w2", "w3", "w4"], floorRemoved: true });
  });

  test("the one below becomes the ground floor when there is none above", () => {
    expect(ran({ ...home, ground: "s3" }, call("delete-floor", { floor: "s3" })).home.ground).toBe("s2");
  });

  test("takes locked walls too, which are back and locked after undo", () => {
    const locked = homeWith([rectangle, withLock(rectangle, RIGHT)]);
    const session = new Session(locked);
    expect(session.run({ commands: [call("delete-floor", { floor: "s2" })], origin: user }).status).toBe("accepted");
    expect(ids(session.home)).toEqual(["s1"]);
    session.undo();
    expect(session.home).toBe(locked);
  });

  test("is refused for the only floor, and for one that isn't there", () => {
    expect(refusalOf(one, call("delete-floor", { floor: "s1" }))).toEqual({ code: "impossible", reason: "last-floor", floor: "s1", message: "A home needs at least one floor." });
    expect(refusalOf(home, call("delete-floor", { floor: "s9" }))).toMatchObject({ code: "unknown-element", id: "s9" });
  });
});

test("starting again replaces the plan of one floor, and keeps its name and heights", () => {
  const home = ran(homeWith([rectangle, rectangle]), call("set-floor", { floor: "s2", name: "Attic", ceiling: 2_000 })).home;
  const { home: after } = ran(home, call("start-plan", { floor: "s2", shape: "blank" }));
  expect(after.floors[1]).toEqual({ id: "s2", name: "Attic", ceiling: 2_000, thickness: 200, plan: blank });
  expect(after.floors[0]).toBe(home.floors[0]);
});
