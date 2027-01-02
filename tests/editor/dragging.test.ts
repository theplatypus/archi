import { describe, expect, test, vi } from "vitest";
import { type Plan, computed } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import type { Grip } from "../../src/editor/modes";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, pieceOf, rectangle, withLock, withOpening, withPiece, withWall, OneFloor } from "../core/build";

/** At this scale, snapping reaches 80 mm. */
function open(plan: Plan = rectangle) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  return editor;
}

const wall = (id: string): Grip => ({ kind: "wall", id });
const corner = (id: string): Grip => ({ kind: "corner", id });
const shown = (editor: Editor, id: string) => {
  const { x, y } = shownPlan(editor.getState()).corners.get(id) ?? { x: Number.NaN, y: Number.NaN };
  return [x, y];
};
const mode = (editor: Editor) => {
  const { mode: current } = editor.getState();
  if (current.kind !== "dragging") throw new Error("Not dragging");
  return current;
};

describe("dragging", () => {
  test("a wall follows sideways, in whole centimetres, and is one step to undo", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    for (const x of [100, 700, 1_003]) editor.dragTo({ x, y: 4_000 + x });
    expect(shown(editor, "c1")).toEqual([1_000, 0]);
    expect(editor.session.revision).toBe(0);
    editor.drop();
    expect(editor.getState().plan.corners.get("c4")).toMatchObject({ x: 1_000, y: 8_000 });
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
  });

  test("a corner keeps its distance to the pointer that holds it", () => {
    const editor = open();
    editor.grab(corner("c1"), { x: -150, y: -150 });
    editor.dragTo({ x: -1_650, y: -850 });
    expect(shown(editor, "c1")).toEqual([-1_500, -700]);
  });

  test("it stops at the last possible place, says why, and goes on when the pointer comes back", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 4_000 });
    editor.dragTo({ x: 13_000, y: 4_000 });
    // The walls between it and the opposite one.
    expect(mode(editor).reason).toBe("Too short");
    const [x = 0] = shown(editor, "c1");
    expect(x).toBeGreaterThan(9_800);
    expect(x).toBeLessThan(10_000);
    expect(x % 10).toBe(0);
    editor.dragTo({ x: 14_000, y: 4_000 });
    expect(shown(editor, "c1")).toEqual([x, 0]);
    editor.dragTo({ x: 6_000, y: 4_000 });
    expect(mode(editor).reason).toBeUndefined();
    expect(shown(editor, "c1")).toEqual([6_000, 0]);
  });

  test("a single jump to an impossible place lands as close as possible", () => {
    const editor = open();
    editor.grab(corner("c1"), { x: 0, y: 0 });
    editor.dragTo({ x: 14_000, y: 0 });
    expect(mode(editor).reason).toBeDefined();
    expect(shown(editor, "c1")).toEqual([9_920, 0]);
  });

  test("at its limit, the same preview stays, so that nothing is drawn again, and the drop gives what was shown", () => {
    const editor = open(withOpening(partitioned(), "o", TOP, 2_000));
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    editor.dragTo({ x: 8_000, y: 4_000 });
    const { preview, reason } = mode(editor);
    expect(reason).toBeDefined();
    for (const x of [8_010, 9_000, 7_500]) {
      editor.dragTo({ x, y: 4_000 });
      expect(mode(editor)).toMatchObject({ reason, pointer: { x } });
      expect(mode(editor).preview).toBe(preview);
    }
    editor.dragTo({ x: 500, y: 4_000 });
    expect(shown(editor, "c1")).toEqual([500, 0]);
    editor.dragTo({ x: 8_000, y: 4_000 });
    expect(mode(editor).preview).toEqual(preview);
    editor.drop();
    expect(editor.getState().plan).toEqual(preview);
  });

  test("a locked wall holds, and nothing is added to undo", () => {
    const editor = open(withLock(rectangle, TOP));
    editor.grab(wall(LEFT), { x: 0, y: 4_000 });
    editor.dragTo({ x: 500, y: 4_000 });
    expect(mode(editor).reason).toBe("Locked wall");
    editor.drop();
    expect(editor.session.history.done).toEqual([]);
  });

  test("Escape, an interruption or undo drops the drag", () => {
    const editor = open();
    for (const stop of [() => press(editor, key("Escape")), () => editor.cancel()]) {
      editor.grab(wall(LEFT), { x: 0, y: 0 });
      editor.dragTo({ x: 900, y: 0 });
      stop();
      editor.dragTo({ x: 950, y: 0 });
      editor.drop();
      expect(shownPlan(editor.getState())).toBe(rectangle);
      expect(editor.session.history.done).toEqual([]);
    }
    editor.grab(wall(LEFT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.drop();
    editor.grab(wall(RIGHT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.undo();
    expect(shownPlan(editor.getState())).toBe(rectangle);
  });

  test("a drag that comes back to where it began adds no step", () => {
    const editor = open();
    editor.grab(wall(LEFT), { x: 0, y: 0 });
    editor.dragTo({ x: 900, y: 0 });
    editor.dragTo({ x: 2, y: 0 });
    editor.drop();
    expect(editor.session.history.done).toEqual([]);
  });
});

describe("snapping", () => {
  const slanted = () => {
    const editor = open();
    editor.grab(corner("c1"), { x: 0, y: 0 });
    editor.dragTo({ x: 2_000, y: 1_500 });
    editor.drop();
    return editor;
  };

  test("a corner is attracted to being level with another, and shows it", () => {
    const editor = slanted();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 });
    expect(shown(editor, "c1")).toEqual([3_000, 0]);
    expect(mode(editor).guides).toHaveLength(1);
    editor.dragTo({ x: 3_000, y: 90 });
    expect(shown(editor, "c1")).toEqual([3_000, 90]);
    expect(mode(editor).guides).toEqual([]);
  });

  test("a wall is attracted to a corner that isn't its own, which closes the step of an L-shape", () => {
    const editor = open(startingPlan("l-shape"));
    editor.grab(wall("w3"), { x: 7_000, y: 4_000 });
    editor.dragTo({ x: 7_000, y: 8_950 });
    expect(mode(editor).guides).toMatchObject([{ through: { id: "c5" } }]);
    expect(shownPlan(editor.getState()).walls.has("w4")).toBe(false);
  });

  test("an attached corner is attracted along its wall", () => {
    const plan = withWall(partitioned(4_000), "q", [6_000, 0, TOP], [6_000, 3_000], { thickness: 70 });
    const editor = open(plan);
    editor.grab(corner("p-b"), { x: 4_000, y: 8_000 });
    editor.dragTo({ x: 5_950, y: 7_000 });
    expect(shown(editor, "p-b")).toEqual([6_000, 8_000]);
    expect(mode(editor).guides).toHaveLength(1);
  });

  test("Alt and the Snap button turn it off, and it leaves nothing in the plan", () => {
    const editor = slanted();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 }, { freely: true });
    expect(shown(editor, "c1")).toEqual([3_000, 70]);
    editor.cancel();
    editor.toggleSnap();
    editor.grab(corner("c1"), { x: 2_000, y: 1_500 });
    editor.dragTo({ x: 3_000, y: 70 });
    expect(shown(editor, "c1")).toEqual([3_000, 70]);
    editor.toggleSnap();
    editor.dragTo({ x: 3_000, y: 60 });
    editor.drop();
    expect(editor.getState().plan.corners.get("c1")).toEqual({ id: "c1", x: 3_000, y: 0 });
  });
});

const key = (name: string, held: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }> = {}) => ({
  key: name,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  ...held,
});

describe("keys", () => {
  test.each([
    ["⌘Z", key("z", { metaKey: true }), "undo"],
    ["Ctrl+Z", key("z", { ctrlKey: true }), "undo"],
    ["Shift+⌘Z", key("Z", { metaKey: true, shiftKey: true }), "redo"],
    ["Ctrl+Y", key("y", { ctrlKey: true }), "redo"],
  ] as const)("%s", (_name, pressed, action) => {
    const editor = open();
    const spy = vi.spyOn(editor, action);
    expect(press(editor, pressed)).toBe(true);
    expect(spy).toHaveBeenCalledOnce();
    expect(press(editor, { ...pressed, metaKey: false, ctrlKey: false })).toBe(false);
  });

  test("Escape clears the selection when nothing else is going on", () => {
    const editor = open();
    editor.select([LEFT]);
    press(editor, key("Escape"));
    expect(editor.getState().selection).toEqual([]);
  });
});

describe("dragging a free end", () => {
  const hanging = withWall(rectangle, "q", [4_000, 0, TOP], [4_000, 5_000], { kind: "partition", thickness: 70 });

  test("onto a wall attaches it, as one step to undo", () => {
    const editor = open(hanging);
    editor.grab(corner("q-b"), { x: 4_000, y: 5_000 });
    editor.dragTo({ x: 4_030, y: 6_500 });
    expect(shown(editor, "q-b")).toEqual([4_000, 6_500]);
    editor.dragTo({ x: 4_030, y: 8_090 });
    expect(shown(editor, "q-b")).toEqual([4_000, 8_000]);
    expect(computed(shownPlan(editor.getState())).rooms).toHaveLength(2);
    editor.drop();
    expect(editor.getState().plan.corners.get("q-b")?.attachedTo).toBe("w3");
    editor.undo();
    expect(editor.getState().plan).toBe(hanging);
  });

  test("onto a corner joins it, and coming back lets it go", () => {
    const editor = open(hanging);
    editor.select(["q"]);
    editor.grab(corner("q-b"), { x: 4_000, y: 5_000 });
    editor.dragTo({ x: 9_950, y: 7_960 });
    expect(mode(editor)).toMatchObject({ corner: "c3" });
    expect(shownPlan(editor.getState()).corners.has("q-b")).toBe(false);
    editor.dragTo({ x: 6_000, y: 5_000 });
    expect(mode(editor)).toMatchObject({ corner: "q-b" });
    expect(shown(editor, "q-b")).toEqual([6_000, 5_000]);
    editor.dragTo({ x: 9_950, y: 7_960 });
    editor.drop();
    expect(editor.getState().plan.walls.get("q")).toMatchObject({ start: "q-a", end: "c3" });
    expect(editor.getState().selection).toEqual(["q"]);
  });

  test("a join that isn't possible says why and stops before it", () => {
    const editor = open(withWall(partitioned(), "s", [0, 5_000, LEFT], [2_000, 5_000], { kind: "partition", thickness: 70 }));
    editor.grab(corner("s-b"), { x: 2_000, y: 5_000 });
    editor.dragTo({ x: 10_050, y: 5_000 });
    // It touches the partition before it crosses it.
    expect(mode(editor).reason).toBe("Walls overlap");
    const [x = 0] = shown(editor, "s-b");
    expect(x).toBeGreaterThan(3_900);
    expect(x).toBeLessThan(4_000);
  });
});

describe("why a drag stops", () => {
  test("is what is in the way there, not what would be wrong under a pointer far beyond", () => {
    const editor = open(partitioned(4_000));
    editor.grab(wall("p"), { x: 4_000, y: 3_000 });
    // Under the pointer, the partition would be past the end of the walls it is attached to.
    editor.dragTo({ x: 30_000, y: 3_000 });
    expect(mode(editor).reason).toBe("No space left");
    expect(shown(editor, "p-a")[0]).toBeLessThan(10_000);
    // Up to its thickness and a centimetre from the wall.
    expect(shown(editor, "p-a")[0]).toBeGreaterThan(9_940);
  });

  test("doesn't change while the pointer goes further", () => {
    const editor = open(withOpening(rectangle, "o", TOP, 7_000));
    editor.grab(wall(RIGHT), { x: 10_000, y: 3_000 });
    const reasons = [1_100, 900, 300, 50, -100, -3_000, -50_000].map((x) => {
      editor.dragTo({ x, y: 3_000 });
      return mode(editor).reason;
    });
    expect(new Set(reasons)).toEqual(new Set(["No space for the window"]));
  });
});

describe("dragging walls with openings", () => {
  const plan = withOpening(rectangle, "o", TOP, 7_000);
  const at = (editor: Editor, id = "o") => shownPlan(editor.getState()).openings.get(id)?.at;

  test("a window is pushed, and comes back in the same gesture", () => {
    const editor = open(plan);
    editor.grab(wall(RIGHT), { x: 10_000, y: 3_000 });
    editor.dragTo({ x: 7_000, y: 3_000 });
    expect(at(editor)).toBe(6_400);
    editor.dragTo({ x: 3_000, y: 3_000 });
    expect(at(editor)).toBe(2_400);
    editor.dragTo({ x: 9_000, y: 3_000 });
    expect(at(editor)).toBe(7_000);
    editor.dragTo({ x: 10_000, y: 3_000 });
    editor.drop();
    expect(editor.getState().plan).toBe(plan);
    expect(editor.session.history.done).toEqual([]);
  });

  test.each([
    ["window", "No space for the window", 1_200],
    ["door", "No space for the door", 900],
    ["plain", "No space for the opening", 900],
  ] as const)("a %s without space stops the wall and is named, and the drag goes on from there", (kind, reason, width) => {
    const editor = open(withOpening(rectangle, "o", TOP, 7_000, kind));
    editor.grab(wall(RIGHT), { x: 10_000, y: 3_000 });
    editor.dragTo({ x: -4_000, y: 3_000 });
    expect(mode(editor).reason).toBe(reason);
    expect(mode(editor).lock).toBeUndefined();
    expect(shown(editor, "c2")).toEqual([width, 0]);
    expect(at(editor)).toBe(width / 2);
    editor.dragTo({ x: 8_000, y: 3_000 });
    expect(mode(editor).reason).toBeUndefined();
    expect(at(editor)).toBe(7_000);
  });

  test("a corner that turns the wall leaves the window at its distance to the other end, until it has to give way", () => {
    const editor = open(plan);
    editor.grab(corner("c2"), { x: 10_000, y: 0 });
    editor.dragTo({ x: 10_000, y: -2_000 });
    expect(at(editor)).toBe(7_000);
    editor.dragTo({ x: 5_000, y: -2_000 });
    expect(at(editor)).toBeLessThan(5_000);
    editor.dragTo({ x: 10_000, y: 0 });
    expect(at(editor)).toBe(7_000);
  });

  test("a partition goes past a window, which is then in the other room", () => {
    const divided = withOpening(partitioned(4_000), "o", TOP, 7_000);
    const editor = open(divided);
    editor.grab(wall("p"), { x: 4_000, y: 3_000 });
    editor.dragTo({ x: 6_800, y: 3_000 });
    expect(at(editor)).toBe(7_435);
    editor.dragTo({ x: 7_200, y: 3_000 });
    expect(at(editor)).toBe(6_565);
    editor.dragTo({ x: 9_000, y: 3_000 });
    expect(at(editor)).toBe(7_000);
    expect(mode(editor).reason).toBeUndefined();
    editor.drop();
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(divided);
  });

  test("a new partition that ends on a window pushes it, or says that it can't", () => {
    const editor = open(plan);
    editor.toggleDrawing("partition");
    const click = (x: number, y: number) => {
      editor.aimWall({ x, y }, { freely: true });
      editor.placeEnd();
    };
    click(7_200, 8_000);
    editor.aimWall({ x: 7_200, y: 0 }, { freely: true });
    expect(at(editor)).toBe(6_565);
    editor.placeEnd();
    expect(editor.getState().plan.openings.get("o")?.at).toBe(6_565);
    editor.undo();
    expect(editor.getState().plan).toBe(plan);

    const wide = open(withOpening(rectangle, "o", TOP, 5_000, "window", 9_000));
    wide.toggleDrawing("partition");
    wide.aimWall({ x: 5_200, y: 8_000 }, { freely: true });
    wide.placeEnd();
    wide.aimWall({ x: 5_200, y: 0 }, { freely: true });
    expect(wide.getState().mode).toMatchObject({ kind: "drawing", reason: "No space for the window" });
  });

  test("a typed size and a thickness push it too, or name it", () => {
    const sized = open(plan);
    sized.openSize({ wall: BOTTOM, side: "right", from: "c3", to: "c4" }, { x: 5_000, y: 7_900 });
    sized.typeSize({ text: "700", moves: "from" });
    expect(at(sized)).toBe(6_400);
    sized.typeSize({ text: "100" });
    expect(sized.getState().mode).toMatchObject({ kind: "sizing", reason: "No space for the window" });

    const thick = open(withOpening(partitioned(6_000), "o", TOP, 7_000));
    thick.select(["p"]);
    thick.typeThickness("100");
    expect(at(thick)).toBe(7_100);
    const tight = open(withOpening(partitioned(8_700), "o", TOP, 9_400));
    tight.select(["p"]);
    tight.typeThickness("30");
    expect(tight.getState().mode).toMatchObject({ kind: "thickness", reason: "No space for the window" });
  });
});

describe("dragging walls with furniture", () => {
  /** Its back touches the right wall. */
  const against = { angle: 90 };
  const plan = withPiece(rectangle, "f1", 9_700, 4_000, against);
  const piece = (editor: Editor, id = "f1") => pieceOf(shownPlan(editor.getState()), id);
  const middle = (editor: Editor, id = "f1") => [piece(editor, id).x, piece(editor, id).y];
  const right = (editor: Editor) => {
    editor.grab(wall(RIGHT), { x: 10_000, y: 1_000 });
    return (x: number) => editor.dragTo({ x, y: 1_000 }, { freely: true });
  };

  test("a piece moves aside by what is needed, and comes back in the same gesture", () => {
    const editor = open(plan);
    const to = right(editor);
    for (const x of [8_000, 3_000, 6_000]) {
      to(x);
      expect(middle(editor)).toEqual([x - 300, 4_000]);
      expect(piece(editor)).toMatchObject({ angle: 90, width: 1_500, depth: 600 });
    }
    to(10_000);
    expect(piece(editor)).toEqual(pieceOf(plan, "f1"));
    editor.drop();
    expect(editor.getState().plan).toBe(plan);
    expect(editor.session.history.done).toEqual([]);
  });

  test("one that was moved aside is where it was shown after the drop, and one undo brings it back", () => {
    const editor = open(plan);
    right(editor)(8_000);
    editor.drop();
    expect(middle(editor)).toEqual([7_700, 4_000]);
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(plan);
  });

  test("a wall that leaves doesn't take it along", () => {
    const editor = open(plan);
    right(editor)(12_000);
    expect(piece(editor)).toBe(pieceOf(plan, "f1"));
  });

  test("a corner pushes it too, and a selected piece stays selected", () => {
    const editor = open(withPiece(rectangle, "f1", 9_250, 300));
    editor.selectPieceAt({ x: 9_250, y: 300 });
    editor.grab(corner("c2"), { x: 10_000, y: 0 });
    editor.dragTo({ x: 9_000, y: 1_000 }, { freely: true });
    expect(middle(editor)).not.toEqual([9_250, 300]);
    expect(piece(editor).angle).toBe(0);
    expect(editor.getState().piece).toBe("f1");
    editor.dragTo({ x: 10_000, y: 0 }, { freely: true });
    expect(middle(editor)).toEqual([9_250, 300]);
  });

  test("a partition goes past it, and it is then in the other room at its own place", () => {
    const divided = withPiece(partitioned(4_000), "f1", 6_000, 4_000, against);
    const editor = open(divided);
    editor.grab(wall("p"), { x: 4_000, y: 1_000 });
    const to = (x: number) => editor.dragTo({ x, y: 1_000 }, { freely: true });
    to(5_900);
    expect(middle(editor)).toEqual([6_235, 4_000]);
    to(6_100);
    expect(middle(editor)).toEqual([5_765, 4_000]);
    to(8_000);
    expect(piece(editor)).toBe(pieceOf(divided, "f1"));
    expect(mode(editor).reason).toBeUndefined();
    editor.drop();
    editor.undo();
    expect(editor.getState().plan).toBe(divided);
  });

  test("a window is pushed before it, and gives its reason first", () => {
    const both = withOpening(plan, "o", TOP, 9_000);
    const editor = open(both);
    const to = right(editor);
    to(5_000);
    expect(shownPlan(editor.getState()).openings.get("o")?.at).toBe(4_400);
    expect(middle(editor)).toEqual([4_700, 4_000]);
    // 120 cm for the window, 60 for the wardrobe.
    to(700);
    expect(mode(editor).reason).toBe("No space for the window");
    expect(shown(editor, "c2")).toEqual([1_200, 0]);
  });

  test.each([undefined, "Grandma's wardrobe"])("without space left, the wall stops there and the label names the piece, called %s", (name) => {
    const editor = open(withPiece(rectangle, "f1", 9_700, 4_000, { ...against, ...(name === undefined ? {} : { name }) }));
    const to = right(editor);
    for (const x of [500, 100, -3_000, -50_000]) {
      to(x);
      expect(mode(editor).reason, `at ${x}`).toBe(`No space for ${name ?? "the wardrobe"}`);
      expect(shown(editor, "c2")).toEqual([600, 0]);
      expect(middle(editor)).toEqual([300, 4_000]);
    }
    to(8_000);
    expect(mode(editor).reason).toBeUndefined();
    expect(middle(editor)).toEqual([7_700, 4_000]);
  });

  test("a new partition through it moves it to the nearer side, and says when it can't", () => {
    const draw = (editor: Editor, x: number) => {
      editor.toggleDrawing("partition");
      editor.aimWall({ x, y: 8_000 }, { freely: true });
      editor.placeEnd();
      editor.aimWall({ x, y: 0 }, { freely: true });
    };
    const start = withPiece(rectangle, "f1", 5_000, 4_000, against);
    const editor = open(start);
    draw(editor, 5_100);
    expect(middle(editor)).toEqual([4_765, 4_000]);
    editor.placeEnd();
    expect(middle(editor)).toEqual([4_765, 4_000]);
    editor.undo();
    expect(editor.getState().plan).toBe(start);

    const full = open(withPiece(rectangle, "f1", 5_000, 4_000, { width: 9_900, depth: 7_900 }));
    draw(full, 5_000);
    expect(full.getState().mode).toMatchObject({ kind: "drawing", reason: "No space for the wardrobe" });
  });

  test("a typed size and a thickness move it too, or name it", () => {
    const sized = open(plan);
    sized.openSize({ wall: BOTTOM, side: "right", from: "c3", to: "c4" }, { x: 5_000, y: 7_900 });
    sized.typeSize({ text: "700", moves: "from" });
    expect(middle(sized)).toEqual([6_700, 4_000]);
    sized.typeSize({ text: "50" });
    expect(sized.getState().mode).toMatchObject({ kind: "sizing", reason: "No space for the wardrobe" });
    expect(middle(sized)).toEqual([9_700, 4_000]);

    const beside = open(withPiece(partitioned(4_000), "f1", 4_335, 4_000, { angle: 270 }));
    beside.select(["p"]);
    beside.typeThickness("27");
    expect(middle(beside)).toEqual([4_435, 4_000]);
    const tight = open(withPiece(partitioned(4_000), "f1", 7_017.5, 4_000, { width: 5_900, depth: 7_900 }));
    tight.select(["p"]);
    tight.typeThickness("60");
    expect(tight.getState().mode).toMatchObject({ kind: "thickness", reason: "No space for the wardrobe" });
  });
});
