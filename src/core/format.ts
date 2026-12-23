// The content of a project file. See contracts/project-file.md.
import { z } from "zod";
import { id, position } from "./commands/command";
import { type Corner, LIMITS, type Plan, type Wall } from "./plan/model";
import { problemIn } from "./plan/rules";

const VERSION = 1;

const projectFile = z.strictObject({
  format: z.literal("archi"),
  version: z.literal(VERSION),
  unit: z.literal("mm"),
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
  rooms: z.array(z.strictObject({ name: z.string().min(1).max(LIMITS.roomName.max), x: position, y: position })),
});

/** One line for each corner, wall and room, so that two versions of a project are easy to compare. */
export function writeProject(plan: Plan): string {
  const list = (name: string, items: readonly object[]) =>
    items.length === 0 ? `  "${name}": []` : `  "${name}": [\n${items.map((item) => `    ${oneLine(item)}`).join(",\n")}\n  ]`;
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
  const parts = ['  "format": "archi"', `  "version": ${VERSION}`, '  "unit": "mm"', list("corners", corners), list("walls", walls), list("rooms", rooms)];
  return `{\n${parts.join(",\n")}\n}\n`;
}

// Line breaks inside a text are written as \n, so the ones removed here only come from the layout.
const oneLine = (item: object) => JSON.stringify(item, null, 1).replaceAll(/\n\s*/g, " ");

export type Reading = { readonly plan: Plan } | { readonly problem: string };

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
  const plan = read.success ? planOf(read.data) : undefined;
  return plan ? { plan } : { problem: "This project is damaged and can't be opened." };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function planOf({ corners, walls, rooms }: z.infer<typeof projectFile>): Plan | undefined {
  const plan: Plan = { corners: byId<Corner>(corners), walls: byId<Wall>(walls), rooms };
  const isWhole = plan.corners.size === corners.length && plan.walls.size === walls.length && isConnected(plan);
  return isWhole && !problemIn(plan) ? plan : undefined;
}

const byId = <T extends { readonly id: string }>(items: readonly T[]): ReadonlyMap<string, T> =>
  new Map(items.map((item) => [item.id, item]));

/** Everything that is mentioned exists, and every corner is the end of a wall. */
function isConnected({ corners, walls }: Plan): boolean {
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
