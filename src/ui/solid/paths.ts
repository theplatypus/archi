import type { Place } from "../../editor/solid/shapes";
import { type Camera, toScreen } from "../../editor/solid/viewpoint";

/** Closer to the eye than this, in millimetres, nothing is drawn over the home. */
export const NEAREST = 100;

/** Around these places, or nothing when one is behind the eye. */
export function pathThrough(camera: Camera, places: readonly Place[]): string {
  const points = places.map((place) => toScreen(camera, place));
  return points.some(({ far }) => far < NEAREST) ? "" : `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}
