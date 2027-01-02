// The only entry to the core for the rest of Archi. Homes are read here and changed through a Session.
export type { Capability, Refusal } from "./commands/command";
export {
  type Call,
  type CommandInfo,
  type CommandName,
  type CommandResult,
  type InputOf,
  call,
  capabilityOf,
  listCommands,
} from "./commands/registry";
export { FLOOR_LIMITS, type Floor, type Home, findFloor, floorName, floorOf, floorsChanged, homeArea, homeOf, liesAt, nearestFloor, rankOf, sameHome, usualNameOf } from "./home/home";
export { type Gap, type Part, copyOutside, gapTo, outsideFaces, partsApart } from "./home/outside";
export { type TooTall, newTooTall, tooTallIn } from "./home/too-tall";
export { type Reading, readProject, writeProject } from "./format";
export { formatArea, formatHeight, formatLength, readAngle, readHeight, readLength } from "./units";
export { type Computed, computed } from "./plan/computed";
export { type Covering, coveringsIn, newCoverings } from "./plan/coverings";
export { FURNITURE_BY_ROOM, PIECE_KINDS, type PieceKind, type PieceKindInfo, type PieceSize } from "./plan/kinds";
export type { Corner, Door, DoorType, FloorStep, Level, NamedRoom, Opening, Piece, Plan, Reference, Shape, Side, StepHost, Wall, WallKind, Ways, Window, WindowType } from "./plan/model";
export { ID_PATTERN, LIMITS, THICKNESS, USUAL_SIZES, USUAL_STEP, cornerOf, directionOf, distanceAlong, endsOf, isFree, otherEnd, reach, samePlan, wallOf, wallsAt, waysOf } from "./plan/model";
export { type Space, edgesOf, faceAt, freeSpaces, insideAt, nearestPlace, spaceOf } from "./plan/openings";
export { type PlacedLevel, type StepPart, besideLine, ceilingAbove, levelAt, levelsIn, partsOfStep } from "./plan/levels";
export { type Standing, aboveFloorOf, besideOpening, underPiece } from "./plan/standing";
export { type Line, directionOfLine, drawnProblem, linesOf, placeOnStep } from "./plan/steps";
export { type Angle, type Joint, type Outline, angleAt, angleBeside } from "./plan/outlines";
export { angleFacing, boxOf, calledPiece, directionsOf, distanceToWall, nearestPlaceFor, normalAngle, overlap, roomAround, wallUnder } from "./plan/pieces";
export { DEFAULT_ROOM_NAME, type Face, type Room } from "./plan/rooms";
export { REASONS } from "./plan/rules";
export { type Point, add, contains, cross, distance, distanceToSegment, dot, meet, rightOf, scale, subtract, surrounds, unit } from "./plan/vector";
export type { Agent, History, Origin, Step } from "./session/history";
export { type Answer, type FloorSession, Session, type Transaction, type UndoAnswer } from "./session/session";
