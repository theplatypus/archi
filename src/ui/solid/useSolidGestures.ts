// Turning, moving and zooming in 3D with the mouse, the trackpad and the keyboard. See contracts/editor.md of the 3D view.
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useMemo, useState } from "react";
import { type Point, distance } from "../../core";
import { type Arrow, alongLine, arrowAt } from "../../editor/solid/arrows";
import { floorAt, thingAt } from "../../editor/solid/looking";
import { type Outside, lookedAround, movedBy, rotated, toScreen, turnedBy, zoomedTo } from "../../editor/solid/viewpoint";
import type { Inside } from "../../editor/solid/walking";
import { placeOn } from "../canvas/placeOn";
import { useEditor } from "../useEditor";
import { arrowsIn, pulledAt } from "./arrows-on-screen";
import { type Picture, cameraIn, sightIn } from "./picture";

/** Below this many pixels, a press is a click. */
const DRAG_STARTS = 3;
/** A mouse wheel moves by large steps straight down or up. A trackpad doesn't. */
const WHEEL_STEP = 40;
const ZOOM_STEP = 1.25;
/** In degrees and pixels for each second that a key is held. */
const SPEED = { turn: 80, tilt: 50, move: 500 };
/** Inside, in degrees and millimetres for each second, and for each pixel of a drag and of the wheel. */
const WALK = { turn: 90, ahead: 1_800, aside: 1_400, dragged: 8, wheel: 5 };
/** Seconds: what a short press does at least, and the most that one image goes on by. */
const SHORTEST = 0.05;
const LONGEST = 0.05;

interface Press {
  readonly pointer: number;
  readonly start: Point;
  readonly from: Outside;
  readonly inside: Inside | undefined;
  /** Where the pointer was last. */
  readonly last: Point;
  /** Whether letting go without a movement selects what is there. */
  readonly clicks: boolean;
  /** Instead of turning. */
  readonly moves: boolean;
  readonly moving: boolean;
}

/** An arrow that is held, where it was, and how far along it the pointer began. The viewpoint stays until it is let go. */
interface Pull {
  readonly pointer: number;
  readonly start: Point;
  readonly arrow: Arrow;
  readonly from: number;
  /** Pixels for each millimetre where the piece is. */
  readonly scale: number;
  readonly moving: boolean;
}

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

export function useSolidGestures(holder: RefObject<HTMLDivElement | null>, picture: Picture | undefined) {
  const editor = useEditor();
  const [cursor, setCursor] = useState<string>();

  const { handlers, wheel, letGo } = useMemo(() => {
    let press: Press | undefined;
    let pull: Pull | undefined;
    const end = () => {
      press = undefined;
      if (pull) editor.cancel();
      pull = undefined;
      pulledAt.delete(editor);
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

    /** Chooses where to stand. */
    const aim = (at: Point) => {
      const state = editor.getState();
      const camera = cameraIn(state);
      picture?.point({ pointer: at });
      editor.aimInside(camera && floorAt(state.plan, camera, at));
      const { mode } = editor.getState();
      setCursor(mode.kind === "entering" && mode.at ? "pointer" : "not-allowed");
    };

    /** Takes the arrow there, if any. */
    const take = (pointer: number, at: Point): boolean => {
      const arrow = arrowAt(arrowsIn(editor), at);
      const camera = cameraIn(editor.getState());
      const from = arrow && camera && alongLine(camera, at, arrow.through, arrow.direction);
      if (!arrow || !camera || from === undefined) return false;
      pull = { pointer, start: at, arrow, from, scale: camera.focal / toScreen(camera, arrow.through).far, moving: false };
      setCursor("grabbing");
      return true;
    };
    const follow = (given: Pull, at: Point, freely: boolean) => {
      const { arrow, from, scale } = given;
      if (!given.moving) {
        if (distance(at, given.start) < DRAG_STARTS) return;
        editor.grabArrow(arrow.axis);
        pull = { ...given, moving: true };
      }
      pulledAt.set(editor, at);
      const camera = cameraIn(editor.getState());
      const by = camera && alongLine(camera, at, arrow.through, arrow.direction);
      if (by !== undefined) editor.pull((by - from) * arrow.way, scale, { freely });
    };

    const held = new Set<string>();
    let isAside = false;
    let frame = 0;
    let last = 0;
    const go = (seconds: number) => {
      const on = (key: string) => (held.has(key) ? seconds : 0);
      const [x, y] = [on("ArrowRight") - on("ArrowLeft"), on("ArrowUp") - on("ArrowDown")];
      if (editor.getState().inside) {
        editor.walk(y * WALK.ahead, isAside ? x * WALK.aside : 0);
        if (!isAside && x !== 0) editor.lookAround((inside) => ({ ...inside, turn: inside.turn + x * WALK.turn }));
        return;
      }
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
        if (pull) return;
        picture?.land();
        if (editor.getState().inside) return editor.walk(-event.deltaY * WALK.wheel, event.deltaX * WALK.wheel);
        const isPinch = event.ctrlKey || event.metaKey;
        if (isPinch || (Math.abs(event.deltaY) >= WHEEL_STEP && event.deltaX === 0)) {
          const factor = Math.exp(-event.deltaY * (isPinch ? 0.01 : 0.002));
          const at = placeOn(event);
          editor.lookFrom((outside, home, size) => zoomedTo(outside, outside.scale * factor, size, home, at));
        } else editor.lookFrom((outside, home) => movedBy(outside, { x: -event.deltaX, y: -event.deltaY }, home));
      },
      handlers: {
        onPointerDown(event: PointerEvent<HTMLDivElement>) {
          if (press || pull || event.button > 2) return;
          picture?.land();
          event.currentTarget.setPointerCapture(event.pointerId);
          editor.finishTyping();
          if (event.button === 0 && !event.shiftKey && take(event.pointerId, placeOn(event))) return;
          const { outside, inside, mode } = editor.getState();
          const start = placeOn(event);
          if (mode.kind === "entering") {
            aim(start);
            editor.goInside();
            return;
          }
          if (!outside) return;
          press = { pointer: event.pointerId, start, last: start, from: outside, inside, clicks: event.button === 0 && !event.shiftKey, moves: event.button > 0 || event.shiftKey, moving: false };
        },
        onPointerMove(event: PointerEvent<HTMLDivElement>) {
          const now = placeOn(event);
          if (pull) {
            if (pull.pointer === event.pointerId) follow(pull, now, event.altKey);
            return;
          }
          if (editor.getState().mode.kind === "entering") return aim(now);
          if (!press) {
            const arrow = arrowAt(arrowsIn(editor), now);
            picture?.point({ arrow: arrow?.axis });
            setCursor(arrow ? "grab" : thingUnder(now) ? "pointer" : undefined);
            return;
          }
          if (press.pointer !== event.pointerId) return;
          const { start, from, moves } = press;
          if (!press.moving) {
            if (distance(now, start) < DRAG_STARTS) return;
            setCursor("grabbing");
            press = { ...press, moving: true };
          }
          const by = { x: now.x - start.x, y: now.y - start.y };
          const { preferences, inside } = editor.getState();
          const { turning } = preferences;
          const { inside: wasInside, last: was } = press;
          press = { ...press, last: now };
          if (inside && wasInside) {
            if (moves) editor.walk((now.y - was.y) * WALK.dragged, (was.x - now.x) * WALK.dragged);
            else editor.lookAround(({ at }) => ({ ...lookedAround(wasInside, by, turning), at }));
            return;
          }
          // Inside ended or began during the drag.
          if (inside || wasInside) return;
          editor.lookFrom((_, home) => (moves ? movedBy(from, by, home) : turnedBy(from, by, turning, home)));
        },
        onPointerUp(event: PointerEvent<HTMLDivElement>) {
          if (pull?.pointer === event.pointerId) {
            if (pull.moving) editor.drop();
            end();
          }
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
            if (pull) return;
            picture?.land();
            isAside = event.shiftKey;
            if (held.has(event.key)) return;
            held.add(event.key);
            if (frame !== 0) return;
            go(SHORTEST);
            last = performance.now();
            frame = requestAnimationFrame(goOn);
          } else if (pull) return;
          else if (event.key === "+" || event.key === "=") zoom(ZOOM_STEP);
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
