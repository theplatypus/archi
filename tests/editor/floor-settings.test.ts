// The settings of a floor: its name and heights, what they mark, and deleting it with the offer to undo.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Home, Session, call, floorName, liesAt, tooTallIn } from "../../src/core";
import { coveringToTell } from "../../src/editor/covering";
import type { FloorSetting } from "../../src/editor/floors";
import { press } from "../../src/editor/shortcuts";
import { Editor, shownCeiling, shownHome, shownPlan } from "../../src/editor/store";
import { LEFT, TOP, homeWith, pieceOf, rectangle, withOpening, withPiece } from "../core/build";

const user = { kind: "user" } as const;
const agent = { kind: "agent", name: "Claude" } as const;
const full = withPiece(withOpening(rectangle, "o1", TOP, 5_000), "f1", 5_000, 4_000, { kind: "wardrobe", height: 2_000 });
/** A basement, the ground floor and one above it. */
const three: Home = { ...homeWith([rectangle, full, rectangle]), ground: "s2" };

function open(home: Home = three, shown = home.ground) {
  const editor = new Editor(new Session(home));
  editor.showFloor(shown);
  editor.openFloorSettings();
  const state = editor.getState;
  const reason = () => {
    const { mode } = state();
    return "reason" in mode ? mode.reason : undefined;
  };
  const now = (id = shown) => state().home.floors.find((floor) => floor.id === id);
  const steps = () => editor.session.history.done.map(({ label }) => label);
  const marked = () => tooTallIn({ plan: shownPlan(state()), ceiling: shownCeiling(state()) }).map(({ piece, opening }) => piece ?? opening);
  return { editor, state, reason, now, steps, marked };
}

describe("typing a setting", () => {
  test.each([
    ["name", "  Attic  ", { name: "Attic" }, "Rename floor"],
    ["ceiling", "240", { ceiling: 2_400 }, "Change floor"],
    ["ceiling", "100", { ceiling: 1_000 }, "Change floor"],
    ["ceiling", "1 000", { ceiling: 10_000 }, "Change floor"],
    ["ceiling", "245,5", { ceiling: 2_455 }, "Change floor"],
    ["thickness", "0", { thickness: 0 }, "Change floor"],
    ["thickness", " 32.5 ", { thickness: 325 }, "Change floor"],
  ] as const)("the %s as “%s” is one step, and changes no plan", (setting, text, change, label) => {
    const { editor, state, reason, now, steps } = open();
    const was = now();
    editor.typeFloorSetting(setting, text);
    expect(reason()).toBeUndefined();
    expect(state().home).toBe(three);
    expect(shownHome(state()).floors[1]).toEqual({ ...was, ...change });
    editor.applySetting();
    expect(now()).toEqual({ ...was, ...change });
    expect(now()?.plan).toBe(full);
    expect(steps()).toEqual([label]);
    editor.undo();
    expect(state().home).toEqual(three);
  });

  test("an empty name brings back the usual one", () => {
    const { editor, state, now } = open({ ...three, floors: three.floors.map((floor) => ({ ...floor, name: "Somewhere" })) }, "s3");
    editor.typeFloorSetting("name", "   ");
    editor.finishTyping();
    expect(now()).not.toHaveProperty("name");
    expect(floorName(state().home, "s3")).toBe("Floor 1");
  });

  test.each([
    ["ceiling", "", "Enter a length in centimetres"],
    ["ceiling", "high", "Enter a length in centimetres"],
    ["ceiling", "-250", "Enter a length in centimetres"],
    ["ceiling", "99.9", "From 100 to 1\u202f000 cm"],
    ["ceiling", "1000,1", "From 100 to 1\u202f000 cm"],
    ["thickness", "100.1", "From 0 to 100 cm"],
  ] as const satisfies readonly (readonly [FloorSetting, string, string])[])("the %s as “%s” says why not, and isn't kept", (setting, text, why) => {
    const { editor, state, reason, steps } = open();
    editor.typeFloorSetting(setting, text);
    expect(reason()).toBe(why);
    editor.applySetting();
    expect(state().mode).toMatchObject({ kind: "floor-setting", text });
    editor.finishTyping();
    expect(state().mode.kind).toBe("idle");
    expect(steps()).toEqual([]);
  });

  test("the same value is no step, also when an assistant gave parts of a millimetre", () => {
    const { editor, steps, now } = open({ ...three, floors: three.floors.map((floor) => ({ ...floor, ceiling: 2_500.4 })) });
    for (const [setting, text] of [["ceiling", "250"], ["thickness", "20"], ["name", ""]] as const) {
      editor.typeFloorSetting(setting, text);
      editor.applySetting();
    }
    expect(steps()).toEqual([]);
    expect(now()?.ceiling).toBe(2_500.4);
  });

  test("Escape drops what is typed, then closes the settings", () => {
    const { editor, state, steps } = open();
    editor.typeFloorSetting("ceiling", "300");
    press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
    expect(state()).toMatchObject({ panel: "floor", mode: { kind: "idle" } });
    expect(shownHome(state())).toBe(three);
    press(editor, { key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false });
    expect(state().panel).toBeUndefined();
    expect(steps()).toEqual([]);
  });

  test("the floors above lie higher, and the basement lower with its own ceiling", () => {
    const { editor, state } = open();
    editor.typeFloorSetting("ceiling", "260");
    expect(liesAt(shownHome(state()), "s3")).toBe(2_800);
    editor.showFloor("s1");
    expect(liesAt(state().home, "s3")).toBe(2_800);
    editor.typeFloorSetting("ceiling", "220");
    expect(liesAt(shownHome(state()), "s1")).toBe(-2_400);
  });
});

describe("the settings stay open", () => {
  test("and go to the floor that is shown next, which keeps what was typed for the first one", () => {
    const { editor, state, now } = open();
    editor.typeFloorSetting("name", "Hall");
    editor.showFloor("s3");
    expect(state()).toMatchObject({ panel: "floor", floor: "s3", mode: { kind: "idle" } });
    expect(now("s2")?.name).toBe("Hall");
    editor.typeFloorSetting("name", "Attic");
    editor.applySetting();
    expect([now("s2")?.name, now("s3")?.name]).toEqual(["Hall", "Attic"]);
  });

  test("when something is selected, or nothing, and close with their button", () => {
    const { editor, state } = open();
    editor.select([TOP]);
    editor.selectOpening("o1");
    editor.select([]);
    expect(state().panel).toBe("floor");
    editor.typeFloorSetting("thickness", "30");
    editor.closeFloorSettings();
    expect(state()).toMatchObject({ panel: undefined, mode: { kind: "idle" } });
    expect(state().home.floors[1]?.thickness).toBe(300);
  });
});

describe("an assistant at work", () => {
  const change = (editor: Editor, ...commands: ReturnType<typeof call>[]) =>
    editor.letAssistant(
      () => editor.session.run({ commands, origin: agent, sessionId: editor.session.id, baseRevision: editor.session.revision }),
      () => ({ floors: [], parts: [] }),
    );

  test("keeps what is typed, on top of its own change", () => {
    const { editor, state, now } = open();
    editor.typeFloorSetting("ceiling", "300");
    change(editor, call("set-floor", { floor: "s2", thickness: 400 }), call("set-floor", { floor: "s3", name: "Attic" }));
    expect(state().mode).toMatchObject({ kind: "floor-setting", text: "300" });
    expect(liesAt(shownHome(state()), "s3")).toBe(3_400);
    editor.applySetting();
    expect(now()).toMatchObject({ ceiling: 3_000, thickness: 400 });
    expect(now("s3")?.name).toBe("Attic");
  });

  test("that deletes the floor ends the typing, and the settings are about the one that is shown now", () => {
    const { editor, state, now } = open();
    editor.typeFloorSetting("name", "Hall");
    change(editor, call("delete-floor", { floor: "s2" }));
    expect(state()).toMatchObject({ floor: "s1", panel: "floor", mode: { kind: "idle" } });
    editor.finishTyping();
    expect(now("s1")).not.toHaveProperty("name");
  });
});

describe("what is too tall", () => {
  test("is marked while a lower ceiling is typed, and not any more with a higher one", () => {
    const { editor, marked } = open();
    expect(marked()).toEqual([]);
    editor.typeFloorSetting("ceiling", "200");
    expect(marked()).toEqual(["o1"]);
    editor.typeFloorSetting("ceiling", "190");
    expect(marked()).toEqual(["f1", "o1"]);
    editor.typeFloorSetting("ceiling", "19");
    expect(marked()).toEqual([]);
    editor.typeFloorSetting("ceiling", "190");
    editor.applySetting();
    expect(marked()).toEqual(["f1", "o1"]);
    editor.undo();
    expect(marked()).toEqual([]);
  });

  const low: Home = { ...three, floors: three.floors.map((floor) => ({ ...floor, ceiling: 1_900 })) };
  const WARDROBE = "The wardrobe goes up to 200 cm, the ceiling is at 190 cm";

  test("is told while it is held, and not after", () => {
    const { editor, state } = open(low);
    editor.grab({ kind: "piece", id: "f1" }, { x: 5_000, y: 4_000 });
    editor.dragTo({ x: 5_200, y: 4_200 });
    expect(coveringToTell(state())).toBe(WARDROBE);
    editor.drop();
    expect(coveringToTell(state())).toBeUndefined();
    expect(pieceOf(state().plan, "f1")).toMatchObject({ x: 5_200, y: 4_200 });
  });

  test("comes after what covers an opening", () => {
    const { editor, state } = open(low);
    editor.grab({ kind: "piece", id: "f1" }, { x: 5_000, y: 4_000 });
    editor.dragTo({ x: 5_000, y: 400 });
    expect(coveringToTell(state())).toBe("The wardrobe is 200 cm high, the window starts at 90 cm");
  });

  test("is told before the click that places it", () => {
    const { editor, state } = open({ ...low, floors: low.floors.map((floor) => ({ ...floor, plan: rectangle })) });
    editor.toggleFurnishing("wardrobe");
    editor.aimPiece({ x: 5_000, y: 4_000 });
    expect(coveringToTell(state())).toMatch(/^The wardrobe goes up to \d+ cm, the ceiling is at 190 cm$/);
    editor.togglePlacing("door");
    editor.aimOpening({ x: 5_000, y: 0 });
    expect(coveringToTell(state())).toBe("The door goes up to 210 cm, the ceiling is at 190 cm");
  });
});

describe("deleting the shown floor", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test.each([
    ["s1", "Basement", "s2", "s2"],
    ["s2", "Ground floor", "s1", "s3"],
    ["s3", "Floor 1", "s2", "s2"],
  ])("%s needs no answer, says so, and one undo brings everything back", (floor, name, next, ground) => {
    const locked: Home = { ...three, floors: three.floors.map((one) => ({ ...one, plan: withPiece(one.plan, "f2", 2_000, 2_000) })) };
    const { editor, state, steps } = open(locked, floor);
    editor.toggleOthers();
    editor.select([LEFT]);
    editor.toggleLock();
    const before = state().home;
    editor.deleteFloor();
    expect(state().home.floors.map(({ id }) => id)).toEqual(["s1", "s2", "s3"].filter((id) => id !== floor));
    expect(state()).toMatchObject({ floor: next, panel: undefined, selection: [], news: { message: `${name} deleted` } });
    expect(state().home.ground).toBe(ground);
    expect(liesAt(state().home, ground)).toBe(0);
    expect(steps()).toHaveLength(2);
    editor.undoNews();
    expect(state().home).toBe(before);
    expect(state()).toMatchObject({ floor, news: undefined });
  });

  test("keeps what was being typed as a step of its own", () => {
    const { editor, state, steps } = open(three, "s3");
    editor.typeFloorSetting("name", "Attic");
    editor.deleteFloor();
    expect(state().news?.message).toBe("Attic deleted");
    expect(steps()).toEqual(["Rename floor", "Delete floor"]);
  });

  test("isn't possible for the only one, which says why", () => {
    const { editor, state, steps } = open(homeWith([full]), "s1");
    editor.deleteFloor();
    expect(state()).toMatchObject({ panel: "floor", news: undefined, refused: { reason: "A home needs at least one floor" } });
    expect(steps()).toEqual([]);
  });

  test("the offer to undo lasts 8 seconds, and a message without one 4", () => {
    const { editor, state } = open();
    editor.deleteFloor();
    vi.advanceTimersByTime(7_900);
    expect(state().news?.undoes).toBe(editor.session.history.done.at(-1));
    vi.advanceTimersByTime(200);
    expect(state().news).toBeUndefined();
    editor.announce("Claude is disconnected");
    vi.advanceTimersByTime(4_100);
    expect(state().news).toBeUndefined();
  });

  test("the offer goes with the next step, whoever makes it, and can't undo that one", () => {
    for (const next of [
      ({ session }: Editor) => void session.run({ commands: [call("set-floor", { floor: "s1", name: "Cellar" })], origin: user }),
      (editor: Editor) =>
        void editor.letAssistant(
          () => editor.session.run({ commands: [call("set-floor", { floor: "s1", name: "Cellar" })], origin: agent, sessionId: editor.session.id, baseRevision: editor.session.revision }),
          () => ({ floors: [], parts: [] }),
        ),
      (editor: Editor) => editor.undo(),
    ]) {
      const { editor, state } = open();
      editor.deleteFloor();
      editor.showFloor("s3");
      expect(state().news?.undoes).toBeDefined();
      next(editor);
      expect(state().news).toBeUndefined();
      const { home } = state();
      editor.undoNews();
      expect(state().home).toBe(home);
    }
  });
});
