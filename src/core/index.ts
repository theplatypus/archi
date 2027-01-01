// The only entry to the core for the rest of Archi. Plans are read here and changed through a Session.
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
export { type Reading, readProject, writeProject } from "./format";
export { formatArea, formatLength, readAngle, readLength } from "./units";
export { type Computed, computed } from "./plan/computed";
export { type Covering, coveringsIn, newCoverings } from "./plan/coverings";
export { FURNITURE_BY_ROOM, PIECE_KINDS, type PieceKind, type PieceKindInfo, type PieceSize } from "./plan/kinds";
export type { Corner, Door, DoorType, NamedRoom, Opening, Piece, Plan, Reference, Shape, Side, Wall, WallKind, Ways, Window, WindowType } from "./plan/model";
export { LIMITS, THICKNESS, USUAL_SIZES, cornerOf, directionOf, distanceAlong, endsOf, isFree, otherEnd, reach, samePlan, wallOf, wallsAt, waysOf } from "./plan/model";
export { type Space, edgesOf, faceAt, freeSpaces, insideAt, nearestPlace, spaceOf } from "./plan/openings";
export { type Angle, type Joint, type Outline, angleAt, angleBeside } from "./plan/outlines";
export { angleFacing, boxOf, calledPiece, directionsOf, distanceToWall, nearestPlaceFor, normalAngle, overlap, roomAround, wallUnder } from "./plan/pieces";
export { DEFAULT_ROOM_NAME, type Face, type Room } from "./plan/rooms";
export { REASONS } from "./plan/rules";
export { type Point, add, contains, cross, distance, dot, meet, rightOf, scale, subtract, surrounds, unit } from "./plan/vector";
export type { Agent, History, Origin, Step } from "./session/history";
export { type Answer, Session, type Transaction, type UndoAnswer } from "./session/session";
