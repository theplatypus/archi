// The arrows of a piece on screen. See "Pointer, outside" in contracts/editor.md of the 3D view.
import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type Plan, distance, homeOf } from "../../../src/core";
import { alongLine, arrowAt, arrowsOf } from "../../../src/editor/solid/arrows";
import { topOfPiece } from "../../../src/editor/solid/places";
import { cameraOutside, fitOutside, plus, times, toScreen } from "../../../src/editor/solid/viewpoint";
import { rectangle, withPiece } from "../../core/build";
import { sceneOfPlan } from "./reading";

const size = { width: 1_280, height: 800 };
const plan = withPiece(rectangle, "s", 5_000, 4_000, { kind: "sofa" });
const look = (turn: number, tilt: number, scale?: number, given: Plan = plan) => {
  const first = fitOutside(sceneOfPlan(homeOf(given)).box, size);
  return cameraOutside({ ...first, turn, tilt, scale: scale ?? first.scale }, size);
};
const axes = (...given: Parameters<typeof look>) => arrowsOf(look(...given), given[3] ?? plan, "s").map(({ axis }) => axis);
const wayOf = (arrows: ReturnType<typeof arrowsOf>, axis: string) => arrows.find((arrow) => arrow.axis === axis)?.way;

describe("arrows", () => {
  test("are three, as long at any distance, and shorter when seen from their end", () => {
    expect(axes(24, 48)).toEqual(["width", "depth", "up"]);
    for (const scale of [0.01, 0.05, 0.3]) {
      const long = arrowsOf(look(24, 48, scale), plan, "s").map(({ start, tip }) => distance(start, tip));
      for (const one of long) expect(one).toBeGreaterThan(35);
      for (const one of long) expect(one).toBeLessThan(95);
    }
    // From the side, its line isn't shortened: 80% of 88 pixels.
    const [width] = arrowsOf(look(0, 48), plan, "s");
    expect(width && distance(width.start, width.tip)).toBeCloseTo(70.4, 0);
  });

  test("one that points at the eye isn't there", () => {
    expect(axes(0, 89.5)).toEqual(["width", "depth"]);
    expect(axes(0, 6)).toEqual(["width", "up"]);
  });

  test("point to the user, or to where there is space", () => {
    const shown = arrowsOf(look(24, 48), plan, "s");
    expect([wayOf(shown, "width"), wayOf(shown, "depth")]).toEqual([-1, 1]);
    expect(wayOf(arrowsOf(look(204, 48), plan, "s"), "depth")).toBe(-1);
    // Against the wall at the bottom, with its front to it.
    const atWall = withPiece(rectangle, "s", 5_000, 7_500, { kind: "sofa", depth: 1_000 });
    expect(wayOf(arrowsOf(look(24, 70, undefined, atWall), atWall, "s"), "depth")).toBe(-1);
  });

  test("keep the side they had, and the one that is pulled is alone and never turns", () => {
    expect(wayOf(arrowsOf(look(0, 48), plan, "s", { width: -1 }), "width")).toBe(-1);
    expect(wayOf(arrowsOf(look(0, 48), plan, "s", { width: 1 }), "width")).toBe(1);
    const held = arrowsOf(look(24, 48), plan, "s", { depth: -1 }, "depth");
    expect(held.map(({ axis, way }) => [axis, way])).toEqual([["depth", -1]]);
  });

  test("are taken on their line, a little past the tip, and nowhere else", () => {
    const arrows = arrowsOf(look(24, 48), plan, "s");
    for (const arrow of arrows) {
      const at = (part: number) => ({ x: arrow.start.x + (arrow.tip.x - arrow.start.x) * part, y: arrow.start.y + (arrow.tip.y - arrow.start.y) * part });
      for (const part of [0.5, 1, 1.1]) expect(arrowAt(arrows, at(part))?.axis).toBe(arrow.axis);
      expect(arrowAt(arrows, at(1.6))).toBeUndefined();
    }
  });
});

describe("the pointer along a line", () => {
  test("is at the same place as on screen", async () => {
    let found = 0;
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 359 }), fc.integer({ min: 6, max: 89 }), fc.constantFrom(0, 1, 2), fc.integer({ min: -4_000, max: 4_000 }), (turn, tilt, which, by) => {
        const camera = look(turn, tilt);
        const through = topOfPiece(plan, "s");
        const direction = ([[1, 0, 0], [0, 0, 1], [0, 1, 0]] as const)[which] ?? [1, 0, 0];
        const at = toScreen(camera, plus(through, times(direction, by)));
        const along = alongLine(camera, at, through, direction);
        if (along === undefined) return;
        found += 1;
        expect(along).toBeCloseTo(by, 2);
      }),
    );
    expect(found).toBeGreaterThan(80);
  });

  test("is nowhere beyond the horizon", () => {
    // Nearly along the floor, the sky is at the top of the window.
    const camera = look(0, 6);
    expect(alongLine(camera, { x: 640, y: 5 }, topOfPiece(plan, "s"), [0, 0, 1])).toBeUndefined();
  });
});
