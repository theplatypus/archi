// Selecting a level and typing its height. See "Settings of a level" in contracts/editor.md of levels.
import { describe, expect, test } from "vitest";
import { type Plan, call, computed, formatHeight, levelAt, readHeight } from "../../src/core";
import { Editor, shownPlan } from "../../src/editor/store";
import { BOTTOM, LEFT, OneFloor, TOP, partitioned, rectangle, withLevels, withStep } from "../core/build";

const divided = withLevels(withStep(rectangle, "t1", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, 150]);
const AT = { x: 1_000, y: 1_000 };
const user = { kind: "user" } as const;

function open(plan: Plan = divided, at = AT) {
  const editor = new Editor(new OneFloor(plan));
  editor.openLevel(at);
  const state = editor.getState;
  return { editor, state, done: () => editor.session.history.done.length, height: () => levelAt(state().plan, at)?.height };
}

describe("reading and writing heights", () => {
  test.each([
    ["15", 150],
    ["+15", 150],
    ["-30", -300],
    ["−30", -300],
    [" - 12,5 ", -125],
    ["0", 0],
    ["-0", 0],
  ])("%s", (text, height) => expect(readHeight(text)).toBe(height));

  test.each(["", "-", "--3", "3-", "abc", "1.2.3"])("nothing in “%s”", (text) => expect(readHeight(text)).toBeUndefined());

  test.each([
    [150, "+15"],
    [-300, "−30"],
    [0, "0"],
    [-0.01, "0"],
    [126, "+13"],
  ])("%d mm", (height, text) => expect(formatHeight(height)).toBe(text));
});

describe("typing a height", () => {
  test("is shown at once, and applied as one step to undo", () => {
    const { editor, state, done, height } = open();
    editor.typeLevelSetting("height", "-30");
    expect(levelAt(shownPlan(state()), AT)?.height).toBe(-300);
    expect(height()).toBe(150);
    editor.applySetting();
    expect(height()).toBe(-300);
    expect(done()).toBe(1);
    expect(state()).toMatchObject({ mode: { kind: "idle" }, panel: "level" });
    editor.session.undo();
    expect(height()).toBe(150);
  });

  test.each([
    ["", "Enter a height in centimetres"],
    ["tall", "Enter a height in centimetres"],
    ["301", "From -300 to 300 cm"],
    ["-301", "From -300 to 300 cm"],
  ])("“%s” is refused: %s", (text, reason) => {
    const { editor, state, done, height } = open();
    editor.typeLevelSetting("height", text);
    expect(state().mode).toMatchObject({ kind: "level-setting", reason, preview: divided });
    editor.applySetting();
    expect(done()).toBe(0);
    editor.finishTyping();
    expect(height()).toBe(150);
  });

  test("up to the ceiling is refused with the sentence of the command", () => {
    const { editor, state } = open();
    editor.typeLevelSetting("height", "250");
    expect(state().mode).toMatchObject({ reason: "Room at +250 cm would reach the ceiling" });
  });

  test("the same one changes nothing", () => {
    const { editor, done } = open();
    editor.typeLevelSetting("height", "15");
    editor.applySetting();
    expect(done()).toBe(0);
  });

  test("a whole room without steps has one level", () => {
    const { editor, state, height } = open(rectangle);
    editor.typeLevelSetting("height", "-20");
    editor.applySetting();
    expect(height()).toBe(-200);
    expect(state().plan.levels).toHaveLength(1);
  });
});

describe("the selected level", () => {
  test("isn't there outside the rooms", () => {
    const { state } = open(rectangle, { x: -5_000, y: 0 });
    expect(state()).toMatchObject({ level: undefined, panel: undefined });
  });

  test("closing its panel, or selecting something, ends it", () => {
    const { editor, state } = open();
    editor.closeLevel();
    expect(state().panel).toBeUndefined();
    editor.openLevel(AT);
    editor.select([LEFT]);
    expect(state()).toMatchObject({ level: undefined, panel: undefined });
  });

  test("keeps what is typed when its panel is closed", () => {
    const { editor, height } = open();
    editor.typeLevelSetting("height", "20");
    editor.closeLevel();
    expect(height()).toBe(200);
  });

  test("is let go when its step is deleted, and not when a wall only gets thinner", () => {
    const { editor, state } = open();
    editor.session.run({ commands: [call("set-thickness", { wall: LEFT, thickness: 200 })], origin: user });
    expect(state().level).toEqual(AT);
    editor.session.run({ commands: [call("delete-steps", { steps: ["t1"] })], origin: user });
    expect(state()).toMatchObject({ level: undefined, panel: undefined });
  });

  test("is let go when its platform moves away from under it", () => {
    const at = { x: 2_100, y: 3_000 };
    const { editor, state } = open(withStep(rectangle, "t1", [[2_000, 0], [2_000, 4_000], [5_000, 4_000], [5_000, 0]], TOP, TOP), at);
    expect(state().level).toEqual(at);
    // It goes down, so its left is inside.
    editor.session.run({ commands: [call("move-step-line", { step: "t1", line: 1, distance: -1_000 })], origin: user });
    expect(state().plan.steps.get("t1")?.points[0]?.x).toBe(3_000);
    expect(state().level).toBeUndefined();
  });

  test("keeps what is being typed during an assistant's change, unless the level is gone", () => {
    const { editor, state } = open();
    editor.typeLevelSetting("height", "20");
    editor.letAssistant(() => editor.session.run({ commands: [call("set-thickness", { wall: LEFT, thickness: 200 })], origin: user }), () => ({ floors: [], parts: [] }));
    expect(state().mode).toMatchObject({ kind: "level-setting", text: "20" });
    expect(levelAt(shownPlan(state()), AT)?.height).toBe(200);
    editor.letAssistant(() => editor.session.run({ commands: [call("delete-steps", { steps: ["t1"] })], origin: user }), () => ({ floors: [], parts: [] }));
    expect(state()).toMatchObject({ mode: { kind: "idle" }, level: undefined, panel: undefined });
  });
});

describe("a whole room", () => {
  const naming = (plan: Plan, of = 0) => {
    const editor = new Editor(new OneFloor(plan));
    const room = computed(plan).rooms.find(({ outline }) => outline.some(({ x }) => (of === 0 ? x < 10 : x > 9_990)));
    if (!room) throw new Error("No room.");
    editor.openName(room.labelAt);
    return { editor, at: room.labelAt };
  };

  test("opens its settings from the field of its name, which keeps the name", () => {
    const { editor, at } = naming(partitioned());
    editor.typeName("Living room");
    editor.openRoomLevel();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: "level" });
    editor.typeLevelSetting("height", "-15");
    editor.applySetting();
    const { plan } = editor.getState();
    expect(levelAt(plan, at)).toMatchObject({ height: -150, room: { name: "Living room" } });
    // The other room stays.
    expect(levelAt(plan, { x: 8_000, y: 1_000 })?.height).toBe(0);
    expect(editor.session.history.done).toHaveLength(2);
    editor.typeLevelSetting("height", "0");
    editor.applySetting();
    expect(editor.getState().plan.levels).toEqual([]);
  });

  test("has no such way when steps divide it, or without the field", () => {
    const { editor } = naming(divided);
    editor.openRoomLevel();
    expect(editor.getState()).toMatchObject({ mode: { kind: "naming" }, panel: undefined });
    editor.cancel();
    editor.openRoomLevel();
    expect(editor.getState().panel).toBeUndefined();
  });
});

describe("the ceiling of a level", () => {
  const raised = withLevels(rectangle, [1_000, 1_000, 1_350]);
  const ceilings = ({ state }: ReturnType<typeof open>) => state().plan.levels.map(({ ceiling }) => ceiling);

  test("starts as high as the one that it has, is typed, and follows that of the floor again", () => {
    const opened = open(raised);
    const { editor, state, done } = opened;
    editor.setOwnCeiling(true);
    expect(ceilings(opened)).toEqual([1_150]);
    expect(state()).toMatchObject({ panel: "level", level: AT });
    editor.typeLevelSetting("ceiling", "250");
    expect(levelAt(shownPlan(state()), AT)?.ceiling).toBe(2_500);
    editor.applySetting();
    expect(ceilings(opened)).toEqual([2_500]);
    editor.setOwnCeiling(true);
    expect(done()).toBe(2);
    editor.setOwnCeiling(false);
    expect(ceilings(opened)).toEqual([undefined]);
    expect(levelAt(state().plan, AT)?.height).toBe(1_350);
    expect(done()).toBe(3);
  });

  test("starts within its limits under a ceiling that is nearer", () => {
    const opened = open(withLevels(rectangle, [1_000, 1_000, 2_000]));
    opened.editor.setOwnCeiling(true);
    expect(ceilings(opened)).toEqual([1_000]);
  });

  test("belongs to a level at the main height too, which is stored for it alone", () => {
    const opened = open(rectangle);
    opened.editor.setOwnCeiling(true);
    expect(opened.state().plan.levels).toMatchObject([{ height: 0, ceiling: 2_500 }]);
    opened.editor.setOwnCeiling(false);
    expect(opened.state().plan.levels).toEqual([]);
  });

  test.each([
    ["99", "From 100 to 1\u202f000 cm"],
    ["1001", "From 100 to 1\u202f000 cm"],
    ["-5", "From 100 to 1\u202f000 cm"],
    ["", "Enter a height in centimetres"],
  ])("“%s” is refused: %s", (text, reason) => {
    const opened = open(raised);
    opened.editor.setOwnCeiling(true);
    opened.editor.typeLevelSetting("ceiling", text);
    expect(opened.state().mode).toMatchObject({ setting: "ceiling", reason });
    opened.editor.finishTyping();
    expect(ceilings(opened)).toEqual([1_150]);
  });

  test("without it, a level too near the ceiling of the floor is refused with the reason, and keeps its own", () => {
    const opened = open(withLevels(rectangle, [1_000, 1_000, 2_600, 2_500]));
    opened.editor.setOwnCeiling(false);
    expect(opened.state().refused?.reason).toContain("would reach the ceiling");
    expect(ceilings(opened)).toEqual([2_500]);
  });

  test("keeps a height that is being typed", () => {
    const opened = open(raised);
    opened.editor.typeLevelSetting("height", "100");
    opened.editor.setOwnCeiling(true);
    expect(opened.state().plan.levels).toMatchObject([{ height: 1_000, ceiling: 1_500 }]);
  });

  test("ends its typing when an assistant lets it follow that of the floor", () => {
    const opened = open(raised);
    const { editor, state } = opened;
    editor.setOwnCeiling(true);
    editor.typeLevelSetting("ceiling", "250");
    const assistant = (ceiling: number | "floor") =>
      editor.letAssistant(() => editor.session.run({ commands: [call("set-level", { x: 1_000, y: 1_000, ceiling })], origin: user }), () => ({ floors: [], parts: [] }));
    assistant(3_000);
    expect(state().mode).toMatchObject({ setting: "ceiling", text: "250" });
    assistant("floor");
    expect(state()).toMatchObject({ mode: { kind: "idle" }, panel: "level" });
  });
});
