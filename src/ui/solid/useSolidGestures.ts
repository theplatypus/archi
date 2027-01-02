// Turning, moving and zooming in 3D with the mouse, the trackpad and the keyboard. See contracts/editor.md of the 3D view.
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useMemo, useState } from "react";
import { type Point, distance } from "../../core";
import { thingAt } from "../../editor/solid/looking";
import { type Outside, movedBy, rotated, turnedBy, zoomedTo } from "../../editor/solid/viewpoint";
import { placeOn } from "../canvas/placeOn";
import { useEditor } from "../useEditor";
import { type Picture, sightIn } from "./picture";

/** Below this many pixels, a press is a click. */
const DRAG_STARTS = 3;
/** A mouse wheel moves by large steps straight down or up. A trackpad doesn't. */
const WHEEL_STEP = 40;
const ZOOM_STEP = 1.25;
/** In degrees and pixels for each second that a key is held. */
const SPEED = { turn: 80, tilt: 50, move: 500 };
/** Seconds: what a short press does at least, and the most that one image goes on by. */
const SHORTEST = 0.05;
const LONGEST = 0.05;

interface Press {
  readonly pointer: number;
  readonly start: Point;
  readonly from: Outside;
  /** Whether letting go without a movement selects what is there. */
  readonly clicks: boolean;
  /** Instead of turning. */
  readonly moves: boolean;
  readonly moving: boolean;
}

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

export function useSolidGestures(holder: RefObject<HTMLDivElement | null>, picture: Picture | undefined) {
  const editor = useEditor();
  const [cursor, setCursor] = useState<string>();

  const { handlers, wheel, letGo } = useMemo(() => {
    let press: Press | undefined;
    const end = () => {
      press = undefined;
      setCursor(undefined);
    };

    const thingUnder = (at: Point) => {
      const sight = picture && sightIn(editor, picture.progress());
      return sight && thingAt(sight, at);
    };
    const select = (at: Point) => {
      const thing = thingUnder(at);
      if (thing?.kind === "opening") editor.selectOpening(thing.id);
      else if (thing?.kind === "piece") editor.selectPiece(thing.id);
      else editor.select(thing ? [thing.id] : []);
    };

    const held = new Set<string>();
    let isAside = false;
    let frame = 0;
    let last = 0;
    const go = (seconds: number) => {
      const on = (key: string) => (held.has(key) ? seconds : 0);
      const [x, y] = [on("ArrowRight") - on("ArrowLeft"), on("ArrowUp") - on("ArrowDown")];
      editor.lookFrom((outside, home) =>
        isAside ? movedBy(outside, { x: -x * SPEED.move, y: y * SPEED.move }, home) : rotated(outside, { turn: -x * SPEED.turn, tilt: y * SPEED.tilt }, home),
      );
    };
    const goOn = (now: number) => {
      go(Math.min(LONGEST, (now - last) / 1_000));
      last = now;
      frame = requestAnimationFrame(goOn);
    };
    const stopKeys = () => {
      held.clear();
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const zoom = (factor: number) => editor.lookFrom((outside, home, size) => zoomedTo(outside, outside.scale * factor, size, home));

    return {
      letGo: () => {
        end();
        stopKeys();
      },
      wheel: (event: WheelEvent) => {
        event.preventDefault();
        picture?.land();
        const isPinch = event.ctrlKey || event.metaKey;
        if (isPinch || (Math.abs(event.deltaY) >= WHEEL_STEP && event.deltaX === 0)) {
          const factor = Math.exp(-event.deltaY * (isPinch ? 0.01 : 0.002));
          const at = placeOn(event);
          editor.lookFrom((outside, home, size) => zoomedTo(outside, outside.scale * factor, size, home, at));
        } else editor.lookFrom((outside, home) => movedBy(outside, { x: -event.deltaX, y: -event.deltaY }, home));
      },
      handlers: {
        onPointerDown(event: PointerEvent<HTMLDivElement>) {
          if (press || event.button > 2) return;
          picture?.land();
          event.currentTarget.setPointerCapture(event.pointerId);
          editor.finishTyping();
          const { outside } = editor.getState();
          if (!outside) return;
          press = { pointer: event.pointerId, start: placeOn(event), from: outside, clicks: event.button === 0 && !event.shiftKey, moves: event.button > 0 || event.shiftKey, moving: false };
        },
        onPointerMove(event: PointerEvent<HTMLDivElement>) {
          const now = placeOn(event);
          if (!press) return setCursor(thingUnder(now) ? "pointer" : undefined);
          if (press.pointer !== event.pointerId) return;
          const { start, from, moves } = press;
          if (!press.moving) {
            if (distance(now, start) < DRAG_STARTS) return;
            setCursor("grabbing");
            press = { ...press, moving: true };
          }
          const by = { x: now.x - start.x, y: now.y - start.y };
          const { turning } = editor.getState().preferences;
          editor.lookFrom((_, home) => (moves ? movedBy(from, by, home) : turnedBy(from, by, turning, home)));
        },
        onPointerUp(event: PointerEvent<HTMLDivElement>) {
          if (press?.pointer !== event.pointerId) return;
          const { start, clicks, moving } = press;
          end();
          if (clicks && !moving) select(start);
        },
        onLostPointerCapture: end,
        onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
        onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          if (event.key === "Shift") isAside = true;
          if (ARROWS.includes(event.key)) {
            event.preventDefault();
            picture?.land();
            isAside = event.shiftKey;
            if (held.has(event.key)) return;
            held.add(event.key);
            if (frame !== 0) return;
            go(SHORTEST);
            last = performance.now();
            frame = requestAnimationFrame(goOn);
          } else if (event.key === "+" || event.key === "=") zoom(ZOOM_STEP);
          else if (event.key === "-") zoom(1 / ZOOM_STEP);
        },
        onKeyUp(event: KeyboardEvent<HTMLDivElement>) {
          if (event.key === "Shift") isAside = false;
          held.delete(event.key);
          if (held.size === 0) stopKeys();
        },
        onBlur: stopKeys,
      },
    };
  }, [editor, picture]);

  useEffect(() => {
    const element = holder.current;
    // React listens to the wheel passively, which wouldn't let us keep the browser from zooming the page.
    element?.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("blur", letGo);
    return () => {
      letGo();
      element?.removeEventListener("wheel", wheel);
      window.removeEventListener("blur", letGo);
    };
  }, [holder, wheel, letGo]);

  return { cursor, handlers };
}
