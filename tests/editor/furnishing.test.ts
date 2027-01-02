import { describe, expect, test } from "vitest";
import { type Piece, type PieceKind, type PieceSize, type Plan, Session, call, wallUnder } from "../../src/core";
import { isAgainstWall } from "../../src/core/plan/pieces";
import { landPiece } from "../../src/editor/piece-snapping";
import { fromLowest, piecesAt } from "../../src/editor/pieces";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { TOP, partitioned, pieceOf, rectangle, withLevels, withOpening, withPiece, withStep, withWall, OneFloor } from "../core/build";

/** At this scale, a piece turns to a wall 140 mm behind its back, and sides attract within 80 mm. */
function open(plan: Plan = rectangle, kind: PieceKind = "wardrobe", size?: PieceSize) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  editor.toggleFurnishing(kind, size);
  return editor;
}

const tool = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "furnishing") throw new Error("Not furnishing.");
  return mode;
};
/** The piece that a click would add. */
const shown = (editor: Editor): Piece | undefined => {
  const { place } = tool(editor);
  return place && shownPlan(editor.getState()).pieces.get(place.piece);
};
const aimed = (editor: Editor, x: number, y: number, options?: { freely: boolean }) => {
  editor.aimPiece({ x, y }, options);
  const piece = shown(editor);
  if (!piece) throw new Error("Nothing is shown.");
  return { x: piece.x, y: piece.y, angle: piece.angle };
};
const key = (name: string) => ({ key: name, metaKey: false, ctrlKey: false, shiftKey: false });
const assistant = { kind: "agent", name: "Claude" } as const;

describe("showing a piece before the click", () => {
  test("it is under the pointer, with its sides on whole centimetres, and nothing changes yet", () => {
    const editor = open();
    expect(tool(editor).pointer).toBeUndefined();
    expect(aimed(editor, 5_003, 4_004)).toEqual({ x: 5_000, y: 4_000, angle: 0 });
    expect(shown(editor)).toMatchObject({ kind: "wardrobe", width: 1_500, depth: 600, height: 2_000, aboveFloor: 0 });
    expect(editor.getState().plan).toBe(rectangle);
    expect(editor.session.history.done).toEqual([]);
  });

  test("it has the size that was picked", () => {
    const editor = open(rectangle, "double-bed", [1_800, 2_000]);
    aimed(editor, 5_000, 4_000);
    expect(shown(editor)).toMatchObject({ width: 1_800, depth: 2_000 });
  });

  test("it can be placed outside, and in a plan without walls", () => {
    expect(aimed(open(), 14_000, 4_000)).toEqual({ x: 14_000, y: 4_000, angle: 0 });
    const blank = new OneFloor().run({ commands: [call("start-plan", { shape: "blank" })], origin: { kind: "user" } });
    if (blank.status !== "accepted") throw new Error("Refused.");
    expect(aimed(open(blank.plan), 1_000, 1_000)).toEqual({ x: 1_000, y: 1_000, angle: 0 });
  });
});

describe("turning to a wall", () => {
  test.each([
    ["the top wall", 3_000, 430, { x: 3_000, y: 300, angle: 0 }],
    ["the bottom wall", 3_000, 7_570, { x: 3_000, y: 7_700, angle: 180 }],
    ["the left wall", 430, 4_000, { x: 300, y: 4_000, angle: 270 }],
    ["the right wall", 9_570, 4_000, { x: 9_700, y: 4_000, angle: 90 }],
    ["the other side of the top wall", 3_000, -730, { x: 3_000, y: -600, angle: 180 }],
  ])("near %s, its back touches it", (_name, x, y, expected) => {
    const editor = open();
    expect(aimed(editor, x, y)).toEqual(expected);
    expect(tool(editor).guides).toHaveLength(1);
    const { plan } = editor.getState();
    const piece = shown(editor);
    expect(piece && isAgainstWall(plan, piece)).toBe(true);
  });

  test("not from further away, and it turns back when it leaves the wall", () => {
    const editor = open();
    expect(aimed(editor, 4_000, 450).angle).toBe(0);
    expect(tool(editor).guides).toEqual([]);
    expect(aimed(editor, 300, 4_000).angle).toBe(270);
    expect(aimed(editor, 5_000, 4_000)).toEqual({ x: 5_000, y: 4_000, angle: 0 });
  });

  test("over a wall, it goes to the side where the pointer is", () => {
    const editor = open(partitioned(4_000));
    expect(aimed(editor, 3_980, 4_000)).toEqual({ x: 3_665, y: 4_000, angle: 90 });
    expect(aimed(editor, 4_020, 4_000)).toEqual({ x: 4_335, y: 4_000, angle: 270 });
  });

  test("in a corner, it keeps its wall until it is pushed into the other one", () => {
    const editor = open();
    expect(aimed(editor, 2_000, 350).angle).toBe(0);
    // The side of the piece is 5 cm from the wall, which attracts it.
    expect(aimed(editor, 800, 350)).toEqual({ x: 750, y: 300, angle: 0 });
    expect(aimed(editor, 340, 350)).toEqual({ x: 300, y: 750, angle: 270 });
    // And the same the other way round.
    expect(aimed(editor, 340, 360)).toEqual({ x: 300, y: 750, angle: 270 });
    expect(aimed(editor, 340, 200)).toEqual({ x: 750, y: 300, angle: 0 });
  });

  test("between two walls that are both near, it keeps the one it has", () => {
    const editor = open(rectangle, "base-cabinet");
    expect(aimed(editor, 2_000, 430).angle).toBe(0);
    // Nearer to the left wall, but not pushed into it.
    expect(aimed(editor, 370, 430)).toEqual({ x: 300, y: 300, angle: 0 });
    expect(aimed(editor, 170, 430)).toEqual({ x: 300, y: 430, angle: 270 });
    expect(aimed(editor, 430, 370)).toEqual({ x: 300, y: 300, angle: 270 });
  });

  test("in the other corners too, its side touches the wall", () => {
    const editor = open();
    expect(aimed(editor, 9_200, 350)).toEqual({ x: 9_250, y: 300, angle: 0 });
    expect(aimed(editor, 9_200, 7_650)).toEqual({ x: 9_250, y: 7_700, angle: 180 });
    expect(aimed(editor, 800, 7_650)).toEqual({ x: 750, y: 7_700, angle: 180 });
  });

  test("moved along its wall by a partition, it is still on the guide of the wall only", () => {
    // The side of its neighbour would attract it to where the partition is.
    const editor = open(withPiece(partitioned(4_000), "f1", 3_100, 1_300));
    expect(aimed(editor, 4_600, 350)).toEqual({ x: 4_785, y: 300, angle: 0 });
    expect(tool(editor).guides).toEqual([{ through: { x: 0, y: 0 }, direction: { x: -1, y: -0 } }]);
  });

  test("a slanted wall gets its back too", () => {
    const plan = withWall(rectangle, "s", [2_000, 6_000], [8_000, 3_000], { kind: "partition", thickness: 70 });
    const editor = open(plan);
    const above = aimed(editor, 5_000, 4_150);
    expect(above.angle).toBeCloseTo(153.435, 3);
    const below = aimed(editor, 5_000, 4_850);
    expect(below.angle).toBeCloseTo(333.435, 3);
    for (const [x, y] of [[5_000, 4_150], [5_000, 4_850], [3_100, 5_900]] as const) {
      aimed(editor, x, y);
      const piece = shown(editor);
      expect(piece && isAgainstWall(plan, piece)).toBe(true);
      expect(piece && wallUnder(plan, piece)).toBeUndefined();
    }
  });
});

describe("lining up", () => {
  test("a cabinet touches its neighbour along the wall, without a gap", () => {
    // Its right side is at 2 753.7.
    const editor = open(withPiece(rectangle, "f1", 2_003.7, 300), "base-cabinet");
    expect(aimed(editor, 3_120, 350)).toEqual({ x: 3_053.7, y: 300, angle: 0 });
    expect(tool(editor).guides).toHaveLength(2);
    expect(aimed(editor, 3_140, 350)).toEqual({ x: 3_140, y: 300, angle: 0 });
    expect(tool(editor).guides).toHaveLength(1);
  });

  test("away from walls, sides line up in both directions", () => {
    const editor = open(withPiece(rectangle, "f1", 4_003, 4_002, { kind: "base-cabinet", width: 600 }), "base-cabinet");
    expect(aimed(editor, 4_640, 4_050)).toEqual({ x: 4_603, y: 4_002, angle: 0 });
  });

  test("a piece at another angle or far away doesn't attract", () => {
    const turned = open(withPiece(rectangle, "f1", 4_003, 4_002, { kind: "base-cabinet", angle: 30 }), "base-cabinet");
    expect(aimed(turned, 4_640, 4_050)).toEqual({ x: 4_640, y: 4_050, angle: 0 });
    const far = open(withPiece(rectangle, "f1", 4_003, 1_002, { kind: "base-cabinet" }), "base-cabinet");
    expect(aimed(far, 4_640, 4_050)).toEqual({ x: 4_640, y: 4_050, angle: 0 });
  });

  test("a piece doesn't line up with itself", () => {
    const plan = withPiece(rectangle, "f1", 5_003, 4_003);
    const landing = landPiece(plan, pieceOf(plan, "f1"), { x: 5_040, y: 4_040 }, 0, { within: 80, turning: 140 });
    expect(landing).toEqual({ place: { x: 5_040, y: 4_040, angle: 0 }, guides: [] });
  });

  test("Alt or Snap off stops all of it, but not the walls", () => {
    const editor = open(withPiece(rectangle, "f1", 2_003.7, 300), "base-cabinet");
    expect(aimed(editor, 3_120, 354, { freely: true })).toEqual({ x: 3_120, y: 350, angle: 0 });
    editor.toggleSnap();
    expect(aimed(editor, 340, 4_000)).toEqual({ x: 340, y: 4_000, angle: 0 });
    expect(tool(editor).guides).toEqual([]);
    // It would be 10 cm inside the wall.
    expect(aimed(editor, 200, 4_000)).toEqual({ x: 300, y: 4_000, angle: 0 });
  });
});

describe("where there is no space", () => {
  /** A gap of 50 cm between two walls that are a metre thick. */
  const gap = withWall(withWall(rectangle, "a", [1_000, 2_000], [9_000, 2_000], { thickness: 1_000 }), "b", [1_000, 3_500], [9_000, 3_500], { thickness: 1_000 });

  test("it says so, shows nothing, and a click adds nothing but keeps the tool", () => {
    const editor = open(gap);
    editor.aimPiece({ x: 5_000, y: 2_750 });
    expect(tool(editor)).toMatchObject({ reason: "No space here for the wardrobe", guides: [] });
    expect(shown(editor)).toBeUndefined();
    expect(shownPlan(editor.getState())).toBe(gap);
    editor.placePiece();
    expect(editor.session.history.done).toEqual([]);
    expect(aimed(editor, 5_000, 6_000)).toMatchObject({ x: 5_000, y: 6_000 });
    expect(tool(editor).reason).toBeUndefined();
  });

  test("a smaller piece fits there", () => {
    expect(aimed(open(gap, "coffee-table", [900, 500]), 5_000, 2_750)).toMatchObject({ x: 5_000, y: 2_750 });
  });
});

describe("the click", () => {
  test("it places the piece as shown, selects it and ends the tool, as one step to undo", () => {
    const editor = open();
    const place = aimed(editor, 3_000, 350);
    editor.placePiece();
    const { mode, plan, piece = "" } = editor.getState();
    expect(mode.kind).toBe("idle");
    expect(pieceOf(plan, piece)).toMatchObject({ kind: "wardrobe", ...place });
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan.pieces.size).toBe(0);
    expect(editor.getState().piece).toBeUndefined();
  });

  test("before the pointer has moved, it does nothing", () => {
    const editor = open();
    editor.placePiece();
    expect(tool(editor).place).toBeUndefined();
    expect(editor.getState().plan).toBe(rectangle);
  });
});

describe("the tool", () => {
  test("Escape leaves it, then closes the panel, then drops the selection", () => {
    const editor = open(withPiece(rectangle, "f1", 5_000, 4_000));
    editor.cancel();
    editor.toggleFurnish();
    editor.toggleFurnishing("sofa");
    aimed(editor, 5_000, 2_000);
    press(editor, key("Escape"));
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "furnish" });
    editor.selectPieceAt({ x: 5_000, y: 4_000 });
    press(editor, key("Escape"));
    expect(editor.getState()).toMatchObject({ panel: undefined, piece: "f1" });
    press(editor, key("Escape"));
    expect(editor.getState().piece).toBeUndefined();
    expect(editor.session.history.done).toEqual([]);
  });

  test("picking the same size again puts it back, and another size takes that one", () => {
    const editor = open(rectangle, "sofa");
    expect(tool(editor)).toMatchObject({ pieceKind: "sofa", size: [2_000, 900] });
    editor.toggleFurnishing("sofa", [1_600, 900]);
    expect(tool(editor).size).toEqual([1_600, 900]);
    editor.toggleFurnishing("sofa", [1_600, 900]);
    expect(editor.getState().mode.kind).toBe("idle");
  });

  test("it stays after undoing", () => {
    const editor = open();
    aimed(editor, 5_000, 4_000);
    editor.placePiece();
    editor.toggleFurnishing("sofa");
    editor.undo();
    expect(tool(editor)).toMatchObject({ pieceKind: "sofa" });
  });

  test("Furnish keeps the type of room that was open, and all rooms goes back", () => {
    const editor = open();
    editor.toggleFurnish();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "furnish", roomType: undefined });
    editor.openRoomType("Bedroom");
    editor.toggleFurnish();
    expect(editor.getState().panel).toBeUndefined();
    editor.toggleFurnish();
    expect(editor.getState().roomType).toBe("Bedroom");
    editor.toggleFurnishing("sofa");
    editor.openRoomType(undefined);
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, roomType: undefined });
  });
});

describe("the selected piece", () => {
  const stacked = withPiece(
    withPiece(withPiece(rectangle, "low", 3_000, 300, { kind: "base-cabinet" }), "high", 3_000, 175, { kind: "wall-cabinet" }),
    "alone",
    7_000,
    4_000,
  );
  const at = { x: 3_000, y: 200 };

  test("the highest one comes first", () => {
    expect(piecesAt(stacked, at).map(({ id }) => id)).toEqual(["high", "low"]);
    expect(piecesAt(stacked, { x: 3_000, y: 500 }).map(({ id }) => id)).toEqual(["low"]);
    expect(piecesAt(stacked, { x: 5_000, y: 5_000 })).toEqual([]);
  });

  test("the highest one on a platform comes first, by real heights", () => {
    // The chair touches the platform on its right, so it stands on it. The table doesn't.
    const plan = withPiece(withPiece(withStep(rectangle, "t1", [[5_000, 0], [5_000, 8_000]], TOP, "w3"), "table", 4_300, 4_000, { width: 1_000, height: 800 }), "chair", 4_900, 4_000, { width: 600, height: 600 });
    const between = { x: 4_700, y: 4_000 };
    expect(piecesAt(plan, between).map(({ id }) => id)).toEqual(["table", "chair"]);
    const raised = withLevels(plan, [8_000, 1_000, 300]);
    expect(piecesAt(raised, between).map(({ id }) => id)).toEqual(["chair", "table"]);
    expect(fromLowest(raised).map(({ id }) => id)).toEqual(["table", "chair"]);
  });

  test("pressing keeps the selected one if it is there, and the next click goes one below", () => {
    const editor = new Editor(new OneFloor(stacked));
    const selected = () => editor.getState().piece;
    editor.selectPieceAt(at);
    expect(selected()).toBe("high");
    editor.selectPieceBelow(at);
    expect(selected()).toBe("low");
    editor.selectPieceAt(at);
    expect(selected()).toBe("low");
    editor.selectPieceBelow(at);
    expect(selected()).toBe("high");
    editor.selectPieceAt({ x: 7_000, y: 4_000 });
    expect(selected()).toBe("alone");
    editor.selectPieceBelow({ x: 7_000, y: 4_000 });
    expect(selected()).toBe("alone");
  });

  test("walls, an opening or a piece are selected, never two of them", () => {
    const editor = new Editor(new OneFloor(withOpening(stacked, "o1", TOP, 7_000)));
    const all = () => {
      const { selection, opening, piece } = editor.getState();
      return { selection, opening, piece };
    };
    const none = { selection: [], opening: undefined, piece: undefined };
    editor.select([TOP]);
    editor.selectPieceAt(at);
    expect(all()).toEqual({ ...none, piece: "high" });
    editor.selectOpening("o1");
    expect(all()).toEqual({ ...none, opening: "o1" });
    editor.selectPieceAt(at);
    expect(all()).toEqual({ ...none, piece: "high" });
    editor.select([TOP]);
    expect(all()).toEqual({ ...none, selection: [TOP] });
    editor.selectPieceAt(at);
    editor.toggleFurnishing("sofa");
    expect(all()).toEqual(none);
  });

  test.each(["Delete", "Backspace"])("%s deletes it, and one undo brings it back", (name) => {
    const editor = new Editor(new OneFloor(stacked));
    expect(press(editor, key(name))).toBe(false);
    editor.selectPieceAt(at);
    expect(press(editor, key(name))).toBe(true);
    expect([...editor.getState().plan.pieces.keys()]).toEqual(["low", "alone"]);
    expect(editor.getState().piece).toBeUndefined();
    editor.undo();
    expect(editor.getState().plan).toEqual(stacked);
  });
});

describe("while an assistant changes the plan", () => {
  const change = (editor: Editor, commands: Parameters<Session["run"]>[0]["commands"], gone: readonly string[] = []) =>
    editor.letAssistant(
      () => {
        const { id: sessionId, revision: baseRevision } = editor.session;
        expect(editor.session.run({ commands, origin: assistant, sessionId, baseRevision }).status).toBe("accepted");
      },
      () => ({ floors: [], parts: gone }),
    );

  test("the tool stays, and its place is checked again", () => {
    const editor = open();
    expect(aimed(editor, 5_000, 4_000).x).toBe(5_000);
    change(editor, [call("add-wall", { from: { x: 5_000, y: 1_000 }, to: { x: 5_000, y: 7_000 }, kind: "partition" })]);
    const piece = shown(editor);
    expect(piece && wallUnder(editor.getState().plan, piece)).toBeUndefined();
    expect(piece?.x).not.toBe(5_000);
    editor.placePiece();
    expect(editor.getState().plan.pieces.size).toBe(1);
  });

  test("the selection stays, unless the piece is gone or another one has its id", () => {
    const editor = new Editor(new OneFloor(withPiece(rectangle, "f1", 5_000, 4_000)));
    editor.selectPieceAt({ x: 5_000, y: 4_000 });
    change(editor, [call("place-piece", { kind: "chair", place: { x: 1_000, y: 1_000 } })]);
    expect(editor.getState().piece).toBe("f1");
    change(editor, [call("delete-pieces", { pieces: ["f1"] }), call("place-piece", { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "f1" })], ["f1"]);
    expect(editor.getState().piece).toBeUndefined();
    editor.selectPieceAt({ x: 5_000, y: 4_000 });
    change(editor, [call("delete-pieces", { pieces: ["f1"] })]);
    expect(editor.getState().piece).toBeUndefined();
  });
});
