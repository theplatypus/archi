// What is seen of other floors, and what of them attracts. See "What is seen of other floors" in data-model.md of several levels.
import { describe, expect, test } from "vitest";
import { type Plan, Session, computed, directionOf } from "../../src/core";
import { gapsOf, othersOf, placesElsewhere, sayGap, seenBeside } from "../../src/editor/floors";
import { type Places, landCorner, landEnd, landFreeEnd, landWall } from "../../src/editor/snapping";
import { Editor, shownPlan } from "../../src/editor/store";
import { fit, toScreen } from "../../src/editor/view";
import { BOTTOM, LEFT, RIGHT, TOP, homeWith, partitioned, rectangle, withOpening, withWall } from "../core/build";
import { startingPlan } from "../../src/core/plan/model";

const SIZE = { width: 1_280, height: 800 };
const partition = { kind: "partition", thickness: 70 } as const;

/** Wider by this much on the right. */
function wider(plan: Plan, by: number): Plan {
  return { ...plan, corners: new Map([...plan.corners].map(([id, corner]) => [id, corner.x >= 10_000 ? { ...corner, x: corner.x + by } : corner])) };
}

const wallX = (plan: Plan, wall: string) => computed(plan).walls.get(wall)?.points.map(({ x }) => Math.round(x)).toSorted((a, b) => a - b);

/** Of a home with this plan below, as seen from the floor above. */
const from = (plan: Plan): Places => placesElsewhere(homeWith([plan, rectangle]), "s2");

describe("what is seen", () => {
  const plan = withOpening(withOpening(partitioned(), "o1", "p", 3_000, "door"), "o2", RIGHT, 2_000);
  const home = homeWith([plan, plan, plan, plan, plan], { ground: "s3" });

  test("one whole floor on the way to the ground, and the outside walls of both", () => {
    const seen = (floor: string) => othersOf(home, floor).map(({ name, isWhole }) => `${name}${isWhole ? " whole" : ""}`);
    expect(seen("s1")).toEqual(["Basement whole"]);
    expect(seen("s2")).toEqual(["Basement 2", "Ground floor whole"]);
    expect(seen("s3")).toEqual(["Basement", "Floor 1"]);
    expect(seen("s4")).toEqual(["Ground floor whole", "Floor 2"]);
    expect(seen("s5")).toEqual(["Floor 1 whole"]);
  });

  test("outside walls that line up aren't drawn, nor their openings", () => {
    const [whole, outside] = othersOf(home, "s4");
    if (!whole || !outside) throw new Error("There are two.");
    expect(seenBeside(rectangle, whole)).toMatchObject({ apart: [], openings: ["o1"] });
    expect(seenBeside(rectangle, whole).inside).toHaveLength(1);
    expect(seenBeside(rectangle, outside)).toEqual({ inside: [], apart: [], openings: [] });
    const moved = wider(rectangle, 500);
    expect(seenBeside(moved, whole).openings).toEqual(["o1", "o2"]);
    expect(seenBeside(moved, whole).apart.map(({ face }) => face.wall)).toEqual([RIGHT]);
    expect(seenBeside(moved, outside)).toMatchObject({ inside: [], openings: [] });
    expect(seenBeside(moved, outside).apart).toHaveLength(1);
  });

  test("a wall lines up by its outside face, however thick it is", () => {
    const [other] = othersOf(homeWith([rectangle, rectangle]), "s2");
    const top = rectangle.walls.get(TOP);
    if (!other || !top) throw new Error("Both are there.");
    const [start, end] = [top.start, top.end];
    const thinner = (by: number): Plan => ({
      ...rectangle,
      corners: new Map([...rectangle.corners].map(([id, corner]) => [id, id === start || id === end ? { ...corner, y: corner.y - by } : corner])),
      walls: new Map(rectangle.walls).set(TOP, { ...top, thickness: 200 }),
    });
    // Its inside face is 10 cm further out, and its outside face in the same place.
    expect(seenBeside(thinner(100), other).apart).toEqual([]);
    expect(seenBeside(thinner(0), other).apart.map(({ face }) => face.wall)).toContain(TOP);
  });

  test("walls end at their corners as they are drawn on their own floor", () => {
    const [other] = othersOf(homeWith([startingPlan("l-shape"), startingPlan("blank")]), "s2");
    if (!other) throw new Error("There is one.");
    const { apart } = seenBeside(startingPlan("blank"), other);
    const { walls, rooms } = computed(other.floor.plan);
    expect(rooms).toHaveLength(1);
    for (const { face, outline } of apart) {
      const key = ({ x, y }: { x: number; y: number }) => `${Math.round(x)} ${Math.round(y)}`;
      expect(new Set(outline.map(key))).toEqual(new Set(walls.get(face.wall)?.points.map(key)));
    }
  });

  test("the distance is from outside face to outside face, and isn't there when they line up", () => {
    const two = homeWith([rectangle, wider(rectangle, 500), rectangle], { ground: "s2" });
    const gaps = gapsOf(wider(rectangle, 500), RIGHT, othersOf(two, "s2"), 15);
    expect(gaps.map(sayGap)).toEqual(["Basement is 50 cm further in", "Floor 1 is 50 cm further in"]);
    // One line for both.
    expect(gaps[0]?.start).toEqual(gaps[1]?.start);
    expect(gapsOf(rectangle, RIGHT, othersOf(two, "s1"), 15).map(sayGap)).toEqual(["Ground floor is 50 cm further out"]);
    expect(gapsOf(rectangle, TOP, othersOf(two, "s1"), 15)).toEqual([]);
  });
});

describe("what attracts", () => {
  const below = withWall(rectangle, "q", [4_000, 0, TOP], [4_000, 8_000, BOTTOM], { thickness: 200 });

  test("exactly the walls that are seen, and the outside ones that line up", () => {
    const home = homeWith([below, below, below], { ground: "s2" });
    expect(placesElsewhere(home, "s1").lines).toHaveLength(5);
    expect(placesElsewhere(home, "s2").lines).toHaveLength(8);
    expect(placesElsewhere(home, "s3").lines).toHaveLength(5);
  });

  test("a wall that is moved: its middle on the middle, or a face on the same face", () => {
    const plan = withWall(rectangle, "p", [3_000, 0, TOP], [3_000, 8_000, BOTTOM], partition);
    const right = directionOf(plan, { ...(plan.walls.get("p") ?? { id: "", start: "", end: "", kind: "wall", thickness: 0, reference: "middle", locked: false }) }).y > 0 ? -1 : 1;
    // The wall below goes from 3900 to 4100, and this one is 70 wide.
    for (const [near, at] of [[3_990, 4_000], [3_930, 3_935], [4_070, 4_065]] as const) {
      const { position, guides } = landWall(plan, "p", right * (near - 3_000), 30, from(below));
      expect(position).toBeCloseTo(right * (at - 3_000));
      expect(guides).toHaveLength(1);
    }
    expect(landWall(plan, "p", right * 994, 30).position).toBe(right * 990);
    expect(landWall(plan, "p", right * 994, 0, from(below))).toEqual({ position: right * 990, guides: [] });
  });

  test("the end of a new wall, free, along its direction and on a wall of its own floor", () => {
    const land = (x: number, y: number, more = {}) => landEnd(rectangle, { x, y }, { within: 100, touching: 50, elsewhere: from(below), thickness: 200, ...more }).position;
    expect(land(4_060, 3_333)).toMatchObject({ end: { x: 4_000 }, at: { x: 4_000, y: 3_330 } });
    const start = { end: { x: 1_000, y: 3_000 }, at: { x: 1_000, y: 3_000 } };
    expect(land(4_060, 3_020, { from: start }).at).toEqual({ x: 4_000, y: 3_000 });
    // Attached to its own floor, and only to it.
    const attached = land(4_060, -100);
    expect(attached.end).toMatchObject({ wall: TOP });
    expect(attached.at.x).toBeCloseTo(4_000);
  });

  test("over a wall at an angle, and then along it", () => {
    const slanted = withWall(rectangle, "q", [2_000, 2_000], [6_000, 4_000], { thickness: 200 });
    const elsewhere = { ...from(slanted), corners: [] };
    const first = landEnd(startingPlan("blank"), { x: 4_020, y: 2_960 }, { within: 80, touching: 50, elsewhere, thickness: 200 }).position;
    expect(first.at.y - 2_000).toBeCloseTo((first.at.x - 2_000) / 2);
    const next = landEnd(startingPlan("blank"), { x: 5_490, y: 3_800 }, { from: first, within: 80, touching: 50, elsewhere, thickness: 200 }).position;
    expect(next.at.y - 2_000).toBeCloseTo((next.at.x - 2_000) / 2);
  });

  test("a corner, and the free end of a wall", () => {
    const moved = wider(rectangle, 500);
    const corner = rectangle.walls.get(RIGHT)?.start ?? "";
    const { y = 0 } = rectangle.corners.get(corner) ?? {};
    expect(landCorner(rectangle, corner, { x: 10_480, y }, 60, from(moved)).position).toEqual({ x: 10_500, y });
    const free = withWall(rectangle, "p", [1_000, 3_000], [3_000, 3_000], partition);
    expect(landFreeEnd(free, "p-b", { x: 3_970, y: 3_005 }, { within: 60, touching: 50, elsewhere: from(below) }).position).toEqual({ x: 4_000, y: 3_000 });
  });

  test("the shown floor wins at the same distance, and joining it comes first", () => {
    const own = withWall(rectangle, "r", [4_100, 2_000], [4_100, 6_000]);
    const elsewhere = { corners: [{ x: 4_000, y: 9_000 }], lines: [] };
    const { position } = landEnd(own, { x: 4_050, y: 7_003 }, { within: 80, touching: 20, elsewhere });
    expect(position.at.x).toBe(4_100);
    const joined = landEnd(own, { x: 4_000, y: 4_000 }, { within: 80, touching: 20, elsewhere: from(below), thickness: 200 });
    expect(joined.position.end).toMatchObject({ wall: "r" });
  });
});

describe("in the editor", () => {
  function open() {
    const editor = new Editor(new Session(homeWith([partitioned(), rectangle])), SIZE);
    editor.showFloor("s2");
    const aim = (freely = false) => {
      editor.toggleDrawing("partition");
      editor.aimWall({ x: 4_060, y: 3_000 }, { freely });
      const { mode } = editor.getState();
      editor.cancel();
      return mode.kind === "drawing" ? mode.aim?.at.x : undefined;
    };
    return { editor, aim };
  }

  test("Alt, Snap off and hidden floors stop it, and none of these is a step", () => {
    const { editor, aim } = open();
    expect(aim()).toBe(4_000);
    expect(aim(true)).toBe(4_060);
    editor.toggleSnap();
    expect(aim()).toBe(4_060);
    editor.toggleSnap();
    editor.toggleOthers();
    expect(editor.getState().others).toBe(false);
    expect(aim()).toBe(4_060);
    editor.toggleOthers();
    expect(aim()).toBe(4_000);
    expect(editor.session.history.done).toHaveLength(0);
  });

  test("nothing of another floor is kept or attached", () => {
    const { editor } = open();
    const [below] = editor.session.home.floors;
    editor.toggleDrawing("partition");
    for (const y of [0, 8_000]) {
      editor.aimWall({ x: 4_060, y });
      editor.placeEnd();
    }
    const { plan, home } = editor.getState();
    const [added] = [...plan.walls.values()].filter(({ id }) => !rectangle.walls.has(id));
    expect(wallX(plan, added?.id ?? "")).toEqual(wallX(partitioned(), "p"));
    expect(home.floors[0]).toBe(below);
    for (const { attachedTo } of plan.corners.values()) if (attachedTo !== undefined) expect(plan.walls.has(attachedTo)).toBe(true);
  });

  test("a wall dragged away shows the other one during the gesture, and comes back to it", () => {
    const { editor } = open();
    const seen = () => othersOf(editor.getState().home, "s2").flatMap((other) => seenBeside(shownPlan(editor.getState()), other).apart);
    editor.grab({ kind: "wall", id: LEFT }, { x: -150, y: 4_000 });
    editor.dragTo({ x: -650, y: 4_000 });
    expect(seen().map(({ face }) => face.wall)).toEqual([LEFT]);
    editor.dragTo({ x: -190, y: 4_000 });
    expect(seen()).toEqual([]);
    editor.drop();
    expect(editor.session.history.done).toHaveLength(0);
  });

  test("the view isn't moved by other floors", () => {
    const { editor } = open();
    editor.fit();
    expect(toScreen(editor.getState().view, { x: 0, y: 0 })).toEqual(toScreen(fit(rectangle, SIZE), { x: 0, y: 0 }));
  });
});
