// Room names follow their room through every edit. See research.md, section 5.
import { computed } from "./computed";
import type { NamedRoom, Plan } from "./model";
import type { Face, Room } from "./rooms";
import { surrounds } from "./vector";

/**
 * Finds each room again by the wall faces it still has, and moves its name's point when the room no longer contains
 * it. A name whose room is open keeps its point, and so returns when the room is closed again.
 */
export function keepNames(before: Plan, after: Plan): Plan {
  // A command that sets the names itself has the last word.
  if (after.rooms !== before.rooms || before.rooms.length === 0) return after;
  const was = computed(before).rooms;
  const now = computed(after).rooms;
  const next = sameRooms(was, now);
  const taken = new Set<Room>();
  const kept = new Map<NamedRoom, NamedRoom>();
  const lost: NamedRoom[] = [];
  for (const named of before.rooms) {
    const old = was.find((room) => surrounds(room.outline, named));
    const room = old && next.get(old);
    const place = room && [named, room.labelAt].find((at) => surrounds(room.outline, at));
    // A room that is turned inside out has no place for a name.
    if (!place || taken.has(room)) {
      lost.push(named);
      continue;
    }
    taken.add(room);
    kept.set(named, place === named ? named : { ...named, ...place });
  }
  // Rooms that opened, closed again, or became part of another one.
  for (const named of lost) {
    const room = now.find(({ outline }) => surrounds(outline, named));
    if (room && taken.has(room)) continue;
    if (room) taken.add(room);
    kept.set(named, named);
  }
  const rooms = before.rooms.flatMap((named) => kept.get(named) ?? []);
  const isSame = rooms.length === before.rooms.length && rooms.every((named, i) => named === before.rooms[i]);
  return isSame ? after : { ...after, rooms };
}

/**
 * Pairs old and new rooms, starting with those that share the most. A face that still has the same two ends can only
 * belong to the same room, so those count first. Length alone would let two rooms along one long wall trade places.
 * Rooms without a name are paired too, so that a name doesn't go next door.
 */
function sameRooms(was: readonly Room[], now: readonly Room[]): Map<Room, Room> {
  const read = (room: Room) => ({ room, faces: new Set(room.faces.map(nameOf)), lengths: lengthsOf(room) });
  const news = now.map(read);
  const pairs = was.map(read).flatMap((old) =>
    news.map(({ room, faces, lengths }) => ({
      old: old.room,
      room,
      same: [...old.faces].filter((face) => faces.has(face)).length,
      shared: sharedLength(old.lengths, lengths),
    })),
  );
  const found = new Map<Room, Room>();
  const taken = new Set<Room>();
  for (const { old, room, shared } of pairs.sort((a, b) => b.same - a.same || b.shared - a.shared)) {
    if (shared === 0 || found.has(old) || taken.has(room)) continue;
    found.set(old, room);
    taken.add(room);
  }
  return found;
}

const nameOf = ({ wall, side, from, to }: Face) => [wall, side, from, to].join(" ");

function lengthsOf({ faces }: Room): Map<string, number> {
  const lengths = new Map<string, number>();
  for (const { wall, side, length } of faces) {
    const face = `${wall} ${side}`;
    lengths.set(face, (lengths.get(face) ?? 0) + length);
  }
  return lengths;
}

const sharedLength = (a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>) =>
  [...a].reduce((sum, [face, length]) => sum + Math.min(length, b.get(face) ?? 0), 0);
