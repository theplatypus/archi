// Pressing, dragging and letting go on the canvas. Decides what is held, and leaves the rest to the editor.
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { type Point, distance } from "../../core";
import type { SizeName } from "../../editor/modes";
import type { OpeningPart } from "../../editor/openings";
import { type PiecePart, piecesAt } from "../../editor/pieces";
import type { Held } from "../../editor/store";
import { pan, toPlan } from "../../editor/view";
import { useEditor } from "../useEditor";
import { openingSizeAt } from "./OpeningMarks";
import { pieceSizeAt } from "./PieceMarks";
import { nameAt } from "./RoomLabel";
import { sizeAt } from "./Sizes";

/** Below this many pixels, a press is a click. */
const DRAG_STARTS = 3;

interface Press {
  readonly pointer: number;
  readonly start: Point;
  readonly last: Point;
  /** What is under the pointer and can be dragged. Without it, the drag moves the view. */
  readonly grip: Held | undefined;
  /** Size under the pointer. A click opens it. */
  readonly size: SizeName | undefined;
  /** The same for a size of the selected opening. */
  readonly openingSize: OpeningPart | undefined;
  /** The same for a size of the selected piece. */
  readonly pieceSize: PiecePart | undefined;
  /** Room name under the pointer, by its place in the plan. A click opens it. */
  readonly name: Point | undefined;
  /** Whether the press is on the piece that was selected already. A click then selects the one below. */
  readonly isAgain: boolean;
  readonly cursor: string;
  readonly moving: boolean;
}

/** Attributes for an element that can be dragged. */
export const gripAttributes = ({ kind, id }: Held) => ({ "data-grip": kind, "data-id": id });

const KINDS: readonly string[] = ["wall", "corner", "opening", "start-edge", "end-edge", "piece", "turn", "left-side", "right-side", "back-side", "front-side"] satisfies Held["kind"][];
const isKind = (kind: string | undefined): kind is Held["kind"] => kind !== undefined && KINDS.includes(kind);

function gripAt(target: EventTarget): { grip: Held; cursor: string } | undefined {
  const element = target instanceof Element ? target.closest<SVGElement>("[data-grip]") : null;
  const { grip: kind, id } = element?.dataset ?? {};
  if (!element || !id || !isKind(kind)) return undefined;
  // These can go anywhere.
  const isFree = kind === "corner" || kind === "opening" || kind === "turn";
  return { grip: { kind, id }, cursor: isFree ? "grabbing" : getComputedStyle(element).cursor };
}

/** Whether a press goes to the furniture at that point, also when the name of a room is over it. */
const isOnFurniture = (target: EventTarget) => target instanceof Element && target.closest("[data-piece], [data-name-x]") !== null;

/** The canvas starts in the top left corner of the window. */
const at = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });

const isInside = ({ clientWidth, clientHeight }: Element, { x, y }: Point) => x >= 0 && y >= 0 && x < clientWidth && y < clientHeight;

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
      if (mode.kind === "furnishing") editor.aimPiece(point, { freely });
      if (mode.kind !== "splitting") return;
      const under = gripAt(event.target)?.grip;
      editor.aimCut(under?.kind === "wall" ? under.id : undefined, point, { freely });
    };
    return {
      interrupt,
      onPointerDown(event: PointerEvent<SVGSVGElement>) {
        if (press.current || event.button > 1) return;
        const { mode } = editor.getState();
        if ((mode.kind === "splitting" || mode.kind === "drawing" || mode.kind === "placing" || mode.kind === "furnishing") && event.button === 0) {
          aim(event);
          if (mode.kind === "splitting") editor.cut();
          else if (mode.kind === "placing") editor.placeOpening();
          else if (mode.kind === "furnishing") editor.placePiece();
          else editor.placeEnd();
          aim(event);
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        // Clicking elsewhere closes an open field without applying it.
        if (mode.kind === "sizing" || mode.kind === "opening-size" || mode.kind === "piece-size") editor.cancel();
        editor.finishTyping();
        const held = event.button === 0 ? gripAt(event.target) : undefined;
        if (held?.grip.kind === "wall") editor.select([held.grip.id]);
        if (held?.grip.kind === "opening") editor.selectOpening(held.grip.id);
        const { plan, view, piece: selected } = editor.getState();
        const place = toPlan(view, at(event));
        const pieces = event.button === 0 && isOnFurniture(event.target) ? piecesAt(plan, place) : [];
        if (pieces.length > 0) editor.selectPieceAt(place);
        const { piece } = editor.getState();
        press.current = {
          pointer: event.pointerId,
          start: at(event),
          last: at(event),
          grip: pieces.length > 0 && piece !== undefined ? { kind: "piece", id: piece } : held?.grip,
          size: event.button === 0 ? sizeAt(event.target) : undefined,
          openingSize: event.button === 0 ? openingSizeAt(event.target) : undefined,
          pieceSize: event.button === 0 ? pieceSizeAt(event.target) : undefined,
          name: event.button === 0 && pieces.length === 0 ? nameAt(event.target) : undefined,
          isAgain: pieces.some(({ id }) => id === selected),
          cursor: held?.cursor ?? "grabbing",
          moving: false,
        };
      },
      onPointerMove(event: PointerEvent<SVGSVGElement>) {
        const current = press.current;
        if (!current) return aim(event);
        if (current.pointer !== event.pointerId) return;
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
        if (current.grip && !isInside(event.currentTarget, at(event))) return interrupt();
        end();
        if (current.moving) editor.drop();
        else if (current.size) editor.openSize(current.size, toPlan(editor.getState().view, current.start));
        else if (current.openingSize) editor.openOpeningSize(current.openingSize, toPlan(editor.getState().view, current.start));
        else if (current.pieceSize) editor.openPieceSize(current.pieceSize);
        else if (current.name) editor.openName(current.name);
        else if (current.isAgain) editor.selectPieceBelow(toPlan(editor.getState().view, current.start));
        else if (!current.grip && event.button === 0) editor.select([]);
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
