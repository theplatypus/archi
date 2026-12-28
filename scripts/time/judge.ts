// What is right is decided from the walls and openings of the plan, never from what the agent says about it.
import { type Face, type Opening, type Plan, type Room, computed, cornerOf, directionOf, dot, subtract, wallOf } from "../../src/core";

/** What is wrong with the plan. Nothing when it is as asked. */
export type Judge = (plan: Plan) => readonly string[];

export const openings = (plan: Plan, kind: Opening["kind"]) => [...plan.openings.values()].filter((one) => one.kind === kind);

export const roomsOf = (plan: Plan, name: RegExp) => computed(plan).rooms.filter((room) => name.test(room.name ?? ""));

/** Whether the opening is in this face of its wall. */
function isIn(plan: Plan, opening: Opening, face: Face): boolean {
  if (face.wall !== opening.wall) return false;
  const wall = wallOf(plan, opening.wall);
  const [start, direction] = [cornerOf(plan, wall.start), directionOf(plan, wall)];
  const middle = { x: start.x + direction.x * opening.at, y: start.y + direction.y * opening.at };
  const along = dot(subtract(middle, face.start), face.direction);
  return along > 0 && along < face.length;
}

export const openingsOf = (plan: Plan, room: Room, kind: Opening["kind"]) =>
  openings(plan, kind).filter((opening) => room.faces.some((face) => isIn(plan, opening, face)));

const isOutside = (plan: Plan, opening: Opening) => computed(plan).outside.flat().some((face) => isIn(plan, opening, face));

/** Whether every room can be reached from every other one, without going outside. */
export function isConnected(plan: Plan): boolean {
  const { rooms } = computed(plan);
  const ways = [...openings(plan, "door"), ...openings(plan, "plain")].map((way) => rooms.filter((room) => room.faces.some((face) => isIn(plan, way, face))));
  const reached = new Set(rooms.slice(0, 1));
  for (let size = 0; size !== reached.size; ) {
    size = reached.size;
    for (const way of ways) if (way.some((room) => reached.has(room))) for (const room of way) reached.add(room);
  }
  return reached.size === rooms.length;
}

const when = (isWrong: boolean, words: string) => (isWrong ? [words] : []);

/** As for the ten conversations of the assistant feature, see its validation.md. */
export const layout: Judge = (plan) => {
  const [bedrooms, bathrooms] = [roomsOf(plan, /bed/i), roomsOf(plan, /bath/i)];
  return [
    ...when(bedrooms.length !== 2, `${bedrooms.length} bedrooms`),
    ...when(bathrooms.length !== 1, `${bathrooms.length} bathrooms`),
    ...when(bedrooms.some(({ area }) => area < 7e6), "a bedroom under 7 m²"),
    ...when(bathrooms.some(({ area }) => area < 2.5e6), "a bathroom under 2.5 m²"),
    ...when([...bedrooms, ...bathrooms].some((room) => openingsOf(plan, room, "door").length === 0), "a room without a door"),
    ...when(bedrooms.some((room) => !openingsOf(plan, room, "window").some((window) => isOutside(plan, window))), "a bedroom without an outside window"),
    ...when(!isConnected(plan), "a room that can't be reached"),
  ];
};

/** One more room, with a door to the rest. `area` in square metres, between the inside faces, within a tenth. */
export const room = (name: RegExp, area?: number): Judge => (plan) => {
  const found = roomsOf(plan, name);
  const [first] = found;
  return [
    ...when(found.length !== 1, `${found.length} rooms of that name`),
    ...when(computed(plan).rooms.length !== 2, `${computed(plan).rooms.length} rooms in all`),
    ...when(first !== undefined && openingsOf(plan, first, "door").length === 0, "no door"),
    ...when(first !== undefined && area !== undefined && Math.abs(first.area / 1e6 - area) > area / 10, `${((first?.area ?? 0) / 1e6).toFixed(1)} m²`),
    ...when(!isConnected(plan), "it can't be reached"),
  ];
};

export const holds = (isRight: (plan: Plan) => boolean): Judge => (plan) => when(!isRight(plan), "not as asked");
