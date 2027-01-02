// What the user is typing or aiming at, after an assistant has changed the plan: the same, checked on the new plan.
// See "Typing while a change arrives" in data-model.md of the MCP server.
import { type Plan, type Point, type FloorSession, type Session, computed, distance, levelAt, surrounds } from "../core";
import { aimWall, startDrawing } from "./drawing";
import { typeFloorSetting } from "./floors";
import { typeLevelSetting } from "./levels";
import { type Naming, type Sizing, aimCut, faceOf, openSize, toCentimetres, typeSize, typeThickness } from "./modes";
import { type OpeningSizing, aimOpening, openOpeningSize, startPlacing, typeOpeningSize, typeSetting } from "./openings";
import { type PieceSizing, aimPiece, openPieceSize, startFurnishing, typePieceSetting, typePieceSize } from "./pieces";
import { type Places, wallNear } from "./snapping";
import { canEnter } from "./solid/walking";
import { type ChosenStep, type StepSizing, aimStep, openStepSize, startStep, typeStepSize } from "./steps";
import type { Mode } from "./store";

const IDLE: Mode = { kind: "idle" };

/** One millimetre. */
const UNDER = 1;

interface Change {
  /** Has the new plan. */
  readonly session: FloorSession;
  /** Has all the floors. */
  readonly home: Session;
  readonly before: Plan;
  /** Walls, openings and pieces that aren't there any more, even if others have their ids now. */
  readonly gone: readonly string[];
  /** The selected step and level, if they are still there. */
  readonly step: ChosenStep | undefined;
  readonly level: Point | undefined;
  /** In millimetres: of snapping, of corners and walls when drawing, of walls when placing, and of walls behind a piece. */
  readonly reach: { readonly within: number; readonly touching: number; readonly placing: number; readonly turning: number; readonly elsewhere?: Places | undefined };
}

/** Changes wait for the end of gestures, so these don't come here. If one did, it would end. */
export function carryOn(mode: Mode, change: Change): Mode {
  const { session, gone, reach } = change;
  const { plan } = session;
  switch (mode.kind) {
    case "sizing":
      return gone.includes(mode.size.wall) ? IDLE : (resize(mode, change) ?? IDLE);
    case "opening-size":
      return gone.includes(mode.opening) ? IDLE : (resizeOpening(mode, change) ?? IDLE);
    case "thickness":
      return gone.includes(mode.wall) || !plan.walls.has(mode.wall) ? IDLE : typeThickness(session, mode.wall, mode.text);
    case "opening-setting":
      return gone.includes(mode.opening) || !plan.openings.has(mode.opening) ? IDLE : typeSetting(session, mode.opening, mode.setting, mode.text);
    case "piece-size":
      return gone.includes(mode.piece) ? IDLE : (resizePiece(mode, change) ?? IDLE);
    case "piece-setting":
      return gone.includes(mode.piece) || !plan.pieces.has(mode.piece) ? IDLE : typePieceSetting(session, mode.piece, mode.setting, mode.text);
    case "step-size":
      return resizeStep(mode, change) ?? IDLE;
    case "level-setting":
      // A ceiling that follows that of the floor again has no field any more.
      return change.level && (mode.setting === "height" || levelAt(session.plan, change.level)?.ceiling !== undefined) ? typeLevelSetting(session, change.level, mode.setting, mode.text) : IDLE;
    // Its floor is still there: otherwise, another one is shown now, and nothing is being typed any more.
    case "floor-setting":
      return typeFloorSetting(change.home, mode.floor, mode.setting, mode.text);
    case "naming":
      return rename(mode, change) ?? IDLE;
    case "drawing": {
      const ready = startDrawing(mode.wallKind);
      return mode.pointer && !mode.start ? aimWall(session, ready, mode.pointer, reach) : ready;
    }
    case "drawing-step":
      return mode.pointer && mode.points.length === 0 ? aimStep(session, startStep(), mode.pointer, reach) : startStep();
    case "placing": {
      const ready = startPlacing(mode.openingKind);
      return mode.pointer ? aimOpening(session, ready, mode.pointer, { within: reach.within, touching: reach.placing }) : ready;
    }
    case "furnishing":
      return mode.pointer ? aimPiece(session, mode, mode.pointer, reach) : startFurnishing(mode.pieceKind, mode.size);
    case "entering":
      return mode.at && canEnter(plan, mode.at) ? mode : { kind: "entering" };
    case "splitting":
      return mode.pointer ? aimCut(session, wallNear(plan, mode.pointer, UNDER)?.wall, mode.pointer, reach.within) : mode;
    default:
      return IDLE;
  }
}

// In these five, a text that nobody has changed follows the plan. Applying it would otherwise bring the old value back.

function resize(mode: Sizing, { session }: Change): Sizing | undefined {
  const face = faceOf(session.plan, mode.size);
  if (!face) return undefined;
  const { text, length, moves, keepAngles, at } = mode;
  const opened = openSize(session.plan, face, at);
  return typeSize(session, opened, { text: text === toCentimetres(length) ? opened.text : text, moves, keepAngles });
}

function resizeOpening(mode: OpeningSizing, { session, before }: Change): OpeningSizing | undefined {
  const { opening, part, at, text, moves } = mode;
  const opened = openOpeningSize(session.plan, opening, part, at);
  const isSame = text === openOpeningSize(before, opening, part, at)?.text;
  return opened && typeOpeningSize(session, opened, { text: isSame ? opened.text : text, moves });
}

function resizePiece({ piece, part, text }: PieceSizing, { session, before }: Change): PieceSizing | undefined {
  const opened = openPieceSize(session.plan, piece, part);
  const isSame = text === openPieceSize(before, piece, part)?.text;
  return opened && typePieceSize(session, opened, isSame ? opened.text : text);
}

function resizeStep({ step, line, side, part, text }: StepSizing, { session, before, step: chosen }: Change): StepSizing | undefined {
  // Another line may have its number now.
  if (chosen?.id !== step || chosen.line !== line) return undefined;
  const opened = openStepSize(session.plan, chosen, { side, part });
  const isSame = text === openStepSize(before, chosen, { side, part })?.text;
  return opened && typeStepSize(session, opened, isSame ? opened.text : text);
}

function rename(mode: Naming, { session, before }: Change): Naming | undefined {
  const roomAt = (plan: Plan) => computed(plan).rooms.find(({ outline }) => surrounds(outline, mode.at));
  const was = roomAt(before);
  // A new wall may be exactly there. The name then goes to the nearest part of the same room.
  const [part] = computed(session.plan)
    .rooms.filter(({ labelAt }) => was && surrounds(was.outline, labelAt))
    .toSorted((a, b) => distance(a.labelAt, mode.at) - distance(b.labelAt, mode.at));
  const same = roomAt(session.plan);
  const room = same ?? part;
  if (!room) return undefined;
  return { ...mode, at: same ? mode.at : room.labelAt, text: mode.text === (was?.name ?? "") ? (room.name ?? "") : mode.text };
}
