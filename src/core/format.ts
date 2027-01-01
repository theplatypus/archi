// The content of a project file. See contracts/project-file.md.
import { z } from "zod";
import { aboveFloor, alongWall, doorType, hinges, id, openingSize, opensTo, pieceHeight, pieceKind, pieceSize, position, windowType } from "./commands/command";
import { type Corner, LIMITS, type Opening, type Piece, type Plan, type Wall } from "./plan/model";
import { FLOOR_LIMITS, type Floor, type Home, findFloor } from "./home/home";
import { problemIn } from "./plan/rules";

const VERSION = 5;

const openingFields = { id, wall: id, at: alongWall, width: openingSize, height: openingSize };

const floorInFile = z.strictObject({
  id,
  name: z.exactOptional(z.string().min(1).max(FLOOR_LIMITS.name.max).refine((name) => name === name.trim())),
  ceiling: z.number().min(FLOOR_LIMITS.ceiling.min).max(FLOOR_LIMITS.ceiling.max),
  thickness: z.number().min(FLOOR_LIMITS.thickness.min).max(FLOOR_LIMITS.thickness.max),
  corners: z.array(z.strictObject({ id, x: position, y: position, attachedTo: z.exactOptional(id) })),
  walls: z.array(
    z.strictObject({
      id,
      start: id,
      end: id,
      kind: z.enum(["wall", "partition"]),
      thickness: z.number().min(LIMITS.thickness.min).max(LIMITS.thickness.max),
      reference: z.enum(["left", "right", "middle"]),
      locked: z.boolean(),
    }),
  ),
  openings: z.array(
    z.discriminatedUnion("kind", [
      z.strictObject({ ...openingFields, kind: z.literal("door"), type: doorType, hinges, opensTo }),
      z.strictObject({ ...openingFields, kind: z.literal("window"), aboveFloor, type: windowType, hinges, opensTo, alsoTilts: z.boolean() }),
      z.strictObject({ ...openingFields, kind: z.literal("plain") }),
    ]),
  ),
  pieces: z.array(
    z.strictObject({
      id,
      kind: pieceKind,
      name: z.exactOptional(z.string().min(1).max(LIMITS.pieceName.max)),
      x: position,
      y: position,
      angle: z.number().min(0).lt(360),
      width: pieceSize,
      depth: pieceSize,
      height: pieceHeight,
      aboveFloor,
    }),
  ),
  rooms: z.array(z.strictObject({ name: z.string().min(1).max(LIMITS.roomName.max), x: position, y: position })),
});

const projectFile = z.strictObject({
  format: z.literal("archi"),
  version: z.literal(VERSION),
  unit: z.literal("mm"),
  ground: id,
  floors: z.array(floorInFile).min(FLOOR_LIMITS.count.min).max(FLOOR_LIMITS.count.max),
});

/** One line for each corner, wall, opening, piece and room, so that two versions of a project are easy to compare. */
export function writeProject({ floors, ground }: Home): string {
  const parts = ['  "format": "archi"', `  "version": ${VERSION}`, '  "unit": "mm"', `  "ground": ${JSON.stringify(ground)}`, `  "floors": [\n${floors.map(writeFloor).join(",\n")}\n  ]`];
  return `{\n${parts.join(",\n")}\n}\n`;
}

function writeFloor({ id: floor, name: called, ceiling, thickness: between, plan }: Floor): string {
  const list = (name: string, items: readonly object[]) =>
    items.length === 0 ? `      "${name}": []` : `      "${name}": [\n${items.map((item) => `        ${oneLine(item)}`).join(",\n")}\n      ]`;
  const corners = [...plan.corners.values()].map(({ id, x, y, attachedTo }) => ({ id, x, y, attachedTo }));
  const walls = [...plan.walls.values()].map(({ id, start, end, kind, thickness, reference, locked }) => ({
    id,
    start,
    end,
    kind,
    thickness,
    reference,
    locked,
  }));
  const rooms = plan.rooms.map(({ name, x, y }) => ({ name, x, y }));
  const openings = [...plan.openings.values()].map(writeOpening);
  const pieces = [...plan.pieces.values()].map(({ id, kind, name, x, y, angle, width, depth, height, aboveFloor: above }) => ({
    id,
    kind,
    name,
    x,
    y,
    angle,
    width,
    depth,
    height,
    aboveFloor: above,
  }));
  const own = Object.entries({ id: floor, name: called, ceiling, thickness: between }).filter(([, value]) => value !== undefined);
  const parts = [
    ...own.map(([name, value]) => `      "${name}": ${JSON.stringify(value)}`),
    list("corners", corners),
    list("walls", walls),
    list("openings", openings),
    list("pieces", pieces),
    list("rooms", rooms),
  ];
  return `    {\n${parts.join(",\n")}\n    }`;
}

function writeOpening(opening: Opening): Opening {
  const { id, wall, at, width, height } = opening;
  switch (opening.kind) {
    case "door":
      return { id, wall, at, kind: opening.kind, width, height, type: opening.type, hinges: opening.hinges, opensTo: opening.opensTo };
    case "window": {
      const { kind, aboveFloor: above, type, hinges: hingesAt, opensTo: side, alsoTilts } = opening;
      return { id, wall, at, kind, width, height, aboveFloor: above, type, hinges: hingesAt, opensTo: side, alsoTilts };
    }
    case "plain":
      return { id, wall, at, kind: opening.kind, width, height };
  }
}

// Line breaks inside a text are written as \n, so the ones removed here only come from the layout.
const oneLine = (item: object) => JSON.stringify(item, null, 1).replaceAll(/\n\s*/g, " ");

export type Reading = { readonly home: Home } | { readonly problem: string };

/** Reads a project, or says why it can't. */
export function readProject(text: string): Reading {
  const content = parse(text);
  if (typeof content !== "object" || content === null || !("format" in content) || content.format !== "archi") {
    return { problem: "This file isn't an Archi project." };
  }
  if ("version" in content && typeof content.version === "number" && content.version !== VERSION) {
    return { problem: `This project uses format ${content.version}. This version of Archi opens format ${VERSION}.` };
  }
  const read = projectFile.safeParse(content);
  const home = read.success ? homeIn(read.data) : undefined;
  return home ? { home } : { problem: "This project is damaged and can't be opened." };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function homeIn({ floors: given, ground }: z.infer<typeof projectFile>): Home | undefined {
  const floors = given.flatMap(({ id: floor, name, ceiling, thickness, ...content }): Floor[] => {
    const plan = planOf(content);
    return plan ? [{ id: floor, ...(name === undefined ? {} : { name }), ceiling, thickness, plan }] : [];
  });
  const home: Home = { floors, ground };
  const isWhole = floors.length === given.length && new Set(floors.map((floor) => floor.id)).size === floors.length && findFloor(home, ground) !== undefined;
  return isWhole ? home : undefined;
}

function planOf({ corners, walls, openings, pieces, rooms }: Pick<z.infer<typeof floorInFile>, "corners" | "walls" | "openings" | "pieces" | "rooms">): Plan | undefined {
  const plan: Plan = { corners: byId<Corner>(corners), walls: byId<Wall>(walls), openings: byId<Opening>(openings), pieces: byId<Piece>(pieces), rooms };
  const isWhole =
    plan.corners.size === corners.length &&
    plan.walls.size === walls.length &&
    plan.openings.size === openings.length &&
    plan.pieces.size === pieces.length &&
    isConnected(plan);
  return isWhole && !problemIn(plan) ? plan : undefined;
}

const byId = <T extends { readonly id: string }>(items: readonly T[]): ReadonlyMap<string, T> =>
  new Map(items.map((item) => [item.id, item]));

/** Everything that is mentioned exists, and every corner is the end of a wall. */
function isConnected({ corners, walls, openings }: Plan): boolean {
  if ([...openings.values()].some((opening) => !walls.has(opening.wall))) return false;
  const used = new Set<string>();
  for (const { start, end } of walls.values()) {
    if (start === end || !corners.has(start) || !corners.has(end)) return false;
    used.add(start).add(end);
  }
  return [...corners.values()].every(({ id, attachedTo }) => {
    if (!used.has(id)) return false;
    if (attachedTo === undefined) return true;
    const host = walls.get(attachedTo);
    return host !== undefined && host.start !== id && host.end !== id;
  });
}
