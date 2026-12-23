# Contract: Editor for Openings

This adds to the [editor contract](../../001-draw-and-reshape/contracts/editor.md) of the first feature. The look and the
zones come from the [approved mockup](../../../design/README.md). Every change goes through the session, using the
[commands](commands.md).

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| Left panel, Build | Door, Window, Opening | Takes the tool, or puts it back |
| Left panel, settings of a door | Single, Double, Sliding | Changes the type |
| Left panel, settings of an opening | Width, Height | Changes the size |
| Left panel, settings of a window | Height above the floor | Changes it |
| By the selection | Settings, Delete | For every opening |
| By the selection | Hinges on the other side | Single door. For a sliding door: Slide the other way |
| By the selection | Open to the other side | Single and double doors. For a sliding door: Put it on the other side |
| By the selection | Size field | Width with the side that moves, or distance to a neighbour |

Outside the settings, "Keep the angles" isn't shown for openings. In windows of 1,100 pixels or less, the left panel is
hidden while placing, as it is while drawing.

## Pointer

| Gesture | Does |
| --- | --- |
| Point at a wall with the tool | Shows the opening there |
| Click with the tool | `place-opening`, then selects it and ends the tool |
| Click an opening | Selects it and clears the selected walls |
| Drag an opening | `move-opening` |
| Drag a handle of the selected opening | `set-opening`, keeping the other edge |
| Click a size of the selected opening | Opens its size field |

| Distance | Pixels |
| --- | --- |
| From a wall at which the tool shows the opening | 26 |
| Outside its wall before a dragged opening looks for another one | 24 |
| From that other wall at which it moves there | 14 |
| Attraction to the middle of the free space, with Snap | 8 |

Past the end of its wall, an opening only moves to a wall that is right under the pointer, so that dragging too far
doesn't send it around the corner. On another wall, a door opens to the side the pointer comes from.

While placing and sliding, an opening lands on whole centimetres from a neighbour (FR-013). While widening, its width does.

Typed sizes and settings follow the rules of the first feature (FR-017): the plan shows the result while typing, a comma,
a point and spaces are understood, and values are accepted to the millimetre.

## Shown on the plan

- **Signs**: a leaf and its swing for a single door, two of each for a double door, a leaf beside the wall with an
  arrow for a sliding door, two thin lines for a window, and dashed edges for a plain opening.
- **Sizes**: the selected or placed opening shows its width and its distance to each neighbour, also when Sizes is off.
  They go on the side a door doesn't open to, and inside the room for the others. They take the place of the size of
  the wall on that side. A distance too short for its label shows it on a second line, further from the wall, so that it
  can still be read next to a corner.
- **Handles**: one at each edge of the selected opening. They are smaller on a narrow one, to leave space between them. None while placing or typing a size.
- **Size field**: opens by the size that was clicked, past the swing of a door or past the sizes, so that it covers neither the
  opening nor its sizes. It stays there while typing. For a width, both edges move unless the user chooses a side.
- **Guide**: a dashed line across the wall when the opening is attracted to the middle.
- **Toolbar**: past the swing of a door, otherwise beside the sizes. When there is no room for it in the window, it goes
  to the other side of the wall. It never covers an open panel.
- **Padlock**: at the free place nearest to the middle of the wall, or in the middle when there is none.

## Keyboard

| Key | Does |
| --- | --- |
| Escape | Drops the field or gesture, then the tool, then the panel, then the selection |
| Delete or Backspace | Deletes the selected opening, or the selected walls |
| Alt held | Suspends the attraction to the middle |

## Messages

| When | Label |
| --- | --- |
| Placing, away from walls | Point at a wall |
| Placing, no space on that wall | No space for a door here (or a window, or an opening) |
| Placing, on a possible place | Click to place. Esc to cancel |
| An opening stops a drag of a wall, a typed size or a thickness | No space for the door (or window, or opening) |
| Splitting inside an opening | There is an opening here |
| A typed size of an opening doesn't fit | No space. At most *n* cm. For a width, with the side that moves |
| A typed size is out of range | From 30 to 1 000 cm, or from 0 to 1 000 cm above the floor |

While placing, the label by the pointer goes where it covers none of the sizes of the opening.

The first five are shown by the pointer, or in the field when the size or thickness of a wall is typed. The last two are
shown in the field. Sliding and widening an opening show no label, because they always stay at a possible place.
