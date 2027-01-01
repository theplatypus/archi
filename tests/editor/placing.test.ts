import { describe, expect, test } from "vitest";
import { type Plan, edgesOf, spaceOf } from "../../src/core";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownPlan } from "../../src/editor/store";
import { zoomTo } from "../../src/editor/view";
import { LEFT, RIGHT, TOP, partitioned, rectangle, turnedRound, withLock, withOpening, withWall, OneFloor } from "../core/build";

/** At this scale, the tool reaches 260 mm from a wall, and the middle attracts within 80 mm. */
function open(plan: Plan = rectangle, kind: "door" | "window" | "plain" = "door") {
  const editor = new Editor(new OneFloor(plan));
  editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
  editor.togglePlacing(kind);
  return editor;
}

const tool = (editor: Editor) => {
  const { mode } = editor.getState();
  if (mode.kind !== "placing") throw new Error("Not placing.");
  return mode;
};
/** The opening that a click would add. */
const shown = (editor: Editor) => {
  const { place } = tool(editor);
  return place && shownPlan(editor.getState()).openings.get(place.opening);
};
const key = (name: string) => ({ key: name, metaKey: false, ctrlKey: false, shiftKey: false });

describe("showing an opening before the click", () => {
  test("it is under the pointer, on whole centimetres, and nothing changes yet", () => {
    const editor = open();
    expect(tool(editor).pointer).toBeUndefined();
    editor.aimOpening({ x: 3_004, y: 100 });
    expect(shown(editor)).toMatchObject({ kind: "door", type: "single", wall: TOP, at: 3_000, width: 900, height: 2_100 });
    expect(editor.getState().plan).toBe(rectangle);
    expect(editor.session.history.done).toEqual([]);
  });

  test.each([
    ["window", { kind: "window", width: 1_200, height: 1_200, aboveFloor: 900 }],
    ["plain", { kind: "plain", width: 900, height: 2_100 }],
  ] as const)("a %s has its usual size", (kind, expected) => {
    const editor = open(rectangle, kind);
    editor.aimOpening({ x: 3_000, y: 0 });
    expect(shown(editor)).toMatchObject(expected);
  });

  test("whole centimetres are counted from its neighbour, wherever that is", () => {
    // A window that ends at 2 603.7 mm.
    const editor = open(withOpening(rectangle, "o", TOP, 2_003.7));
    editor.aimOpening({ x: 4_000, y: 0 });
    const opening = shown(editor);
    if (!opening) throw new Error("Nothing is shown.");
    const distance = edgesOf(opening).from - 2_603.7;
    expect(distance / 10).toBeCloseTo(Math.round(distance / 10), 6);
    expect(Math.abs(opening.at - 4_000)).toBeLessThanOrEqual(5);
  });

  test("it stays between its neighbours", () => {
    const editor = open(withOpening(rectangle, "o", TOP, 5_000));
    editor.aimOpening({ x: 50, y: 0 });
    expect(shown(editor)?.at).toBe(450);
    editor.aimOpening({ x: 9_990, y: 0 });
    expect(shown(editor)?.at).toBe(9_550);
    // Over the window, which ends at 4 400 and 5 600.
    editor.aimOpening({ x: 4_800, y: 0 });
    expect(shown(editor)?.at).toBe(3_950);
    editor.aimOpening({ x: 5_200, y: 0 });
    expect(shown(editor)?.at).toBe(6_050);
  });

  test("the middle of the free space attracts, with a guide", () => {
    const editor = open();
    editor.aimOpening({ x: 5_070, y: 0 });
    expect(shown(editor)?.at).toBe(5_000);
    expect(tool(editor).guides).toEqual([{ through: { x: 5_000, y: 0 }, direction: { x: -0, y: 1 } }]);
    editor.aimOpening({ x: 5_090, y: 0 });
    expect(shown(editor)?.at).toBe(5_090);
    expect(tool(editor).guides).toEqual([]);
  });

  test("the middle is that of the free space, not of the wall", () => {
    const editor = open(partitioned(4_000));
    editor.aimOpening({ x: 2_000, y: 0 });
    // The partition is 7 cm thick, so the space ends at 3 965.
    expect(shown(editor)?.at).toBe(1_982.5);
  });

  test("Alt or Snap off stops the attraction, but keeps whole centimetres", () => {
    const editor = open();
    editor.aimOpening({ x: 5_034, y: 0 }, { freely: true });
    expect(shown(editor)?.at).toBe(5_030);
    editor.toggleSnap();
    editor.aimOpening({ x: 4_966, y: 0 });
    expect(shown(editor)?.at).toBe(4_970);
    expect(tool(editor).guides).toEqual([]);
  });

  test.each([
    ["above the top wall, near its left end", { x: 2_000, y: -400 }, { wall: TOP, opensTo: "left", hinges: "start" }],
    ["below the top wall, near its left end", { x: 2_000, y: 100 }, { wall: TOP, opensTo: "right", hinges: "start" }],
    ["below the top wall, near its right end", { x: 8_000, y: 100 }, { wall: TOP, opensTo: "right", hinges: "end" }],
    // This wall goes down, so that the inside is on its right too.
    ["inside the right wall, near its top", { x: 9_900, y: 2_000 }, { wall: RIGHT, opensTo: "right", hinges: "start" }],
    // This one goes up.
    ["inside the left wall, near its top", { x: 100, y: 2_000 }, { wall: LEFT, opensTo: "right", hinges: "end" }],
    ["outside the left wall, near its bottom", { x: -400, y: 6_000 }, { wall: LEFT, opensTo: "left", hinges: "start" }],
  ])("a door opens to the pointer, with its hinges by the nearest neighbour: %s", (_name, at, expected) => {
    const editor = open();
    editor.aimOpening(at);
    expect(shown(editor)).toMatchObject(expected);
  });

  const sideAt = (editor: Editor, at: { x: number; y: number }) => {
    editor.aimOpening(at);
    const opening = shown(editor);
    return opening?.kind === "window" ? opening.opensTo : undefined;
  };

  test("a window opens into the room, whatever side the pointer is on", () => {
    const editor = open(rectangle, "window");
    for (const at of [{ x: 3_000, y: 100 }, { x: 3_000, y: -400 }, { x: 9_900, y: 3_000 }, { x: 10_400, y: 3_000 }, { x: 3_000, y: 7_900 }, { x: 3_000, y: 8_400 }, { x: 100, y: 3_000 }, { x: -400, y: 3_000 }]) {
      expect(sideAt(editor, at)).toBe("right");
    }
    const turned = open(turnedRound(rectangle), "window");
    for (const y of [100, -400]) expect(sideAt(turned, { x: 3_000, y })).toBe("left");
  });

  test("between two rooms and without a room, it opens to the pointer, and turns when the pointer crosses the wall", () => {
    // Both walls go down, so that their right is towards the left of the screen.
    const editor = open(withWall(partitioned(4_000), "free", [14_000, 0], [14_000, 8_000]), "window");
    for (const x of [4_000, 14_000]) {
      expect([x - 100, x + 100, x - 100].map((at) => sideAt(editor, { x: at, y: 3_000 }))).toEqual(["right", "left", "right"]);
    }
    editor.placeOpening();
    expect([...editor.getState().plan.openings.values()]).toMatchObject([{ kind: "window", wall: "free", opensTo: "right" }]);
    expect(editor.session.history.done).toHaveLength(1);
  });

  test("the nearest wall takes it", () => {
    const editor = open(partitioned(4_000));
    editor.aimOpening({ x: 4_150, y: 3_000 });
    expect(shown(editor)?.wall).toBe("p");
    editor.aimOpening({ x: 200, y: 120 });
    expect(shown(editor)?.wall).toBe(TOP);
    editor.aimOpening({ x: 120, y: 200 });
    expect(shown(editor)?.wall).toBe(LEFT);
  });

  test("away from walls, it asks for one and a click adds nothing", () => {
    const editor = open();
    editor.aimOpening({ x: 3_000, y: 100 });
    editor.aimOpening({ x: 3_000, y: 270 });
    expect(shown(editor)).toBeUndefined();
    expect(tool(editor).reason).toBeUndefined();
    expect(shownPlan(editor.getState())).toBe(rectangle);
    editor.placeOpening();
    expect(tool(editor).pointer).toEqual({ x: 3_000, y: 270 });
    expect(editor.session.history.done).toEqual([]);
  });

  test.each([
    ["door", "No space for a door here"],
    ["window", "No space for a window here"],
    ["plain", "No space for an opening here"],
  ] as const)("where there is no space for a %s, it says so and a click adds nothing", (kind, reason) => {
    const plan = withWall(rectangle, "short", [3_000, 3_000], [3_000, 3_800], { kind: "partition", thickness: 70 });
    const editor = open(plan, kind);
    editor.aimOpening({ x: 3_000, y: 3_400 });
    expect(tool(editor)).toMatchObject({ reason, guides: [] });
    editor.placeOpening();
    expect(shown(editor)).toBeUndefined();
    expect(editor.session.history.done).toEqual([]);
  });

  test("a locked wall takes it too", () => {
    const editor = open(withLock(rectangle, TOP));
    editor.aimOpening({ x: 3_000, y: 0 });
    editor.placeOpening();
    expect(editor.getState().plan.openings.size).toBe(1);
    expect(editor.getState().refused).toBeUndefined();
  });
});

describe("the click", () => {
  test("places what was shown, selects it, ends the tool, and is one step to undo", () => {
    const editor = open();
    editor.aimOpening({ x: 3_000, y: 100 });
    const { openings } = shownPlan(editor.getState());
    editor.placeOpening();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, selection: [], opening: "o1" });
    expect(editor.getState().plan.openings).toEqual(openings);
    expect(spaceOf(editor.getState().plan, "o1")).toEqual({ from: 0, to: 10_000 });
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(editor.getState().plan).toBe(rectangle);
    expect(editor.getState().opening).toBeUndefined();
  });
});

describe("the tool", () => {
  test("clears the selection, and the same button puts it back", () => {
    const editor = open(withOpening(rectangle, "o", TOP, 3_000));
    editor.cancel();
    editor.selectOpening("o");
    editor.togglePlacing("window");
    expect(editor.getState().opening).toBeUndefined();
    editor.togglePlacing("door");
    expect(tool(editor).openingKind).toBe("door");
    editor.togglePlacing("door");
    expect(editor.getState().mode.kind).toBe("idle");
  });

  test("Escape ends it, then closes the panel, then clears the selection", () => {
    const editor = open();
    editor.cancel();
    editor.toggleBuild();
    editor.togglePlacing("door");
    editor.aimOpening({ x: 3_000, y: 0 });
    press(editor, key("Escape"));
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "build", plan: rectangle });
    editor.togglePlacing("door");
    editor.aimOpening({ x: 3_000, y: 0 });
    editor.placeOpening();
    press(editor, key("Escape"));
    expect(editor.getState()).toMatchObject({ panel: undefined, opening: "o1" });
    press(editor, key("Escape"));
    expect(editor.getState().opening).toBeUndefined();
  });

  test("undoing keeps it, and shows nothing until the pointer moves", () => {
    const editor = open();
    editor.aimOpening({ x: 3_000, y: 0 });
    editor.placeOpening();
    editor.togglePlacing("window");
    editor.aimOpening({ x: 6_000, y: 0 });
    editor.undo();
    expect(tool(editor)).toEqual({ kind: "placing", openingKind: "window", guides: [] });
    expect(shownPlan(editor.getState())).toBe(rectangle);
  });
});

describe("the selection", () => {
  const withTwo = withOpening(withOpening(rectangle, "o", TOP, 3_000), "q", TOP, 6_000, "door");

  test("holds one opening or walls, never both", () => {
    const editor = new Editor(new OneFloor(withTwo));
    editor.select([TOP, LEFT]);
    editor.selectOpening("o");
    expect(editor.getState()).toMatchObject({ selection: [], opening: "o" });
    editor.selectOpening("q");
    expect(editor.getState().opening).toBe("q");
    editor.select([TOP]);
    expect(editor.getState()).toMatchObject({ selection: [TOP], opening: undefined });
  });

  test("can't hold an opening that doesn't exist", () => {
    const editor = new Editor(new OneFloor(withTwo));
    editor.selectOpening("nothing");
    expect(editor.getState().opening).toBeUndefined();
  });

  test.each(["Delete", "Backspace"])("%s deletes the selected opening, and one undo brings it back", (name) => {
    const editor = new Editor(new OneFloor(withTwo));
    expect(press(editor, key(name))).toBe(false);
    editor.selectOpening("o");
    expect(press(editor, key(name))).toBe(true);
    expect([...editor.getState().plan.openings.keys()]).toEqual(["q"]);
    expect(editor.getState().plan.walls).toEqual(withTwo.walls);
    expect(editor.getState()).toMatchObject({ opening: undefined, notice: undefined });
    editor.undo();
    expect(editor.getState().plan).toBe(withTwo);
  });

  test("keeps an opening through other edits, and drops it with its wall", () => {
    const editor = new Editor(new OneFloor(withTwo));
    editor.selectOpening("o");
    editor.session.run({ commands: [{ name: "set-locked", input: { walls: [LEFT], locked: true } }], origin: { kind: "user" } });
    expect(editor.getState().opening).toBe("o");
    editor.session.run({ commands: [{ name: "delete-walls", input: { walls: [TOP] } }], origin: { kind: "user" } });
    expect(editor.getState().opening).toBeUndefined();
  });

  test("the settings of a wall give way to those of the selected opening", () => {
    const editor = new Editor(new OneFloor(withTwo));
    editor.select([TOP]);
    editor.toggleSettings();
    editor.selectOpening("o");
    expect(editor.getState().panel).toBe("settings");
  });
});
