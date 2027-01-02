import { z } from "zod";
import { type Floor, findFloor } from "../home/home";
import { tooHighFor } from "../plan/levels";
import { type Refusal, ceiling, defineHomeCommand, floorName, id, onlyGiven, reachesCeiling, thickness, unknownFloor } from "./command";

export const setFloor = defineHomeCommand({
  name: "set-floor",
  title: "Change floor",
  description:
    "Changes the name of a floor, the height of its ceiling above it, or the thickness between its ceiling and the floor above, in millimetres. " +
    "Only what is named changes, and nothing on any plan. The floors above, or below the ground, then lie higher or lower. An empty name brings back the usual one, such as Floor 1. " +
    "Furniture and openings that then go higher than a lower ceiling are only a warning. A ceiling that the floor of a level would reach is refused, unless that level has a ceiling of its own.",
  capability: "edit",
  input: z
    .strictObject({ floor: id, name: floorName.optional(), ceiling: ceiling.optional(), thickness: thickness.optional() })
    .refine(({ name, ceiling: high, thickness: thick }) => [name, high, thick].some((value) => value !== undefined), "Give a name, a ceiling or a thickness"),
  runOnHome(home, { floor: floorId, name, ...heights }) {
    const floor = findFloor(home, floorId);
    if (!floor) return unknownFloor(floorId);
    const { name: known, ...rest } = floor;
    const called = name ?? known ?? "";
    const next: Floor = { ...rest, ...(called === "" ? {} : { name: called }), ...onlyGiven(heights) };
    const tooHigh = heights.ceiling === undefined ? undefined : tooHighFor(floor.plan, next.ceiling);
    if (tooHigh) return { refusal: { ...reachesCeiling(floor.plan, tooHigh).refusal, floor: floorId } as Refusal };
    return { home: { ...home, floors: home.floors.map((one) => (one === floor ? next : one)) }, floor: floorId };
  },
});
