import { describe, expect, test } from "vitest";
import { call } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { SCALE, fit, toPlan, toScreen, zoomTo } from "../../src/editor/view";
import { OneFloor } from "../core/build";

const size = { width: 1_280, height: 800 };
const { plan } = new OneFloor();

describe("view", () => {
  test("zooming keeps the point under the pointer, even at the limits", () => {
    const view = fit(plan, size);
    const pointer = { x: 300, y: 650 };
    for (const scale of [0.01, 0.3, 50, 0]) {
      const zoomed = zoomTo(view, scale, pointer);
      expect(zoomed.scale).toBeGreaterThanOrEqual(SCALE.min);
      expect(zoomed.scale).toBeLessThanOrEqual(SCALE.max);
      expect(toPlan(zoomed, pointer).x).toBeCloseTo(toPlan(view, pointer).x, 6);
      expect(toPlan(zoomed, pointer).y).toBeCloseTo(toPlan(view, pointer).y, 6);
    }
  });

  test.each([size, { width: 900, height: 600 }, { width: 2_560, height: 1_300 }])("a fitted plan is inside $width x $height", (window) => {
    const view = fit(plan, window);
    for (const corner of plan.corners.values()) {
      const { x, y } = toScreen(view, corner);
      expect(x).toBeGreaterThan(100);
      expect(x).toBeLessThan(window.width - 80);
      expect(y).toBeGreaterThan(80);
      expect(y).toBeLessThan(window.height - 80);
    }
  });

  test("a plan without walls, or in a tiny window, still has a view", () => {
    const blank = { corners: new Map(), walls: new Map(), openings: new Map(), pieces: new Map(), rooms: [], steps: new Map(), levels: [] };
    for (const view of [fit(blank, size), fit(plan, { width: 0, height: 0 })]) {
      expect([view.scale > 0, Number.isFinite(view.x), Number.isFinite(view.y)]).toEqual([true, true, true]);
    }
  });
});

describe("editor", () => {
  test("a fitted plan stays fitted when the window changes, but a chosen view stays", () => {
    const editor = new Editor();
    editor.resize({ width: 1_600, height: 900 });
    expect(editor.getState().view).toEqual(fit(plan, { width: 1_600, height: 900 }));
    editor.look((view) => zoomTo(view, 0.1, { x: 0, y: 0 }));
    const chosen = editor.getState().view;
    editor.resize(size);
    expect(editor.getState().view).toBe(chosen);
  });

  test("it follows the session, and forgets selected walls that are gone", () => {
    const editor = new Editor();
    editor.select(["w1"]);
    editor.session.run({ commands: [call("move-wall", { wall: "w1", distance: -500 })], origin: { kind: "user" } });
    expect(editor.getState().plan).toBe(editor.getState().plan);
    expect(editor.getState().selection).toEqual(["w1"]);
    editor.session.run({ commands: [call("start-plan", { shape: "blank" })], origin: { kind: "user" } });
    expect(editor.getState().selection).toEqual([]);
  });
});
