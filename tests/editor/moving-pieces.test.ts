import { describe, expect, test } from "vitest";
import { type Piece, type Plan, boxOf, call, overlap, roomAround, wallUnder } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, isGesture, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { partitioned, pieceOf, rectangle, withLevels, withPiece, withStep, withWall, OneFloor } from "../core/build";

/** At this scale, a piece turns to a wall 140 mm behind its back, and sides attract within 80 mm. */
function open(plan: Plan, selected = "f1") {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  const { x, y } = pieceOf(plan, selected);
  editor.selectPieceAt({ x, y });
  return editor;
}
const placeOf = ({ x, y, angle }: Piece) => ({ x, y, angle });
const shown = (editor: Editor, id = "f1") => placeOf(pieceOf(shownPlan(editor.getState()), id));
const moving = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "moving-piece") throw new Error("Nothing is held.");
  return mode;
};
/** Holds the piece by its middle, so that the pointer is where the middle should go. */
function hold(editor: Editor, id = "f1") {
  const { x, y } = pieceOf(editor.getState().plan, id);
  editor.grab({ kind: "piece", id }, { x, y });
}
const drag = (editor: Editor, x: number, y: number, options?: { freely: boolean }) => {
  editor.dragTo({ x, y }, options);
  return shown(editor);
};
/** Holds the round handle straight to the right of the middle, then turns the pointer around it. */
function turner(editor: Editor, id = "f1") {
  const { x, y } = pieceOf(editor.getState().plan, id);
  editor.grab({ kind: "turn", id }, { x: x + 1_000, y });
  return (degrees: number, options?: { freely: boolean }) => {
    const turn = (degrees * Math.PI) / 180;
    editor.dragTo({ x: x + Math.cos(turn) * 1_000, y: y + Math.sin(turn) * 1_000 }, options);
    return shown(editor, id);
  };
}
const steps = (editor: Editor) => editor.session.history.done.map(({ label }) => label);
const free = withPiece(rectangle, "f1", 5_000, 4_000);

describe("moving", () => {
  test("it follows the pointer from where it is held, and the drop is one step to undo", () => {
    const editor = open(free);
    editor.grab({ kind: "piece", id: "f1" }, { x: 5_300, y: 4_100 });
    expect(drag(editor, 6_304, 4_602)).toEqual({ x: 6_000, y: 4_500, angle: 0 });
    drag(editor, 6_800, 5_100);
    expect(editor.getState().plan).toBe(free);
    editor.drop();
    expect(placeOf(pieceOf(editor.getState().plan, "f1"))).toEqual({ x: 6_500, y: 5_000, angle: 0 });
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, piece: "f1" });
    expect(steps(editor)).toEqual(["Move piece"]);
    editor.undo();
    expect(editor.getState().plan).toBe(free);
  });

  test("near a wall it turns to it, and takes back its own angle when it leaves", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, { angle: 30 }));
    hold(editor);
    expect(drag(editor, 430, 4_000)).toEqual({ x: 300, y: 4_000, angle: 270 });
    expect(moving(editor).guides).toHaveLength(1);
    expect(drag(editor, 5_000, 430)).toEqual({ x: 5_000, y: 300, angle: 0 });
    expect(drag(editor, 5_000, 3_000).angle).toBe(30);
    expect(moving(editor).guides).toEqual([]);
  });

  test("it slides along a wall, and is on the other side once that is nearer to the pointer", () => {
    const editor = open(withPiece(partitioned(4_000), "f1", 2_000, 4_000));
    hold(editor);
    expect(drag(editor, 3_700, 4_000)).toEqual({ x: 3_665, y: 4_000, angle: 90 });
    expect(drag(editor, 3_980, 5_000)).toEqual({ x: 3_665, y: 5_000, angle: 90 });
    expect(drag(editor, 4_020, 5_000)).toEqual({ x: 4_335, y: 5_000, angle: 270 });
    expect(wallUnder(shownPlan(editor.getState()), pieceOf(shownPlan(editor.getState()), "f1"))).toBeUndefined();
    editor.drop();
    expect(steps(editor)).toEqual(["Move piece"]);
  });

  test("in a corner, it keeps the wall it has now, not the one of the start", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 300, { width: 600 }));
    hold(editor);
    expect(drag(editor, 300, 4_000).angle).toBe(270);
    expect(drag(editor, 430, 370)).toEqual({ x: 300, y: 300, angle: 270 });
    expect(drag(editor, 5_000, 370).angle).toBe(0);
    expect(drag(editor, 370, 430)).toEqual({ x: 300, y: 300, angle: 0 });
  });

  test("it lines up with another piece, and never with itself", () => {
    const editor = open(withPiece(free, "f2", 8_003, 6_003));
    hold(editor);
    expect(drag(editor, 8_040, 4_500).x).toBe(8_003);
    expect(moving(editor).guides).toHaveLength(1);
    // Its own old place doesn't hold it back.
    expect(drag(editor, 5_050, 4_050)).toEqual({ x: 5_050, y: 4_050, angle: 0 });
    expect(moving(editor).guides).toEqual([]);
  });

  test("Alt, or Snap off, stops turning and lining up, but no wall lets it in", () => {
    const editor = open(free);
    hold(editor);
    expect(drag(editor, 5_000, 430, { freely: true })).toEqual({ x: 5_000, y: 430, angle: 0 });
    expect(drag(editor, 340, 4_000, { freely: true })).toEqual({ x: 750, y: 4_000, angle: 0 });
    editor.toggleSnap();
    expect(drag(editor, 9_600, 4_000)).toEqual({ x: 9_250, y: 4_000, angle: 0 });
  });

  test("with no place near the pointer, it stays where it was and says why, then follows again", () => {
    // Between two walls that leave 50 cm.
    const narrow = withWall(withWall(free, "a", [1_000, 1_000], [9_000, 1_000], { thickness: 1_000 }), "b", [1_000, 2_500], [9_000, 2_500], { thickness: 1_000 });
    const editor = open(narrow);
    hold(editor);
    const before = drag(editor, 5_000, 5_000);
    expect(drag(editor, 5_000, 1_750, { freely: true })).toEqual(before);
    expect(moving(editor).reason).toBe("No space here for the wardrobe");
    expect(moving(editor).pointer).toEqual({ x: 5_000, y: 1_750 });
    expect(drag(editor, 6_000, 5_000)).toEqual({ x: 6_000, y: 5_000, angle: 0 });
    expect(moving(editor).reason).toBeUndefined();
    // Let go where there is no space, it keeps the last possible place.
    drag(editor, 5_000, 1_750, { freely: true });
    editor.drop();
    expect(placeOf(pieceOf(editor.getState().plan, "f1"))).toEqual({ x: 6_000, y: 5_000, angle: 0 });
  });

  test("the selected piece moves, also from under a higher one", () => {
    const editor = open(withPiece(free, "f2", 5_000, 4_000, { height: 2_500 }));
    expect(editor.getState().piece).toBe("f2");
    editor.selectPieceBelow({ x: 5_000, y: 4_000 });
    // A press leaves it selected.
    editor.selectPieceAt({ x: 5_000, y: 4_000 });
    expect(editor.getState().piece).toBe("f1");
    hold(editor);
    drag(editor, 7_000, 5_000);
    expect(shown(editor, "f2")).toEqual({ x: 5_000, y: 4_000, angle: 0 });
  });

  test("a drag that comes back changes nothing", () => {
    const editor = open(free);
    hold(editor);
    drag(editor, 7_000, 4_000);
    drag(editor, 5_000, 4_000);
    editor.drop();
    expect(steps(editor)).toEqual([]);
  });

  test("a press without a movement changes nothing", () => {
    const editor = open(withPiece(rectangle, "f1", 5_003.4, 4_000, { angle: 12 }));
    hold(editor);
    editor.drop();
    expect(steps(editor)).toEqual([]);
  });

  test.each([
    ["Escape", (editor: Editor) => press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false })],
    ["an interruption", (editor: Editor) => editor.cancel()],
  ])("%s puts it back without a step to undo", (_name, stop) => {
    const editor = open(free);
    for (const kind of ["piece", "turn"] as const) {
      editor.grab({ kind, id: "f1" }, { x: 5_500, y: 4_000 });
      editor.dragTo({ x: 7_000, y: 6_000 });
      expect(isGesture(editor.getState().mode)).toBe(true);
      stop(editor);
      expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, piece: "f1" });
      expect(shownPlan(editor.getState())).toBe(free);
      editor.drop();
    }
    expect(steps(editor)).toEqual([]);
  });

  test("a piece that is gone can't be held", () => {
    const editor = open(free);
    editor.grab({ kind: "piece", id: "f9" }, { x: 0, y: 0 });
    expect(editor.getState().mode.kind).toBe("idle");
  });
});

describe("turning with the round handle", () => {
  test("with Snap, every 15 degrees attracts within 5, and between them it takes whole degrees", () => {
    const turn = turner(open(free));
    expect(turn(41.2)).toEqual({ x: 5_000, y: 4_000, angle: 45 });
    expect(turn(38.4).angle).toBe(38);
    expect(turn(-28).angle).toBe(330);
    expect(turn(358).angle).toBe(0);
  });

  test("without Snap or with Alt, it takes whole degrees", () => {
    const editor = open(free);
    const turn = turner(editor);
    expect(turn(41.2, { freely: true }).angle).toBe(41);
    expect(turn(359.8, { freely: true }).angle).toBe(0);
    editor.toggleSnap();
    expect(turn(44).angle).toBe(44);
  });

  test("it turns from the angle it has", () => {
    const turn = turner(open(withPiece(rectangle, "f1", 5_000, 4_000, { angle: 300 })));
    expect(turn(91).angle).toBe(30);
  });

  test("the four directions of the nearest wall attract too", () => {
    // About 22.6 degrees, between two steps of 15.
    const slanted = withWall(free, "s", [2_000, 5_000], [6_800, 7_000]);
    const slope = (Math.atan2(2_000, 4_800) * 180) / Math.PI;
    const turn = turner(open(slanted));
    expect(turn(slope + 2).angle).toBeCloseTo(slope, 6);
    expect(turn(slope + 88).angle).toBeCloseTo(slope + 90, 6);
    expect(turner(open(free))(slope + 1).angle).toBe(24);
  });

  test("where a wall is in the way it stays, says why, and goes on after it", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 700));
    const turn = turner(editor);
    expect(turn(15).angle).toBe(15);
    expect(turn(60).angle).toBe(15);
    expect(moving(editor).reason).toBe("No space to turn here");
    expect(turn(180)).toEqual({ x: 5_000, y: 700, angle: 180 });
    expect(moving(editor).reason).toBeUndefined();
    editor.drop();
    expect(steps(editor)).toEqual(["Turn piece"]);
    expect(pieceOf(editor.getState().plan, "f1").angle).toBe(180);
  });
});

describe("a quarter turn", () => {
  test("four of them bring it back, each with one step to undo", () => {
    const editor = open(free);
    for (const angle of [90, 180, 270, 0]) {
      editor.turnPiece();
      expect(placeOf(pieceOf(editor.getState().plan, "f1"))).toEqual({ x: 5_000, y: 4_000, angle });
    }
    expect(steps(editor)).toEqual(Array(4).fill("Turn piece"));
    expect(editor.getState().piece).toBe("f1");
  });

  test("beside a wall, it moves aside just enough", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 300));
    editor.turnPiece();
    expect(placeOf(pieceOf(editor.getState().plan, "f1"))).toEqual({ x: 5_000, y: 750, angle: 90 });
  });

  test("a piece of a room stays in a room, even if there is space nearer outside", () => {
    // Its room is 80 cm wide, and it is 150 cm long.
    const corridor = withPiece(partitioned(835), "f1", 400, 4_000, { angle: 90 });
    const editor = open(corridor);
    editor.turnPiece();
    const { plan, refused } = editor.getState();
    const piece = pieceOf(plan, "f1");
    expect(piece.angle).toBe(180);
    expect(roomAround(plan, piece)).toBeDefined();
    expect(refused).toBeUndefined();
  });

  test("without any space, nothing changes and a label says so", () => {
    // Longer than the only room is wide.
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, { width: 9_900, depth: 600 }));
    editor.turnPiece();
    expect(editor.getState().refused).toEqual({ reason: "No space for the wardrobe" });
    expect(steps(editor)).toEqual([]);
  });
});

describe("a copy", () => {
  const copyIn = (editor: Editor) => {
    const { plan, piece } = editor.getState();
    return pieceOf(plan, piece ?? "");
  };

  test("is the same piece on its right, and is selected", () => {
    const given = { name: "Grandma's", height: 1_234, aboveFloor: 56, width: 1_100, depth: 450, angle: 90 };
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, given));
    editor.copyPiece();
    const { id, ...copy } = copyIn(editor);
    expect(id).not.toBe("f1");
    expect(copy).toEqual({ kind: "wardrobe", ...given, x: 5_000, y: 5_100 });
    expect(steps(editor)).toEqual(["Copy piece"]);
    editor.undo();
    expect(editor.getState().plan.pieces.size).toBe(1);
  });

  test("goes to the next side when a wall or a piece is there, then further away", () => {
    const places = (plan: Plan, times: number) => {
      const editor = open(plan);
      return Array.from({ length: times }, () => {
        editor.selectPieceAt({ x: 0, y: 0 });
        editor.copyPiece();
        const { x, y } = copyIn(editor);
        return [x, y];
      });
    };
    expect(places(withPiece(rectangle, "f1", 9_250, 300), 1)).toEqual([[7_750, 300]]);
    // Between two others, in front.
    const crowded = withPiece(withPiece(free, "f2", 6_500, 4_000), "f3", 3_500, 4_000);
    expect(places(crowded, 1)).toEqual([[5_000, 4_600]]);
    // Its four sides are taken.
    const surrounded = withPiece(withPiece(crowded, "f4", 5_000, 4_600), "f5", 5_000, 3_400);
    expect(places(surrounded, 1)).toEqual([[8_000, 4_000]]);
  });

  test("ignores pieces that are entirely above or below it, so that wall cabinets stay in a row", () => {
    const base = withPiece(withPiece(rectangle, "b1", 3_000, 300, { kind: "base-cabinet" }), "b2", 3_600, 300, { kind: "base-cabinet" });
    const above = open(withPiece(base, "f1", 3_000, 175, { kind: "wall-cabinet" }));
    above.copyPiece();
    expect(placeOf(copyIn(above))).toEqual({ x: 3_600, y: 175, angle: 0 });
    // The next one finds the row taken by cabinets at its own height, and goes on.
    above.copyPiece();
    expect(placeOf(copyIn(above))).toEqual({ x: 4_200, y: 175, angle: 0 });

    const hung = withPiece(withPiece(rectangle, "u1", 3_000, 175, { kind: "wall-cabinet" }), "u2", 3_600, 175, { kind: "wall-cabinet" });
    const below = open(withPiece(hung, "f1", 3_000, 300, { kind: "base-cabinet" }));
    below.selectPieceBelow({ x: 3_000, y: 300 });
    expect(below.getState().piece).toBe("f1");
    below.copyPiece();
    expect(placeOf(copyIn(below))).toEqual({ x: 3_600, y: 300, angle: 0 });
  });

  test("one right on top of the other isn't at the same height, but a millimetre more is", () => {
    const copied = (aboveFloor: number) => {
      const editor = open(withPiece(withPiece(rectangle, "f1", 3_000, 4_000, { height: 1_000 }), "f2", 4_500, 4_000, { aboveFloor }));
      editor.copyPiece();
      return copyIn(editor).x;
    };
    expect(copied(1_000)).toBe(4_500);
    expect(copied(999)).toBe(1_500);
  });

  test("compares real heights where the floor isn't level", () => {
    // A shelf that hangs 100 cm above the floor, and a piece of 120 cm on its left, in the part of the room on the left.
    const shelf = { kind: "wall-cabinet", width: 1_500, height: 300, aboveFloor: 1_000 } as const;
    const plan = withPiece(withPiece(withStep(rectangle, "t1", [[3_750, 0], [3_750, 8_000]], "w1", "w3"), "f1", 3_000, 4_000, { height: 1_200 }), "f2", 4_500, 4_000, shelf);
    const copied = (right: number) => {
      const editor = open(withLevels(plan, [8_000, 1_000, right]));
      editor.copyPiece();
      return copyIn(editor).x;
    };
    // On the right, both would stand on the same level, wherever it is.
    expect(copied(0)).toBe(1_500);
    expect(copied(500)).toBe(1_500);
    // A shelf on the left of the edge as well stands on the higher level. The copy doesn't touch that one, and fits under it.
    const over = (left: number) => {
      const edge = withPiece(withPiece(withStep(rectangle, "t1", [[5_500, 0], [5_500, 8_000]], "w1", "w3"), "f1", 2_500, 4_000, { height: 1_200 }), "f2", 4_500, 4_000, { ...shelf, width: 2_500 });
      const editor = open(withLevels(edge, [8_000, 1_000, left]));
      editor.copyPiece();
      return copyIn(editor).x;
    };
    expect(over(0)).toBe(1_000);
    expect(over(200)).toBe(4_000);
  });

  test("covers no piece and no wall, and stays in a room, for twelve in a row", () => {
    const editor = open(withPiece(rectangle, "f1", 750, 300));
    for (let i = 0; i < 12; i++) editor.copyPiece();
    const { plan } = editor.getState();
    const pieces = [...plan.pieces.values()];
    expect(pieces).toHaveLength(13);
    for (const [i, piece] of pieces.entries()) {
      expect(wallUnder(plan, piece)).toBeUndefined();
      expect(roomAround(plan, piece)).toBeDefined();
      expect(pieces.slice(i + 1).some((other) => overlap(boxOf(piece), boxOf(other)))).toBe(false);
    }
  });

  test("goes to the nearest possible place when nothing beside it is free", () => {
    // Fills most of the room, so its copy can only be over it.
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000, { width: 9_000, depth: 7_000 }));
    editor.copyPiece();
    const copy = copyIn(editor);
    expect(copy.id).not.toBe("f1");
    expect(placeOf(copy)).toEqual({ x: 5_500, y: 4_000, angle: 0 });
  });
});

test("without a selected piece, turning and copying do nothing", () => {
  const editor = open(free);
  editor.select([]);
  editor.turnPiece();
  editor.copyPiece();
  expect(editor.getState().plan).toBe(free);
});

test("an undo by the keyboard during a drag ends it", () => {
  const editor = open(free);
  editor.session.run({ commands: [call("move-piece", { piece: "f1", place: { x: 6_000, y: 4_000 } })], origin: { kind: "user" } });
  hold(editor);
  drag(editor, 7_000, 5_000);
  editor.undo();
  expect(editor.getState().mode.kind).toBe("idle");
  expect(placeOf(pieceOf(editor.getState().plan, "f1"))).toEqual({ x: 5_000, y: 4_000, angle: 0 });
});
