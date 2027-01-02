import { z } from "zod";
import { FLOOR_LIMITS, type Floor, USUAL_FLOOR, findFloor, floorName, freeFloorId } from "../home/home";
import { copyOutside } from "../home/outside";
import { startingPlan } from "../plan/model";
import { ceiling, defineHomeCommand, floorName as name, id, idInUse, impossibleFor, thickness } from "./command";

export const addFloor = defineHomeCommand({
  name: "add-floor",
  title: "Add floor",
  description:
    "Adds a floor above the highest one or below the lowest one. With walls same, it gets the outside walls of the floor next to it: in the same place, " +
    "with the same thickness and ids, and unlocked, but no partitions, openings or furniture. With none, it is blank. " +
    "The ground floor stays the same one. ceiling is the height of its ceiling above it, 2,500 mm unless given, and thickness what is between its ceiling and " +
    "the floor above, 200 mm unless given. Without a name, it is called after its place, such as Floor 1 or Basement. " +
    "newFloor chooses its id, which later commands of the same transaction can use. A home can have 20 floors at most.",
  capability: "edit",
  input: z.strictObject({
    where: z.enum(["above", "below"]),
    walls: z.enum(["same", "none"]),
    name: name.optional(),
    ceiling: ceiling.optional(),
    thickness: thickness.optional(),
    newFloor: id.optional(),
  }),
  runOnHome(home, { where, walls, name: called = "", ceiling: high, thickness: thick, newFloor = freeFloorId(home) }) {
    const { floors } = home;
    if (floors.length >= FLOOR_LIMITS.count.max) return impossibleFor("too-many-floors");
    if (findFloor(home, newFloor)) return idInUse(newFloor);
    const beside = where === "above" ? floors.at(-1) : floors[0];
    const plan = walls === "same" && beside ? copyOutside(beside.plan) : startingPlan("blank");
    if (walls === "same" && beside && plan.walls.size === 0) return impossibleFor("no-outside-walls", beside.id, floorName(home, beside.id));
    const added: Floor = { id: newFloor, ...(called === "" ? {} : { name: called }), ceiling: high ?? USUAL_FLOOR.ceiling, thickness: thick ?? USUAL_FLOOR.thickness, plan };
    return { home: { ...home, floors: where === "above" ? [...floors, added] : [added, ...floors] }, floor: newFloor };
  },
});
