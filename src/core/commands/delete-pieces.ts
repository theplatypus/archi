import { z } from "zod";
import { withPieces } from "../plan/computed";
import { defineCommand, id, unknownElement } from "./command";

export const deletePieces = defineCommand({
  name: "delete-pieces",
  title: "Delete pieces",
  description: "Deletes pieces of furniture. Nothing else moves.",
  capability: "delete",
  input: z.strictObject({ pieces: z.array(id).min(1) }),
  run(plan, { pieces: ids }) {
    const pieces = new Map(plan.pieces);
    for (const pieceId of ids) {
      if (!plan.pieces.has(pieceId)) return unknownElement("piece", pieceId);
      pieces.delete(pieceId);
    }
    return { plan: withPieces(plan, pieces) };
  },
});
