# Contract: Editor for Furniture

This adds to the editor contracts of [walls](../../001-draw-and-reshape/contracts/editor.md) and
[openings](../../002-doors-and-windows/contracts/editor.md). The look and the zones come from the [approved mockup](../../../design/README.md),
rules 37 to 45. Every change goes through the session, using the [commands](commands.md).

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| Left rail | Furnish | Opens or closes the Furnish panel |
| Left panel, Furnish | A type of room | Shows its pieces |
| Left panel, Furnish | All rooms | Goes back to the types of room |
| Left panel, Furnish | A piece | Takes it in its first size, or puts it back |
| Left panel, Furnish | A usual size | Takes the piece in that size |
| Left panel, settings of a piece | Name, width, depth, height, above the floor, angle | Changes it |
| Left panel, settings of a piece | A usual size | Changes width and depth |
| Left panel, settings of a piece or an opening | Reasons | Says what covers what, one line for each |
| By the selection | Settings, Turn, Copy, Delete | For the selected piece |
| By the selection | Size field | Width, depth, or distance to a wall |

In windows of 1,100 pixels or less, the left panel is hidden while placing, as for openings.

## Pointer

| Gesture | Does |
| --- | --- |
| Point with a piece | Shows it there, to scale, with its distances to the walls |
| Click with a piece | `place-piece`, then selects it and ends the tool |
| Click a piece | Selects the highest one there, and clears the selected walls or opening |
| Click the selected piece | Selects the next one below, then the highest again |
| Drag a piece | `move-piece`, for the selected one if it is under the pointer |
| Drag a handle on a side | `set-piece`, keeping the opposite side |
| Drag the round handle | `move-piece` with another angle |
| Turn | `move-piece`, a quarter turn to the right, at the nearest place |
| Copy | `place-piece` beside the original, where no piece is at its height, then selects the copy |
| Click a size of the selected piece | Opens its size field |

| Distance | |
| --- | --- |
| From its back to a wall at which a piece turns to it | 14 pixels |
| Attraction to the sides of pieces and to walls beside it | 8 pixels |
| From the pointer to the nearest place, beyond which the piece stays where it was | Half its longest side, plus 40 cm |

- **Against a wall**: in a corner, a piece keeps the wall it has until it is pushed into the other one. Away from walls in the same gesture, it goes back to
  the angle it had at the start.
- **Landing**: with nothing to be attracted to, the sides of the piece land on whole centimetres.
- **Round handle**: with Snap, every 15° and the four directions of the nearest wall, within 5°. Without it, whole degrees.
- **Handles on sides**: whole centimetres, except where a wall stops them.
- **Alt, or Snap off**: no turning to walls and no attraction. A piece still can't go into a wall.

Typed sizes and settings follow the existing rules: the plan shows the result while typing, a comma, a point and spaces are understood, and
lengths are accepted to the millimetre, angles to a tenth of a degree. A typed distance moves the piece straight to that wall or away from
it, and is refused when another wall would then be in between.

## Shown on the plan

From back to front: floors, pieces that stand on the floor or hang, walls, openings, names of rooms, sizes, marks, handles.
The stripes and the line of a mark go under the sizes of what is selected, and its sign goes over them. When an opening is
selected, the sign of a piece in front of it goes past the sizes of the opening, to keep its width readable.

- **Signs**: one for each kind, to scale. The back can be told from the front. A piece above the floor has a dashed outline.
- **Order of pieces**: from the lowest top to the highest.
- **Name**: that of the piece, or Other, when it fits.
- **Names of rooms**: over the pieces, with a pale edge. A press on a piece under one drags the piece.
- **Sizes**: the selected or placed piece shows its width, its depth, and the distance straight ahead of each side to a wall. No distance
  is shown when it touches the wall, when there is no wall, or beyond 50 m. Width and depth go on the sides with the most room.
- **Handles**: one on each side, and a round one past a corner. None while placing, or while a size is typed on the plan.
- **Marks**: amber stripes, a thick amber line and a sign with "!" on both the piece and the opening, whether they are selected or not, and during
  every gesture. They are in the order above, so nothing hides them.
- **Guides**: a dashed line along the wall or the side that attracts the piece.
- **Toolbar**: beside the piece, past its sizes. It never covers an open panel.

## Keyboard

| Key | Does |
| --- | --- |
| Escape | Drops the field or gesture, then the tool, then the panel, then the selection |
| Delete or Backspace | Deletes the selected piece |
| Alt held | Suspends the attraction |

## Messages

| When | Label |
| --- | --- |
| Placing, on a possible place | Click to place. Esc to cancel |
| Placing or dragging, no place near the pointer | No space here for the sofa |
| Turning, no space at that angle | No space to turn here |
| Stretching, stopped by a wall | A wall is in the way |
| Copying or a quarter turn, no place at all | No space for the sofa |
| A gesture makes a piece cover an opening | The sentence of [data-model.md](../data-model.md#coverings), in amber |
| A piece stops a drag of a wall, a typed size, a thickness or a new wall | No space for the sofa |
| A typed value of a piece doesn't fit | No space: a wall is in the way |
| A typed value is out of range | From 10 to 1 000 cm, from 1 to 1 000 cm, from 0 to 1 000 cm, or from 0 to 359.9° |
| What is typed isn't a number | Enter a length in centimetres, or Enter an angle in degrees |

A reason why something isn't possible comes before a covering. When a gesture covers several openings, the label gives the first and the
settings give all. No message is a dialog, and none has to be closed.

## For screen readers

A piece on the plan is announced with its name or kind, and with the sentence of each covering. In the settings, new reasons are announced as they
appear.
