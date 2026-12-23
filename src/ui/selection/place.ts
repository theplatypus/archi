import type { Point } from "../../core";
import type { Size } from "../../editor/view";

/** Of a toolbar that follows the selection. */
export const HEIGHT = 44;
/** Kept clear for the bars and the edge of the window. */
const EDGE = { top: 70, right: 12, bottom: 72 };

/** The place nearest to the wanted one that covers neither the bars nor an open panel. */
export const keepInside = ({ x, y }: Point, width: number, window: Size, leftEdge: number): Point => ({
  x: Math.max(leftEdge, Math.min(window.width - width - EDGE.right, x)),
  y: Math.max(EDGE.top, Math.min(window.height - HEIGHT - EDGE.bottom, y)),
});
