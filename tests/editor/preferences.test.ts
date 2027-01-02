// What a user prefers in every project. See "User settings" in data-model.md of the 3D view.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hasUnsavedChanges, Editor } from "../../src/editor/store";

const KEPT = "archi.preferences";
let kept: Map<string, string>;

beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, text: string) => void kept.set(key, text) });
});
afterEach(() => void vi.unstubAllGlobals());

const turning = (editor = new Editor()) => editor.getState().preferences.turning;

test("the home follows the pointer, until the user chooses otherwise, also the next time", () => {
  const editor = new Editor();
  expect(turning(editor)).toBe("home-follows");
  editor.prefer({ turning: "viewpoint-follows" });
  expect(turning(editor)).toBe("viewpoint-follows");
  expect(turning()).toBe("viewpoint-follows");
  editor.prefer({ turning: "home-follows" });
  expect(turning()).toBe("home-follows");
  expect([...kept.keys()]).toEqual([KEPT]);
});

test("is neither a step to undo nor part of the project", () => {
  const editor = new Editor();
  const { home } = editor.getState();
  editor.prefer({ turning: "viewpoint-follows" });
  expect(editor.getState().home).toBe(home);
  expect(editor.session.history.done).toEqual([]);
  expect(hasUnsavedChanges(editor.getState())).toBe(false);
});

test("what is damaged or unknown counts as not there", () => {
  for (const text of ["", "{", "null", "[]", "3", "{}", '{"turning":"upside-down"}', '{"turning":1}']) {
    kept.set(KEPT, text);
    expect(turning(), text).toBe("home-follows");
  }
  // From a later version.
  kept.set(KEPT, '{"turning":"viewpoint-follows","more":1}');
  expect(turning()).toBe("viewpoint-follows");
});

test("a browser that refuses to keep it lets it hold until the page is closed", () => {
  const refuse = () => {
    throw new DOMException("No", "QuotaExceededError");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
  const editor = new Editor();
  expect(turning(editor)).toBe("home-follows");
  editor.prefer({ turning: "viewpoint-follows" });
  expect(turning(editor)).toBe("viewpoint-follows");
  vi.stubGlobal("localStorage", undefined);
  expect(turning()).toBe("home-follows");
});
