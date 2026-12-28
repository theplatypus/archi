import { z } from "zod";
import { withPieces } from "../plan/computed";
import type { Piece, Plan } from "../plan/model";
import { directionsOf, isAgainstWall, roundPlace } from "../plan/pieces";
import { add, scale } from "../plan/vector";
import { MAY_COVER, aboveFloor, defineCommand, id, onlyGiven, pieceHeight, pieceName, pieceSize, unknownElement } from "./command";

export const setPiece = defineCommand({
  name: "set-piece",
  title: "Change piece",
  description:
    "Changes the sizes, the height above the floor or the name of a piece of furniture, in millimetres. Only what is named changes. keeps tells what " +
    "stays in place: the middle, or the left, right, back or front side. Left and right are those of someone who looks at the plan with the " +
    "back of the piece towards the top. Without keeps, the middle stays, and for the depth the back if it touches a wall. An empty name " +
    "removes the name. It has to fit, out of every wall." +
    MAY_COVER,
  capability: "edit",
  input: z.strictObject({
    piece: id,
    width: pieceSize.optional(),
    depth: pieceSize.optional(),
    height: pieceHeight.optional(),
    aboveFloor: aboveFloor.optional(),
    name: pieceName.optional(),
    keeps: z.enum(["middle", "left", "right", "back", "front"]).optional(),
  }),
  run(plan, { piece: pieceId, keeps, name, ...sizes }) {
    const piece = plan.pieces.get(pieceId);
    if (!piece) return unknownElement("piece", pieceId);
    const { name: known, ...rest } = piece;
    const called = name ?? known ?? "";
    const next: Piece = { ...rest, ...(called === "" ? {} : { name: called }), ...onlyGiven(sizes) };
    return { plan: withPieces(plan, new Map(plan.pieces).set(pieceId, { ...next, ...middleOf(plan, piece, next, keeps) })) };
  },
});

type Keeps = "middle" | "left" | "right" | "back" | "front";

/** Where the middle goes when the sizes change. */
function middleOf(plan: Plan, piece: Piece, { width, depth }: Piece, keeps: Keeps | undefined) {
  const [wider, deeper] = [(width - piece.width) / 2, (depth - piece.depth) / 2];
  if (wider === 0 && deeper === 0) return {};
  const stays = keeps ?? (deeper !== 0 && isAgainstWall(plan, piece) ? "back" : "middle");
  const { across, front } = directionsOf(piece);
  const sideways = stays === "left" ? wider : stays === "right" ? -wider : 0;
  const forwards = stays === "back" ? deeper : stays === "front" ? -deeper : 0;
  return roundPlace(add(piece, add(scale(across, sideways), scale(front, forwards))));
}
