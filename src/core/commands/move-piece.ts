import { z } from "zod";
import { withPieces } from "../plan/computed";
import { MAY_COVER, defineCommand, id, piecePlace, placeOf, unknownElement } from "./command";

export const movePiece = defineCommand({
  name: "move-piece",
  title: "Move piece",
  description:
    "Moves or turns a piece of furniture, and keeps its sizes. place is its middle, with x and y in millimetres and an angle in degrees, or a wall to put " +
    "its back against, as in place-piece. Without an angle it keeps its own. The same point with another angle turns it around " +
    "its middle. It has to fit exactly there, out of every wall, and nothing is pushed aside." +
    MAY_COVER,
  capability: "edit",
  input: z.strictObject({ piece: id, place: piecePlace }),
  run(plan, { piece: pieceId, place }) {
    const piece = plan.pieces.get(pieceId);
    if (!piece) return unknownElement("piece", pieceId);
    const at = placeOf(plan, place, piece);
    if ("refusal" in at) return at;
    return { plan: withPieces(plan, new Map(plan.pieces).set(pieceId, { ...piece, ...at })) };
  },
});
