import { describe, expect, test } from "vitest";
import { type Plan, Session, call, computed } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { BOTTOM, LEFT, TOP, partitioned, rectangle } from "../core/build";

/** At this scale, snapping reaches 80 mm, and walls and corners are joined within 100 mm. */
function open(plan: Plan = rectangle) {
  const editor = new Editor(new Session(plan));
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
    expect(tool(editor)).toEqual({ kind: "drawing", wallKind: "partition", guides: [] });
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
    const editor = new Editor(new Session(rectangle), undefined, files);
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
