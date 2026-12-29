import type { Point } from "../../core";

/** Where the pointer is on the canvas, which doesn't always start in the corner of the window. */
export function placeOn({ clientX, clientY, currentTarget }: { readonly clientX: number; readonly clientY: number; readonly currentTarget: EventTarget | null }): Point {
  const { left, top } = currentTarget instanceof Element ? currentTarget.getBoundingClientRect() : { left: 0, top: 0 };
  return { x: clientX - left, y: clientY - top };
}
