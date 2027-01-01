import { z } from "zod";
import { type Floor, findFloor } from "../home/home";
import { ceiling, defineHomeCommand, floorName, id, onlyGiven, thickness, unknownFloor } from "./command";

export const setFloor = defineHomeCommand({
  name: "set-floor",
  title: "Change floor",
  description:
    "Changes the name of a floor, the height of its ceiling above it, or the thickness between its ceiling and the floor above, in millimetres. " +
    "Only what is named changes, and nothing on any plan. The floors above, or below the ground, then lie higher or lower. An empty name brings back the usual one, such as Floor 1. " +
    "A lower ceiling is never refused: what then goes higher than it is only a warning.",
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
    return { home: { ...home, floors: home.floors.map((one) => (one === floor ? next : one)) }, floor: floorId };
  },
});
