import { z } from "zod";
import { type Floor, type Home, findFloor, floorName, homeArea, liesAt } from "../home/home";
import { tooTallIn } from "../home/too-tall";
import { computed } from "../plan/computed";
import { coveringsIn } from "../plan/coverings";
import { PIECE_KINDS, pieceKinds } from "../plan/kinds";
import type { Opening, Piece, Plan } from "../plan/model";
import { edgesOf, freeSpaces, spaceOf } from "../plan/openings";
import { roomAround } from "../plan/pieces";
import { DEFAULT_ROOM_NAME, type Face } from "../plan/rooms";
import { defineHomeCommand, id, unknownFloor } from "./command";

const round = (value: number, step: number) => Math.round(value / step) * step + 0;
const squareMetres = (area: number) => Number((area / 1e6).toFixed(2));

const describeFace = (face: Face) => ({
  wall: face.wall,
  side: face.side,
  from: face.from,
  to: face.to,
  length: round(face.length, 0.01),
});

/** With the distance to its neighbour on the side of the start of the wall, and on the side of its end. */
function describeOpening(plan: Plan, opening: Opening) {
  const { from, to } = edgesOf(opening);
  const space = spaceOf(plan, opening.id) ?? { from, to };
  const { bottom, ...others } = opening;
  // Most doors stand on the floor, which needs no words.
  const height = opening.kind === "window" || bottom !== 0 ? { aboveFloor: bottom } : {};
  return { ...others, ...height, before: round(from - space.from, 0.01), after: round(space.to - to, 0.01) };
}

/** With the name of its room, or without one outside. */
function describePiece(plan: Plan, piece: Piece) {
  const room = roomAround(plan, piece);
  return { ...piece, ...(room ? { room: room.name ?? DEFAULT_ROOM_NAME } : {}) };
}

/** Sizes are pairs of width and depth, with the first choice first. */
const describedKinds = pieceKinds.map((kind) => {
  const { sizes, first, height, aboveFloor } = PIECE_KINDS[kind];
  const others = sizes.filter(([width, depth]) => width !== first[0] || depth !== first[1]);
  return { kind, sizes: [first, ...others].map(([width, depth]) => [width, depth]), height, aboveFloor };
});

function describeContent({ plan, ceiling }: Floor) {
  const { rooms, outside } = computed(plan);
  return {
    corners: [...plan.corners.values()].map((corner) => ({ ...corner })),
    walls: [...plan.walls.values()].map((wall) => ({ ...wall })),
    openings: [...plan.openings.values()].map((opening) => describeOpening(plan, opening)),
    freeSpaces: [...plan.walls.keys()].flatMap((wall) =>
      freeSpaces(plan, wall).map(({ from, to }) => ({ wall, from: round(from, 0.01), to: round(to, 0.01) })),
    ),
    pieces: [...plan.pieces.values()].map((piece) => describePiece(plan, piece)),
    coverings: coveringsIn(plan).map((covering) => ({ ...covering })),
    tooTall: tooTallIn({ plan, ceiling }).map((found) => ({ ...found })),
    rooms: rooms.map((room) => ({
      name: room.name ?? DEFAULT_ROOM_NAME,
      area: squareMetres(room.area),
      inside: { x: round(room.labelAt.x, 1), y: round(room.labelAt.y, 1) },
      sizes: room.faces.map(describeFace),
    })),
    outsideSizes: outside.flat().map(describeFace),
  };
}

const describeFloor = (home: Home, { id: floor, ceiling, thickness, plan }: Floor) => ({
  id: floor,
  name: floorName(home, floor),
  isGround: floor === home.ground,
  liesAt: liesAt(home, floor),
  ceiling,
  thickness,
  totalArea: squareMetres(computed(plan).totalArea),
});

/** All floors with everything on them, or only one of them so. */
export const describe = (home: Home, only?: string) => ({
  unit: "mm" as const,
  floors: home.floors.map((floor) => ({ ...describeFloor(home, floor), ...(only === undefined || only === floor.id ? describeContent(floor) : {}) })),
  totalArea: squareMetres(homeArea(home)),
  pieceKinds: describedKinds,
});

export const describePlan = defineHomeCommand({
  name: "describe-plan",
  title: "Describe plan",
  description:
    "Reads the whole home: its floors, from the lowest to the highest. liesAt tells how high a floor lies above the ground floor, or below it with a minus, ceiling is the height " +
    "of its ceiling above it, and thickness what is between its ceiling and the floor above. totalArea is the area of a floor, and outside the list that of the home. " +
    "With floor, only that floor is given in full, which makes the answer much shorter in a large home. x and y are the same on all floors, so the same point is exactly above or below. " +
    "Ids of corners, walls, openings and pieces are unique on their floor only. Each floor has its corners, walls, doors, windows and plain openings, furniture, rooms with their area in square metres, and the size of every wall face " +
    "seen from each room and from outside. Lengths and positions are in millimetres. x grows to the right and y " +
    "grows downwards. A wall's left and right are those of someone facing from its start to its end. A corner with " +
    "attachedTo sits along that wall. The place of an opening, called at, goes from the start of its wall to the middle of the opening. aboveFloor is the height of its lower edge, and a door or plain opening without it starts at the floor. before and after " +
    "are its distances to its neighbours, a corner, a wall or another opening, towards the start and the end of the wall. " +
    "type tells how a door or a window opens. single has one leaf, hinged at the end of the wall that hinges names. double has two leaves. " +
    "sliding slides towards the end that hinges names. tilting tilts at the top, and fixed doesn't open: both are for windows only. opensTo is the " +
    "side of the wall it opens to, left or right, and alsoTilts tells that a single or double window tilts too. hinges only counts for single and sliding, " +
    "opensTo for all but fixed, and alsoTilts for single and double windows: otherwise they are kept for later. The sizes of a room " +
    "name each wall around it and the side of that wall that faces the room. So a door or a window opens into a room when its opensTo is that side. " +
    "freeSpaces lists where openings can still go on each wall. " +
    "pieces lists the furniture: x and y are the middle of a piece, and at an angle of 0 its back is towards the top of the plan. The angle " +
    "is in degrees and grows when the piece turns to the right. room is the name of the room it is in. coverings lists the pieces in front of an " +
    "opening at the same height, which is only a warning, and tooTall what goes higher than the ceiling of its room, which is only a warning too. pieceKinds lists the kinds that place-piece accepts, with their usual sizes as " +
    "width and depth, the first choice first. The point called inside is always in its room. Changes nothing.",
  capability: "read",
  input: z.strictObject({ floor: id.optional().describe("The id of the floor to give in full, and the others in a few words. All of them in full without it.") }),
  runOnHome: (home, { floor }) => (floor !== undefined && !findFloor(home, floor) ? unknownFloor(floor) : { home, data: describe(home, floor) }),
});
