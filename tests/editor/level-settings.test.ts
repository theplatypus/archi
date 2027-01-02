// Selecting a level and typing its height. See "Settings of a level" in contracts/editor.md of levels.
import { describe, expect, test } from "vitest";
import { type Plan, call, formatHeight, levelAt, readHeight } from "../../src/core";
import { Editor, shownPlan } from "../../src/editor/store";
import { BOTTOM, LEFT, OneFloor, TOP, rectangle, withLevels, withStep } from "../core/build";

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
    editor.typeHeight("-30");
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
    editor.typeHeight(text);
    expect(state().mode).toMatchObject({ kind: "level-setting", reason, preview: divided });
    editor.applySetting();
    expect(done()).toBe(0);
    editor.finishTyping();
    expect(height()).toBe(150);
  });

  test("up to the ceiling is refused with the sentence of the command", () => {
    const { editor, state } = open();
    editor.typeHeight("250");
    expect(state().mode).toMatchObject({ reason: "Room at +250 cm would reach the ceiling" });
  });

  test("the same one changes nothing", () => {
    const { editor, done } = open();
    editor.typeHeight("15");
    editor.applySetting();
    expect(done()).toBe(0);
  });

  test("a whole room without steps has one level", () => {
    const { editor, state, height } = open(rectangle);
    editor.typeHeight("-20");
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
    editor.typeHeight("20");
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
    editor.typeHeight("20");
    editor.letAssistant(() => editor.session.run({ commands: [call("set-thickness", { wall: LEFT, thickness: 200 })], origin: user }), () => ({ floors: [], parts: [] }));
    expect(state().mode).toMatchObject({ kind: "level-setting", text: "20" });
    expect(levelAt(shownPlan(state()), AT)?.height).toBe(200);
    editor.letAssistant(() => editor.session.run({ commands: [call("delete-steps", { steps: ["t1"] })], origin: user }), () => ({ floors: [], parts: [] }));
    expect(state()).toMatchObject({ mode: { kind: "idle" }, level: undefined, panel: undefined });
  });
});
