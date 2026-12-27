# Contract: Commands for Furniture

This adds to the [command registry](../../001-draw-and-reshape/contracts/commands.md) and to the
[commands for openings](../../002-doors-and-windows/contracts/commands.md). What the registry holds for each command and how commands run
stay the same. Assistants get each command as a tool: see [tools.md](tools.md).

## New commands

| Name | Capability | Inputs | Result | Requirements |
| --- | --- | --- | --- | --- |
| `place-piece` | edit | Kind, place. Optional: width, depth, height, height above the floor, name, id | One more piece | FR-001, FR-003, FR-007 |
| `move-piece` | edit | Piece, place | The piece is there, with the same sizes | FR-014, FR-017, FR-019 |
| `set-piece` | edit | Piece, and one or more of: width, depth, height, height above the floor, name. Optional: what stays in place | Only what is named changes | FR-018 to FR-020 |
| `delete-pieces` | delete | Pieces | They are gone. Nothing else moves | FR-007 |

Names, limits and kinds are those of [data-model.md](../data-model.md).

### Place

One of these two:

| Form | Fields | Meaning |
| --- | --- | --- |
| A point | `x`, `y`, optional `angle` | The middle of the piece. Without an angle, a new piece gets 0 and another one keeps its own. Any angle is accepted and brought between 0 and 360 |
| Against a wall | `wall`, `side`, `at` | Its back touches that side of the wall. `side` is `left` or `right`, facing the end of the wall. `at` is the distance from the start of the wall to the middle of the piece |

Against a wall is only a way to say where. The piece isn't attached, and stays when the wall moves away (FR-016).

### Behaviour

- **Exactly there or refused**: these commands never push another piece and never look for a nearer place.
- **`place-piece`**: without a width and a depth, the first usual size of the kind. With only one of them, the other comes from that size. A
  copy is a `place-piece` with all the values of the original, called "Copy piece" in the history.
- **`move-piece`**: also turns the piece. The same point with another angle turns it around its middle.
- **`set-piece`**: `keeps` is `middle`, `left`, `right`, `back` or `front`. Without it, the middle stays, or the back for the
  depth if it touches a wall. An empty name removes it. The kind can't be changed.
- **Covering an opening** is never a reason to refuse.

## Changed commands

| Name | Change |
| --- | --- |
| `describe-plan` | Also `pieces`, `coverings` and `pieceKinds`, below |
| `start-plan` | The new plan has no pieces |
| Every command that changes walls | Moves aside the pieces that a wall reaches, or is refused when one has no space. See [data-model.md](../data-model.md#following-walls) |
| `set-opening`, `move-opening`, `place-opening` | Never move a piece. They can make one cover the opening |

What `describe-plan` adds:

| Field | Contains |
| --- | --- |
| `pieces` | Each piece with its stored fields, its `room` (the name, or nothing outside) |
| `coverings` | Each pair: `piece`, `opening` and `message`, the sentence shown to the user |
| `pieceKinds` | Each kind: `kind`, `sizes` as pairs of width and depth with the first choice first, `height`, `aboveFloor` |

## Locks

A lock on a wall concerns neither the pieces beside it nor these commands. `set-locked` doesn't apply to pieces.

## Refusals

| Refusal | Contains |
| --- | --- |
| Unknown piece | The id |
| Piece overlaps a wall | Reason `no-space-piece`, "No space for the wardrobe.", the id of the piece and of the wall |
| Wall change leaves no space for a piece | The same reason and the id of the piece, without a wall |

The message is shown as it is on screen, without its full stop. `created` and `removed` in the result also list pieces.

## For the editor

The core also gives, without changing anything: the kinds and types of room, the box of a piece, whether it overlaps a wall, its nearest place,
its room, the distance straight ahead to a wall, and the coverings of a plan with their sentences.
