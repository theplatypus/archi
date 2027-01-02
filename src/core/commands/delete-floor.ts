import { z } from "zod";
import { findFloor } from "../home/home";
import { defineHomeCommand, id, impossibleFor, unknownFloor } from "./command";

export const deleteFloor = defineHomeCommand({
  name: "delete-floor",
  title: "Delete floor",
  description:
    "Deletes a floor with everything on it, locked walls included. When it was the ground floor, the one above becomes it, or the one below if there is none above. " +
    "The only floor can't be deleted: start-plan empties it. Undo brings the floor back.",
  capability: "delete",
  input: z.strictObject({ floor: id }),
  runOnHome(home, { floor: floorId }) {
    if (!findFloor(home, floorId)) return unknownFloor(floorId);
    const at = home.floors.findIndex(({ id: one }) => one === floorId);
    const next = home.floors[at + 1] ?? home.floors[at - 1];
    if (!next) return impossibleFor("last-floor", floorId);
    return { home: { floors: home.floors.toSpliced(at, 1), ground: home.ground === floorId ? next.id : home.ground }, floor: floorId };
  },
});
