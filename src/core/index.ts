// The only entry to the core for the rest of Archi. Plans are read here and changed through a Session.
export type { Capability, Refusal } from "./commands/command";
export {
  type Call,
  type CommandInfo,
  type CommandName,
  type CommandResult,
  type InputOf,
  call,
  listCommands,
} from "./commands/registry";
export { type Reading, readProject, writeProject } from "./format";
export { formatArea, formatLength, readLength } from "./units";
export { type Computed, computed } from "./plan/computed";
export type { Corner, NamedRoom, Plan, Reference, Shape, Wall, WallKind } from "./plan/model";
export { LIMITS, THICKNESS, cornerOf, directionOf, distanceAlong, endsOf, isFree, otherEnd, reach, samePlan, wallOf, wallsAt } from "./plan/model";
export { type Angle, type Joint, type Outline, angleAt, angleBeside } from "./plan/outlines";
export { DEFAULT_ROOM_NAME, type Face, type Room } from "./plan/rooms";
export { REASONS } from "./plan/rules";
export { type Point, add, cross, distance, dot, meet, rightOf, scale, subtract, unit } from "./plan/vector";
export type { History, Origin, Step } from "./session/history";
export { type Answer, Session, type Transaction } from "./session/session";
