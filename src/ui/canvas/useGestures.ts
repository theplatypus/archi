// Pressing, dragging and letting go on the canvas. Decides what is held, and leaves the rest to the editor.
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { type Point, distance } from "../../core";
import type { Grip, SizeName } from "../../editor/modes";
import { pan, toPlan } from "../../editor/view";
import { useEditor } from "../useEditor";
import { nameAt } from "./RoomLabel";
import { sizeAt } from "./Sizes";

/** Below this many pixels, a press is a click. */
const DRAG_STARTS = 3;

interface Press {
  readonly pointer: number;
  readonly start: Point;
  readonly last: Point;
  /** Wall or corner under the pointer. Without one, the drag moves the view. */
  readonly grip: Grip | undefined;
  /** Door, window or plain opening under the pointer. Pressing selects it. */
  readonly opening: string | undefined;
  /** Size under the pointer. A click opens it. */
  readonly size: SizeName | undefined;
  /** Room name under the pointer, by its place in the plan. A click opens it. */
  readonly name: Point | undefined;
  readonly cursor: string;
  readonly moving: boolean;
}

/** Attributes for an element that can be dragged. */
export const gripAttributes = ({ kind, id }: Grip) => ({ "data-grip": kind, "data-id": id });

function gripAt(target: EventTarget): { grip: Grip; cursor: string } | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-grip]") : null;
  const { grip: kind, id } = element?.dataset ?? {};
  if (!element || !id || (kind !== "wall" && kind !== "corner")) return undefined;
  return { grip: { kind, id }, cursor: kind === "corner" ? "grabbing" : getComputedStyle(element).cursor };
}

/** Attributes for a door, a window or a plain opening, which can be selected. */
export const openingAttributes = (id: string) => ({ "data-opening": id });

const openingAt = (target: EventTarget): string | undefined =>
  target instanceof Element ? target.closest<SVGElement>("[data-opening]")?.dataset.opening : undefined;

const at = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });

const isInsideWindow = ({ x, y }: Point) => x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;

export function useGestures() {
  const editor = useEditor();
  const press = useRef<Press>(undefined);
  const [cursor, setCursor] = useState<string>();

  const handlers = useMemo(() => {
    const end = () => {
      press.current = undefined;
      setCursor(undefined);
    };
    const interrupt = () => {
      if (!press.current) return;
      end();
      editor.cancel();
    };
    /** Only matters with a tool. */
    const aim = (event: PointerEvent) => {
      const { mode, view } = editor.getState();
      const point = toPlan(view, at(event));
      const freely = event.altKey;
      if (mode.kind === "drawing") editor.aimWall(point, { freely });
      if (mode.kind === "placing") editor.aimOpening(point, { freely });
      if (mode.kind !== "splitting") return;
      const under = gripAt(event.target)?.grip;
      editor.aimCut(under?.kind === "wall" ? under.id : undefined, point, { freely });
    };
    return {
      interrupt,
      onPointerDown(event: PointerEvent<SVGSVGElement>) {
        if (press.current || event.button > 1) return;
        const { mode } = editor.getState();
        if ((mode.kind === "splitting" || mode.kind === "drawing" || mode.kind === "placing") && event.button === 0) {
          aim(event);
          if (mode.kind === "splitting") editor.cut();
          else if (mode.kind === "placing") editor.placeOpening();
          else editor.placeEnd();
          aim(event);
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        // Clicking elsewhere closes an open field without applying it.
        if (mode.kind === "sizing") editor.cancel();
        editor.finishTyping();
        const held = event.button === 0 ? gripAt(event.target) : undefined;
        const opening = event.button === 0 ? openingAt(event.target) : undefined;
        if (held?.grip.kind === "wall") editor.select([held.grip.id]);
        if (opening !== undefined) editor.selectOpening(opening);
        press.current = {
          pointer: event.pointerId,
          start: at(event),
          last: at(event),
          grip: held?.grip,
          opening,
          size: event.button === 0 ? sizeAt(event.target) : undefined,
          name: event.button === 0 ? nameAt(event.target) : undefined,
          cursor: held?.cursor ?? "grabbing",
          moving: false,
        };
      },
      onPointerMove(event: PointerEvent<SVGSVGElement>) {
        const current = press.current;
        if (!current) return aim(event);
        if (current.pointer !== event.pointerId || current.opening !== undefined) return;
        const { grip, start, last } = current;
        const now = at(event);
        const { view } = editor.getState();
        if (!current.moving) {
          if (distance(now, start) < DRAG_STARTS) return;
          if (grip) editor.grab(grip, toPlan(view, start));
          setCursor(current.cursor);
        }
        press.current = { ...current, last: now, moving: true };
        if (grip) editor.dragTo(toPlan(view, now), { freely: event.altKey });
        else editor.look((from) => pan(from, { x: now.x - last.x, y: now.y - last.y }));
      },
      onPointerUp(event: PointerEvent<SVGSVGElement>) {
        const current = press.current;
        if (current?.pointer !== event.pointerId) return;
        if (current.grip && !isInsideWindow(at(event))) return interrupt();
        end();
        if (current.moving) editor.drop();
        else if (current.size) editor.openSize(current.size, toPlan(editor.getState().view, current.start));
        else if (current.name) editor.openName(current.name);
        else if (!current.grip && current.opening === undefined && event.button === 0) editor.select([]);
      },
      // Also follows a normal release, when nothing is held any more.
      onLostPointerCapture: interrupt,
    };
  }, [editor]);

  const { interrupt, ...pointerHandlers } = handlers;
  useEffect(() => {
    window.addEventListener("blur", interrupt);
    return () => window.removeEventListener("blur", interrupt);
  }, [interrupt]);

  return { cursor, handlers: pointerHandlers };
}
