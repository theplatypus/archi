// Zooming and moving the view with the wheel and trackpad, and following the size of the workspace.
import { type RefObject, useLayoutEffect } from "react";
import { pan, zoomTo } from "../../editor/view";
import { useEditor } from "../useEditor";
import { placeOn } from "./placeOn";

/** A mouse wheel moves by large steps straight down or up. A trackpad doesn't. */
const WHEEL_STEP = 40;

export function useView(canvas: RefObject<SVGSVGElement | null>): void {
  const editor = useEditor();
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return undefined;
    const measure = () => editor.resize({ width: element.clientWidth, height: element.clientHeight });
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const pinch = event.ctrlKey || event.metaKey;
      if (pinch || (Math.abs(event.deltaY) >= WHEEL_STEP && event.deltaX === 0)) {
        const factor = Math.exp(-event.deltaY * (pinch ? 0.01 : 0.002));
        editor.look((view) => zoomTo(view, view.scale * factor, placeOn(event)));
      } else editor.look((view) => pan(view, { x: -event.deltaX, y: -event.deltaY }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // React listens to the wheel passively, which wouldn't let us keep the browser from zooming the page.
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", wheel);
    };
  }, [canvas, editor]);
}
