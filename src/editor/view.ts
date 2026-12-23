// Which part of the plan is on screen. On screen, a point of the plan is at `point * scale + (x, y)` pixels.
import type { Plan, Point } from "../core";

export interface View extends Point {
  /** Pixels per millimetre. */
  readonly scale: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const SCALE = { min: 0.005, max: 0.4 } as const;

const FITTED_SCALE_MAX = 0.2;
const SMALLEST_FITTED = 2_000;
/** Kept free around a fitted plan for the bars, and for the left panel when there is room for it. */
const MARGIN = { left: 400, leftWhenNarrow: 170, right: 90, top: 130, bottom: 130, narrow: 1_100 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const toScreen = (view: View, p: Point): Point => ({ x: p.x * view.scale + view.x, y: p.y * view.scale + view.y });

export const toPlan = (view: View, p: Point): Point => ({ x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale });

export const pan = (view: View, by: Point): View => ({ ...view, x: view.x + by.x, y: view.y + by.y });

/** Changes the scale while the part of the plan at `about`, in pixels, stays where it is. */
export function zoomTo(view: View, wanted: number, about: Point): View {
  const scale = clamp(wanted, SCALE.min, SCALE.max);
  const held = toPlan(view, about);
  return { scale, x: about.x - held.x * scale, y: about.y - held.y * scale };
}

export function fit(plan: Plan, { width, height }: Size): View {
  const corners = plan.corners.size > 0 ? [...plan.corners.values()] : [{ x: 0, y: 0 }, { x: 10_000, y: 8_000 }];
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const left = width > MARGIN.narrow ? MARGIN.left : MARGIN.leftWhenNarrow;
  const across = (width - left - MARGIN.right) / Math.max(SMALLEST_FITTED, x1 - x0);
  const down = (height - MARGIN.top - MARGIN.bottom) / Math.max(SMALLEST_FITTED, y1 - y0);
  const scale = clamp(Math.min(across, down), SCALE.min, FITTED_SCALE_MAX);
  return {
    scale,
    x: (left + width - MARGIN.right) / 2 - ((x0 + x1) / 2) * scale,
    y: (MARGIN.top + height - MARGIN.bottom) / 2 - ((y0 + y1) / 2) * scale,
  };
}
