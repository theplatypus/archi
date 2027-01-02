import { describe, expect, test } from "vitest";
import { type Plan, edgesOf } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, type Held, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, turnedRound, withLock, withOpening, withWall, OneFloor } from "../core/build";

/**
 * At this scale, the middle attracts within 80 mm. An opening leaves its wall 240 mm away from it, for another one
 * within 140 mm of the pointer.
 */
function open(plan: Plan) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  editor.selectOpening("o");
  return editor;
}

const opening: Held = { kind: "opening", id: "o" };
const startEdge: Held = { kind: "start-edge", id: "o" };
const endEdge: Held = { kind: "end-edge", id: "o" };
const shown = (editor: Editor) => {
  const found = shownPlan(editor.getState()).openings.get("o");
  if (!found) throw new Error("It is gone.");
  return found;
};
const guides = (editor: Editor) => {
  const { mode } = editor.getState();
  return "guides" in mode ? mode.guides : [];
};
const key = (name: string) => ({ key: name, metaKey: false, ctrlKey: false, shiftKey: false });

/** A door of 90 cm in the top wall, held 100 mm to the right of its middle. */
const doorAt3m = withOpening(rectangle, "o", TOP, 3_000, "door");
const HELD = { x: 3_100, y: -150 };

describe("sliding", () => {
  test("follows the pointer from where it is held, on whole centimetres, as one step to undo", () => {
    const editor = open(doorAt3m);
    editor.grab(opening, HELD);
    editor.dragTo({ x: 3_504, y: -150 });
    editor.dragTo({ x: 4_104, y: 60 });
    expect(shown(editor)).toEqual({ ...doorAt3m.openings.get("o"), at: 4_000 });
    expect(editor.getState().plan).toBe(doorAt3m);
    editor.drop();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, opening: "o" });
    expect(shown(editor).at).toBe(4_000);
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(doorAt3m);
  });

  test("stops at a corner and at a neighbour, and goes on beyond it", () => {
    const editor = open(withOpening(doorAt3m, "n", TOP, 6_000));
    editor.grab(opening, HELD);
    const at = (x: number) => {
      editor.dragTo({ x: x + 100, y: -150 });
      return shown(editor).at;
    };
    expect(at(-5_000)).toBe(450);
    // The window goes from 5 400 to 6 600.
    expect(at(5_200)).toBe(4_950);
    expect(at(5_900)).toBe(4_950);
    expect(at(6_100)).toBe(7_050);
    expect(at(8_000)).toBe(8_000);
    expect(at(20_000)).toBe(9_550);
    expect(at(3_000)).toBe(3_000);
  });

  test("the middle of the free space attracts, with a guide, unless Alt is held or Snap is off", () => {
    const editor = open(withOpening(doorAt3m, "n", TOP, 8_000));
    editor.grab(opening, HELD);
    // Free from 0 to 7 400.
    editor.dragTo({ x: 3_770, y: -150 });
    expect(shown(editor).at).toBe(3_700);
    expect(guides(editor)).toHaveLength(1);
    editor.dragTo({ x: 3_770, y: -150 }, { freely: true });
    expect(shown(editor).at).toBe(3_670);
    expect(guides(editor)).toEqual([]);
    editor.toggleSnap();
    editor.dragTo({ x: 3_770, y: -150 });
    expect(shown(editor).at).toBe(3_670);
  });

  test("a locked wall doesn't hold it", () => {
    const editor = open(withLock(doorAt3m, TOP));
    editor.grab(opening, HELD);
    editor.dragTo({ x: 4_100, y: -150 });
    editor.drop();
    expect(shown(editor).at).toBe(4_000);
  });

  test("coming back to where it began, or a click, adds no step", () => {
    const editor = open(doorAt3m);
    editor.grab(opening, HELD);
    editor.drop();
    editor.grab(opening, HELD);
    editor.dragTo({ x: 5_000, y: -150 });
    editor.dragTo({ x: 9_850, y: 4_000 });
    editor.dragTo({ x: 3_103, y: -150 });
    editor.drop();
    expect(editor.session.history.done).toEqual([]);
    expect(editor.getState().plan).toBe(doorAt3m);
  });

  test.each([opening, startEdge])("Escape, an interruption or undo drops the drag of %o", (held) => {
    const editor = open(rectangle);
    editor.session.run({ commands: [{ name: "place-opening", input: { wall: TOP, at: 3_000, kind: "door", newOpening: "o" } }], origin: { kind: "user" } });
    const { plan } = editor.getState();
    editor.selectOpening("o");
    for (const stop of [() => press(editor, key("Escape")), () => editor.cancel()]) {
      editor.grab(held, HELD);
      editor.dragTo({ x: 2_000, y: -150 });
      expect(shownPlan(editor.getState())).not.toBe(plan);
      stop();
      editor.dragTo({ x: 1_500, y: -150 });
      editor.drop();
      expect(shownPlan(editor.getState())).toBe(plan);
      expect(editor.getState().opening).toBe("o");
      expect(editor.session.history.done).toHaveLength(1);
    }
    editor.grab(held, HELD);
    editor.dragTo({ x: 2_000, y: -150 });
    editor.undo();
    expect(shownPlan(editor.getState())).toBe(rectangle);
    editor.drop();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, opening: undefined });
  });
});

describe("another wall", () => {
  test("takes it once the pointer is clearly out of its own and on the other", () => {
    const editor = open(doorAt3m);
    editor.grab(opening, HELD);
    // Out of its wall, but not near another.
    editor.dragTo({ x: 9_700, y: 3_000 });
    expect(shown(editor).wall).toBe(TOP);
    editor.dragTo({ x: 9_870, y: 3_000 });
    expect(shown(editor)).toMatchObject({ wall: RIGHT, at: 3_000, opensTo: "right" });
    // It holds on to that one in the same way.
    editor.dragTo({ x: 9_770, y: 3_500 });
    expect(shown(editor)).toMatchObject({ wall: RIGHT, at: 3_500 });
    editor.drop();
    expect(editor.session.history.done).toHaveLength(1);
    expect(shown(editor).wall).toBe(RIGHT);
  });

  test("the pointer only just out of its wall doesn't move it, even beside another wall", () => {
    const editor = open(doorAt3m);
    editor.grab(opening, HELD);
    editor.dragTo({ x: 9_900, y: 230 });
    expect(shown(editor).wall).toBe(TOP);
    editor.dragTo({ x: 9_900, y: 250 });
    expect(shown(editor).wall).toBe(RIGHT);
  });

  test("a door opens to the side the pointer comes from, and as before when it is back", () => {
    const outside: Plan = { ...doorAt3m, openings: new Map([...doorAt3m.openings].map(([id, door]) => [id, { ...door, opensTo: "left" } as typeof door])) };
    const editor = open(outside);
    editor.grab(opening, HELD);
    editor.dragTo({ x: 5_000, y: 7_900 });
    // The bottom wall goes to the left, so that the inside is on its right.
    expect(shown(editor)).toMatchObject({ wall: BOTTOM, at: 5_000, opensTo: "right" });
    // Crossing that wall doesn't turn the door.
    editor.dragTo({ x: 6_000, y: 8_290 });
    expect(shown(editor)).toMatchObject({ wall: BOTTOM, at: 4_000, opensTo: "right" });
    editor.dragTo({ x: 6_000, y: -100 });
    expect(shown(editor)).toMatchObject({ wall: TOP, at: 5_900, opensTo: "left" });
  });

  test("without space there, it goes on sliding in its own", () => {
    const short = withWall(doorAt3m, "short", [5_000, 3_000], [5_000, 3_800], { kind: "partition", thickness: 70 });
    const editor = open(short);
    editor.grab(opening, HELD);
    editor.dragTo({ x: 5_000, y: 3_400 });
    expect(shown(editor)).toMatchObject({ wall: TOP, at: 4_900 });
    expect(editor.getState().mode).not.toHaveProperty("reason");
  });

  test("past the end of its wall, only a wall right under the pointer takes it", () => {
    const editor = open(doorAt3m);
    editor.grab(opening, HELD);
    editor.dragTo({ x: 10_290, y: -150 });
    expect(shown(editor)).toMatchObject({ wall: TOP, at: 9_550 });

    // Two halves in line.
    const halves = new OneFloor(doorAt3m);
    halves.run({ commands: [{ name: "split-wall", input: { wall: TOP, distance: 5_000, newWall: "half" } }], origin: { kind: "user" } });
    const other = open(halves.plan);
    other.grab(opening, HELD);
    other.dragTo({ x: 5_200, y: -150 });
    expect(shown(other)).toMatchObject({ wall: TOP, at: 4_550 });
    other.dragTo({ x: 7_000, y: -150 });
    expect(shown(other)).toMatchObject({ wall: "half", at: 2_000 });
  });
});

describe("the side of a window", () => {
  const windowAt3m = withOpening(partitioned(7_000), "o", TOP, 3_000);
  const opening3 = windowAt3m.openings.get("o");
  if (opening3?.kind !== "window") throw new Error("There is no window.");
  const outwards: Plan = { ...windowAt3m, openings: new Map([["o", { ...opening3, opensTo: "left" }]]) };
  const grabbed = (plan: Plan) => {
    const editor = open(plan);
    editor.grab(opening, HELD);
    return editor;
  };
  const to = (editor: Editor, x: number, y: number) => {
    editor.dragTo({ x, y });
    const { wall, ...now } = shown(editor);
    return [wall, now.kind === "window" && now.opensTo];
  };

  test("stays along its wall, on both sides of the pointer", () => {
    for (const [plan, side] of [[windowAt3m, "right"], [outwards, "left"]] as const) {
      const editor = grabbed(plan);
      for (const y of [-290, 60]) expect(to(editor, 4_000, y)).toEqual([TOP, side]);
    }
  });

  test("is still into the room, or out of it, on another wall, and as before when it is back", () => {
    const bottom = turnedRound(rectangle).walls.get(BOTTOM);
    if (!bottom) throw new Error("There is no wall at the bottom.");
    for (const [from, inside, outside] of [[windowAt3m, "right", "left"], [outwards, "left", "right"]] as const) {
      // The bottom wall goes the other way here, so that the room is on its left.
      const plan: Plan = { ...from, walls: new Map(from.walls).set(BOTTOM, bottom) };
      const editor = grabbed(plan);
      expect(to(editor, 100, 3_000)).toEqual([LEFT, inside]);
      // From inside, then crossing that wall.
      expect(to(editor, 3_000, 7_900)).toEqual([BOTTOM, outside]);
      expect(to(editor, 3_000, 8_280)).toEqual([BOTTOM, outside]);
      expect(to(editor, 3_100, -150)).toEqual([TOP, inside]);
      editor.drop();
      expect(editor.session.history.done).toHaveLength(0);
      expect(editor.getState().plan).toBe(plan);
    }
  });

  test("is that of the pointer when it came to a wall between two rooms", () => {
    for (const from of [windowAt3m, outwards]) {
      const editor = grabbed(from);
      // The partition goes down, so that its right is towards the left of the screen.
      expect(to(editor, 6_900, 3_000)).toEqual(["p", "right"]);
      // Crossing it doesn't turn the window.
      expect(to(editor, 7_100, 3_500)).toEqual(["p", "right"]);
      expect(to(editor, 3_100, -150)[0]).toBe(TOP);
      expect(to(editor, 7_100, 3_000)).toEqual(["p", "left"]);
      editor.drop();
      expect(editor.session.history.done).toHaveLength(1);
      editor.undo();
      expect(editor.getState().plan).toBe(from);
    }
  });
});

describe("widening", () => {
  test.each([
    [endEdge, 3_450, { from: 2_550, to: 3_950 }, 500],
    [startEdge, 2_550, { from: 2_050, to: 3_450 }, -500],
  ])("dragging %o changes the width, and the other edge stays", (edge, x, expected, by) => {
    const editor = open(doorAt3m);
    // Held 60 mm off the edge, which doesn't jump to the pointer.
    editor.grab(edge, { x: x + 60, y: -150 });
    editor.dragTo({ x: x + 60 + by + 3, y: 400 });
    expect(edgesOf(shown(editor))).toEqual(expected);
    expect(shown(editor).width).toBe(1_400);
    editor.drop();
    expect(editor.session.history.done).toHaveLength(1);
    expect(edgesOf(shown(editor))).toEqual(expected);
    editor.undo();
    expect(editor.getState().plan).toBe(doorAt3m);
  });

  test("stops at 30 cm, at the next neighbour and at the end of the wall", () => {
    const editor = open(withOpening(doorAt3m, "n", TOP, 6_000));
    editor.grab(endEdge, { x: 3_450, y: 0 });
    editor.dragTo({ x: 1_000, y: 0 });
    expect(edgesOf(shown(editor))).toEqual({ from: 2_550, to: 2_850 });
    editor.dragTo({ x: 9_000, y: 0 });
    expect(edgesOf(shown(editor))).toEqual({ from: 2_550, to: 5_400 });
    editor.cancel();
    editor.grab(startEdge, { x: 2_550, y: 0 });
    editor.dragTo({ x: 9_000, y: 0 });
    expect(edgesOf(shown(editor))).toEqual({ from: 3_150, to: 3_450 });
    editor.dragTo({ x: -3_000, y: 0 });
    expect(edgesOf(shown(editor))).toEqual({ from: 0, to: 3_450 });
  });

  test("never goes over the greatest width", () => {
    const editor = open(withOpening(withWall(rectangle, "long", [0, 20_000], [15_000, 20_000]), "o", "long", 3_000, "plain"));
    editor.grab(endEdge, { x: 3_450, y: 20_000 });
    editor.dragTo({ x: 14_900, y: 20_000 });
    expect(shown(editor).width).toBe(10_000);
  });

  test("reaches a neighbour that isn't on a whole centimetre", () => {
    const editor = open(partitioned(4_003.4));
    editor.session.run({ commands: [{ name: "place-opening", input: { wall: TOP, at: 2_000, kind: "window", newOpening: "o" } }], origin: { kind: "user" } });
    editor.grab(endEdge, { x: 2_600, y: 0 });
    editor.dragTo({ x: 3_991, y: 0 });
    // The partition is 7 cm thick.
    expect(edgesOf(shown(editor)).from).toBeCloseTo(1_400, 6);
    expect(edgesOf(shown(editor)).to).toBeCloseTo(3_968.4, 6);
  });

  test("a handle works on a wall that goes up too", () => {
    const editor = open(withOpening(rectangle, "o", LEFT, 4_000, "window"));
    // The left wall starts at the bottom, so its end is at the top.
    editor.grab(endEdge, { x: 0, y: 3_400 });
    editor.dragTo({ x: 0, y: 3_000 });
    expect(edgesOf(shown(editor))).toEqual({ from: 3_400, to: 5_000 });
  });
});

test("nothing starts on an opening that is gone", () => {
  const editor = open(doorAt3m);
  editor.deleteOpening();
  for (const held of [opening, startEdge, endEdge]) {
    editor.grab(held, HELD);
    expect(editor.getState().mode.kind).toBe("idle");
  }
});
