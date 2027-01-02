import { describe, expect, test } from "vitest";
import { type Plan, Session, call, computed, distance, endsOf, floorOf } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withWall, OneFloor } from "../core/build";

/** At this scale, snapping reaches 80 mm, and walls and corners are joined within 100 mm. */
function open(plan: Plan = rectangle) {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  const click = (x: number, y: number, freely = false) => {
    editor.aimWall({ x, y }, { freely });
    editor.placeEnd();
  };
  return { editor, click };
}

const escape = (editor: Editor) => press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
const tool = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "drawing") throw new Error("Not drawing.");
  return mode;
};

describe("drawing a partition", () => {
  test("from the top wall to the bottom one, with both rooms shown before the last click", () => {
    const { editor, click } = open();
    editor.select([TOP]);
    editor.toggleDrawing("partition");
    expect(editor.getState().selection).toEqual([]);
    // Anywhere in the thickness of the wall.
    click(4_003, -200);
    expect(tool(editor).start?.end).toEqual({ wall: TOP, distance: 4_000 });
    // Straight down from there, within reach.
    editor.aimWall({ x: 4_060, y: 8_100 });
    expect(tool(editor).aim?.end).toEqual({ wall: BOTTOM, distance: 6_000 });
    expect(tool(editor).guides).toHaveLength(1);
    expect(computed(shownPlan(editor.getState())).rooms).toHaveLength(2);
    expect(editor.session.revision).toBe(0);
    editor.placeEnd();
    const { plan } = editor.getState();
    expect(computed(plan).rooms.map((room) => (room.area / 1e6).toFixed(1)).sort()).toEqual(["31.7", "47.7"]);
    expect(plan.walls.get("w5")).toMatchObject({ kind: "partition", thickness: 70, locked: false });
    expect(editor.session.history.done.map((step) => step.label)).toEqual(["Add wall"]);
    // The tool stays on for the next one.
    expect(tool(editor)).toMatchObject({ kind: "drawing", wallKind: "partition", typed: "" });
    expect(tool(editor).start).toBeUndefined();
  });

  test("without snapping, or with Alt, it lands where the pointer is, and still joins walls", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    click(4_000, 0);
    editor.aimWall({ x: 4_060, y: 8_050 }, { freely: true });
    expect(tool(editor).aim?.end).toEqual({ wall: BOTTOM, distance: 5_940 });
    editor.toggleSnap();
    editor.aimWall({ x: 4_061, y: 8_050 });
    expect(tool(editor).aim?.end).toEqual({ wall: BOTTOM, distance: 5_940 });
  });

  test("ends join corners, also from the middle of a thick joint, or stay free on whole centimetres", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    editor.aimWall({ x: -150, y: -150 });
    expect(tool(editor).aim?.end).toEqual({ corner: "c1" });
    click(3_004, 3_006);
    expect(tool(editor).start?.end).toEqual({ x: 3_000, y: 3_010 });
    // Level with its start.
    editor.aimWall({ x: 6_000, y: 3_070 });
    expect(tool(editor).aim?.end).toEqual({ x: 6_000, y: 3_010 });
  });

  test("nothing attracts to the very end of a wall, where nothing can be attached", () => {
    const { editor } = open();
    editor.toggleDrawing("partition");
    editor.aimWall({ x: 9_890, y: -10 });
    expect(tool(editor).aim?.end).toEqual({ wall: TOP, distance: 9_890 });
  });

  test("an impossible wall says why, and a click adds nothing and keeps the start", () => {
    const { editor, click } = open(partitioned(4_000));
    editor.toggleDrawing("partition");
    click(2_000, 2_000);
    click(6_000, 2_000);
    expect(tool(editor)).toMatchObject({ reason: "Walls can't cross" });
    expect(tool(editor).start).toBeDefined();
    expect(editor.session.history.done).toEqual([]);
    expect(shownPlan(editor.getState())).toBe(editor.getState().plan);
  });

  test("clicking twice in the same place adds nothing and complains about nothing", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    click(4_000, 0);
    click(4_000, 0);
    expect(tool(editor).reason).toBeUndefined();
    expect(editor.session.history.done).toEqual([]);
  });

  test("Escape drops the wall, then the tool, then the panel, then the selection", () => {
    const { editor, click } = open();
    editor.toggleBuild();
    editor.toggleDrawing("partition");
    click(4_000, 0);
    escape(editor);
    expect(tool(editor).start).toBeUndefined();
    escape(editor);
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "build" });
    editor.select([TOP]);
    escape(editor);
    expect(editor.getState()).toMatchObject({ panel: undefined, selection: [TOP] });
    escape(editor);
    expect(editor.getState().selection).toEqual([]);
    expect(editor.getState().plan).toBe(rectangle);
  });

  test("undoing keeps the tool", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    click(4_000, 0);
    click(4_000, 8_000);
    click(7_000, 0);
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
    expect(tool(editor).start).toBeUndefined();
  });

  test("the button puts the tool back, and closing the panel too", () => {
    const { editor } = open();
    editor.toggleBuild();
    editor.toggleDrawing("partition");
    editor.toggleDrawing("partition");
    expect(editor.getState().mode.kind).toBe("idle");
    editor.toggleDrawing("partition");
    editor.toggleBuild();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: undefined });
  });
});

const blank = startingPlan("blank");
const type = (editor: Editor, ...keys: string[]) => {
  for (const key of keys) press(editor, { key, metaKey: false, ctrlKey: false, shiftKey: false });
};
const lengths = ({ home }: Session) => lengthsIn(floorOf(home, home.ground).plan);
const lengthsIn = (plan: Plan) => [...plan.walls.values()].map((wall) => distance(...endsOf(plan, wall)));

describe("drawing wall after wall", () => {
  test("a closed room of 400 × 300 cm from a blank plan, clicking and typing", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    editor.aimWall({ x: 2_000, y: 30 });
    type(editor, "4", "0", "0");
    expect(tool(editor)).toMatchObject({ typed: "400", aim: { at: { x: 4_000, y: 0 } } });
    expect(editor.session.revision).toBe(0);
    type(editor, "Enter");
    // The next one starts there, and nothing is shown until the pointer moves.
    expect(tool(editor)).toMatchObject({ typed: "", start: { at: { x: 4_000, y: 0 } } });
    expect(tool(editor).next).toBeUndefined();
    expect(tool(editor).reason).toBeUndefined();
    click(4_020, 3_004);
    editor.aimWall({ x: 1_000, y: 3_050 });
    type(editor, "4", "0", "0", "Enter");
    expect(computed(editor.getState().plan).rooms).toHaveLength(0);
    click(60, 50);
    expect(tool(editor).start).toBeUndefined();
    expect(lengths(editor.session)).toEqual([4_000, 3_000, 4_000, 3_000]);
    const { rooms } = computed(editor.getState().plan);
    expect(rooms.map((room) => room.area)).toEqual([3_700 * 2_700]);
    expect(editor.getState().plan.corners.size).toBe(4);
    expect(editor.session.history.done).toHaveLength(4);
  });

  test("a typed length that ends exactly on the first corner closes the room", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    for (const [x, y, metres] of [[1_000, 0, "4"], [4_000, 1_000, "3"], [1_000, 3_000, "4"], [0, 1_000, "3"]] as const) {
      editor.aimWall({ x, y });
      type(editor, metres, "0", "0", "Enter");
    }
    expect(computed(editor.getState().plan).rooms).toHaveLength(1);
    expect(tool(editor).start).toBeUndefined();
  });

  test("a typed length that ends exactly on a wall is attached to it", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    click(4_000, 0);
    editor.aimWall({ x: 4_000, y: 2_000 });
    type(editor, "8", "0", "0", "Enter");
    expect(editor.getState().plan.corners.get("c6")).toMatchObject({ x: 4_000, y: 8_000, attachedTo: BOTTOM });
    expect(computed(editor.getState().plan).rooms).toHaveLength(2);
  });

  test("lengths go down to the millimetre, with a comma or a point, and can be corrected", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    // Without a start, there is nothing to type for.
    type(editor, "9");
    expect(tool(editor).typed).toBe("");
    click(0, 0);
    editor.aimWall({ x: 2_000, y: 0 });
    type(editor, "2", "5", "9", "Backspace", "0", ",", "5", "7", "x");
    expect(tool(editor)).toMatchObject({ typed: "250,5", aim: { at: { x: 2_505, y: 0 } } });
    for (let i = 0; i < 8; i++) type(editor, "Backspace");
    expect(tool(editor)).toMatchObject({ typed: "", aim: { at: { x: 2_000, y: 0 } } });
  });

  test("digits work without Shift on a French keyboard", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    for (const [key, code] of [["'", "Digit4"], ["à", "Digit0"], ["0", "Numpad0"]] as const) {
      expect(press(editor, { key, code, metaKey: false, ctrlKey: false, shiftKey: false })).toBe(true);
    }
    expect(tool(editor).typed).toBe("400");
  });

  test("a typed length that isn't possible says why, and Enter adds nothing", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    editor.aimWall({ x: 2_000, y: 0 });
    type(editor, "7", "Enter");
    expect(tool(editor)).toMatchObject({ reason: "Too short", typed: "7" });
    type(editor, "0", "0", "0", "0", "Enter");
    expect(tool(editor).reason).toMatch(/^The longest size is/);
    expect(editor.getState().plan).toBe(blank);
    type(editor, "Backspace", "Enter");
    expect(lengths(editor.session)).toEqual([70_000]);
  });

  test("undoing in a chain takes the last wall away and ends the chain", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    click(4_000, 0);
    click(4_000, 3_000);
    editor.aimWall({ x: 2_000, y: 3_000 });
    editor.undo();
    expect(editor.getState().plan.walls.size).toBe(1);
    expect(tool(editor).start).toBeUndefined();
  });

  test("Escape ends the chain and keeps the walls", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    click(4_000, 0);
    editor.aimWall({ x: 4_000, y: 2_000 });
    type(editor, "3");
    escape(editor);
    expect(tool(editor)).toMatchObject({ typed: "" });
    expect(tool(editor).start).toBeUndefined();
    expect(editor.getState().plan.walls.size).toBe(1);
    escape(editor);
    expect(editor.getState().mode.kind).toBe("idle");
  });
});

describe("angles while drawing", () => {
  test("right and 45° angles attract, more widely at the end of a long wall, and Alt suspends them", () => {
    const { editor, click } = open(blank);
    editor.toggleDrawing("wall");
    click(0, 0);
    editor.aimWall({ x: 9_000, y: 400 });
    expect(tool(editor).aim?.at).toEqual({ x: 9_000, y: 0 });
    editor.aimWall({ x: 3_000, y: -2_900 });
    const at = tool(editor).aim?.at ?? { x: 0, y: 0 };
    expect(at.x).toBeCloseTo(-at.y, 6);
    expect(tool(editor).guides).toHaveLength(1);
    editor.aimWall({ x: 9_000, y: 400 }, { freely: true });
    expect(tool(editor).aim?.at).toEqual({ x: 9_000, y: 400 });
    editor.aimWall({ x: 9_000, y: 900 });
    expect(tool(editor).aim?.at).toEqual({ x: 9_000, y: 900 });
  });

  test("also with the wall it starts from, when that one is at an angle", () => {
    const { editor, click } = open(withWall(blank, "s", [0, 0], [4_000, 1_000]));
    editor.toggleDrawing("wall");
    click(4_000, 1_000);
    // At a right angle: (−1, 4) for a wall that goes (4, 1).
    editor.aimWall({ x: 3_260, y: 4_020 });
    const { x = 0, y = 0 } = tool(editor).aim?.at ?? {};
    expect((x - 4_000) * 4_000 + (y - 1_000) * 1_000).toBeCloseTo(0, 3);
    expect(Math.hypot(x - 4_000, y - 1_000) % 10).toBeCloseTo(0, 6);
  });

  test("along the angle, other corners still attract", () => {
    const { editor, click } = open(withWall(blank, "s", [0, 0], [3_333, 0]));
    editor.toggleDrawing("wall");
    click(0, 5_000);
    editor.aimWall({ x: 3_300, y: 5_040 });
    expect(tool(editor).aim?.at).toEqual({ x: 3_333, y: 5_000 });
    expect(tool(editor).guides).toHaveLength(2);
  });

  test("a wall that is reached at an angle is joined where that angle meets it", () => {
    const { editor, click } = open();
    editor.toggleDrawing("partition");
    click(7_000, 0);
    editor.aimWall({ x: 10_100, y: 3_050 });
    const { end } = tool(editor).aim ?? {};
    expect(end).toMatchObject({ wall: RIGHT });
    expect(end && "distance" in end ? end.distance : 0).toBeCloseTo(3_000, 6);
  });
});

describe("starting again", () => {
  test("replaces the plan in one step to undo, drops the tool and selection, and fits the view", () => {
    const { editor, click } = open();
    editor.select([TOP]);
    editor.toggleDrawing("wall");
    click(3_000, 3_000);
    editor.startAgain("l-shape");
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, selection: [], fitted: true });
    expect(editor.getState().plan.walls.size).toBe(6);
    editor.startAgain("blank");
    expect(editor.getState().plan.walls.size).toBe(0);
    editor.undo();
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
  });
});

describe("naming a room", () => {
  const label = (editor: Editor, i = 0) => computed(editor.getState().plan).rooms[i]?.labelAt ?? { x: 0, y: 0 };

  test("the typed name is one step to undo, and opens again in the field", () => {
    const { editor } = open();
    editor.openName(label(editor));
    editor.typeName(" Studio ");
    expect(editor.session.revision).toBe(0);
    editor.applyName();
    expect(computed(editor.getState().plan).rooms[0]?.name).toBe("Studio");
    editor.openName(label(editor));
    expect(editor.getState().mode).toMatchObject({ kind: "naming", text: "Studio" });
    editor.typeName("");
    editor.applyName();
    expect(computed(editor.getState().plan).rooms[0]?.name).toBeUndefined();
    editor.undo();
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
  });

  test("Escape forgets it, and an unchanged name adds no step", () => {
    const { editor } = open();
    editor.openName(label(editor));
    editor.typeName("Studio");
    escape(editor);
    editor.openName(label(editor));
    editor.applyName();
    expect(editor.session.history.done).toEqual([]);
  });

  test("saving in the middle of typing keeps the name", async () => {
    const saved: string[] = [];
    const files = {
      choose: () => Promise.resolve(undefined),
      save: (text: string) => {
        saved.push(text);
        return Promise.resolve({ name: "House.archi" });
      },
    };
    const editor = new Editor(new OneFloor(rectangle), undefined, files);
    editor.openName(label(editor));
    editor.typeName("Studio");
    await editor.save();
    expect(saved[0]).toContain('"Studio"');
  });

  test("the name follows its room while a wall is being dragged", () => {
    const { editor } = open(partitioned(4_000));
    editor.session.run({ commands: [call("name-room", { x: 100, y: 100, name: "Kitchen" })], origin: { kind: "user" } });
    editor.grab({ kind: "wall", id: "p" }, { x: 4_000, y: 4_000 });
    editor.dragTo({ x: 1_000, y: 4_000 });
    const named = computed(shownPlan(editor.getState())).rooms.find((room) => room.name === "Kitchen");
    expect(named?.faces.some((face) => face.wall === LEFT)).toBe(true);
  });
});
