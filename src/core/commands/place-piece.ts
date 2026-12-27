import { z } from "zod";
import { withPieces } from "../plan/computed";
import { PIECE_KINDS } from "../plan/kinds";
import { type Piece, freeId } from "../plan/model";
import { aboveFloor, defineCommand, id, idInUse, pieceHeight, pieceKind, pieceName, piecePlace, pieceSize, placeOf } from "./command";

export const placePiece = defineCommand({
  name: "place-piece",
  title: "Place piece",
  description:
    "Adds a piece of furniture. place is its middle, with x, y and an angle in degrees, or a wall to put its back against. At an " +
    "angle of 0 its back is towards the top of the plan, and the angle grows when it turns to the right. Against a wall, side is a side of the wall, " +
    "facing its end, and at is the distance in millimetres from the start of the wall to the middle of the piece. It isn't attached to that " +
    "wall. It has to fit exactly there, out of every wall. Pieces may overlap each other. describe-plan lists the kinds with their usual " +
    "sizes, in millimetres. By default a piece has the first of them. A piece that covers an opening is only a warning. newPiece chooses the new id.",
  capability: "edit",
  input: z.strictObject({
    kind: pieceKind,
    place: piecePlace,
    width: pieceSize.optional(),
    depth: pieceSize.optional(),
    height: pieceHeight.optional(),
    aboveFloor: aboveFloor.optional(),
    name: pieceName.optional(),
    newPiece: id.optional(),
  }),
  run(plan, { kind, place, name = "", newPiece = freeId(plan, "f"), ...given }) {
    if (plan.pieces.has(newPiece)) return idInUse(newPiece);
    const usual = PIECE_KINDS[kind];
    const sizes = {
      width: given.width ?? usual.first[0],
      depth: given.depth ?? usual.first[1],
      height: given.height ?? usual.height,
      aboveFloor: given.aboveFloor ?? usual.aboveFloor,
    };
    const at = placeOf(plan, place, { depth: sizes.depth, angle: 0 });
    if ("refusal" in at) return at;
    const piece: Piece = { id: newPiece, kind, ...(name === "" ? {} : { name }), ...at, ...sizes };
    return { plan: withPieces(plan, new Map(plan.pieces).set(newPiece, piece)) };
  },
});
