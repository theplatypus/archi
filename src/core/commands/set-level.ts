import { z } from "zod";
import { withLevels } from "../plan/computed";
import { levelAt, withHeight } from "../plan/levels";
import { defineCommand, levelCeiling, levelHeight, noRoomAt, position, reachesCeiling } from "./command";

export const setLevel = defineCommand({
  name: "set-level",
  title: "Change level",
  description:
    "Changes the height of the level around a point, in millimetres from the main height of its floor: higher with a plus, lower with a minus. A room without steps is one level. " +
    "ceiling gives it a ceiling of its own, as a height above the level, and floor makes it follow the ceiling of the floor again. Only what is named changes. " +
    "Furniture on the level goes up or down with it. Doors and windows stay at their place in the wall, so their height above the floor is then another one. " +
    "A height at which the level would reach the ceiling that it follows is refused.",
  capability: "edit",
  input: z
    .strictObject({ x: position, y: position, height: levelHeight.optional(), ceiling: z.union([levelCeiling, z.literal("floor")]).optional() })
    .refine(({ height, ceiling }) => height !== undefined || ceiling !== undefined, "Give a height or a ceiling"),
  run(plan, { x, y, height: asked, ceiling: wanted }, floor) {
    const found = levelAt(plan, { x, y });
    if (!found) return noRoomAt({ x, y });
    const height = asked ?? found.height;
    const ceiling = wanted === "floor" ? undefined : (wanted ?? found.ceiling);
    const level = { x, y, height, ...(ceiling === undefined ? {} : { ceiling }) };
    if (ceiling === undefined && height >= floor.ceiling) return reachesCeiling(plan, level);
    return { plan: withLevels(plan, withHeight(plan.levels, found, level)) };
  },
});
