# Data Model: Furniture

**Spec**: [spec.md](spec.md) | **File format**: [contracts/project-file.md](contracts/project-file.md)

This adds to the data models of [walls](../001-draw-and-reshape/data-model.md) and
[openings](../002-doors-and-windows/data-model.md). Lengths are in millimetres.

## Stored

### Plan

One more field: `pieces`, the pieces by id.

### Piece

| Field | Meaning |
| --- | --- |
| `id` | Unique among the pieces of the plan, such as `f1` |
| `kind` | One of the kinds below, such as `base-cabinet` |
| `name` | 1 to 60 characters. Missing when the user gave none |
| `x`, `y` | The middle of the piece in the home |
| `angle` | 0 up to, but not including, 360 degrees. At 0 its back is towards the top of the plan. It grows when the piece turns to the right |
| `width` | 100 to 10,000. From side to side, for someone facing its front |
| `depth` | 100 to 10,000. From back to front |
| `height` | 10 to 10,000 |
| `aboveFloor` | 0 to 10,000. From the floor to its underside |

A piece has no lock, and no link to a wall, a room or another piece. Places are rounded to a millionth of a millimetre, as
for openings. Angles aren't rounded, so that a long piece stays flat against a slanted wall.

### Kinds

A list that comes with Archi and isn't in the file. Each kind has a name, the types of room it is listed in, its usual sizes with
the first choice, a height and a height above the floor. The values are those of
[Pieces by Room](spec.md#pieces-by-room): 39 kinds in 47 rows, because some are in several rooms.

The id of a kind is its name in small letters with hyphens: `tv-unit`, `chest-of-drawers`, `other`. Usual sizes are used
when a piece is placed or when the user picks one. They limit nothing.

## Computed, never stored

| Item | From |
| --- | --- |
| Box of a piece | Its four corners, from its middle, angle, width and depth |
| Solid parts | The outline of each wall, and each joint of three or more walls, made convex |
| Room of a piece | The room that contains its middle, if any |
| Nearest place | For a piece and a wanted point: the closest point where its box overlaps no solid part, in a room if asked. See [research.md](research.md), section 3 |
| Distance to a wall | From the middle of a side, straight ahead, to the first solid part. None when there is no wall there |
| Coverings | Pairs of a piece and an opening, as below |

Rooms, areas, names and wall sizes don't depend on pieces (FR-013). `Computed` therefore stays the same when only pieces change.

### Coverings

A piece covers an opening when all of these are true:

| Check | Window | Door and plain opening |
| --- | --- | --- |
| Its box reaches into the zone in front of the opening: as wide as the opening, from the face of the wall to 100 mm from it, on either side | Yes | Yes |
| Its top is above the bottom of the opening | `aboveFloor` + `height` of the piece > `aboveFloor` of the window | Always, because the opening starts at the floor |
| Its underside is below the top of the opening | `aboveFloor` of the piece < `aboveFloor` + `height` of the window | `aboveFloor` of the piece < `height` of the opening |

Equal heights, and a box at 100 mm or more, don't cover. The box has to reach into the zone by more than 0.5 mm, so that a piece whose
side is exactly in line with the edge of the window isn't marked.

| Case | Sentence |
| --- | --- |
| The top of the piece is too high for a window | The base cabinet is 90 cm high, the window starts at 70 cm |
| The same, for a piece above the floor | The wall cabinet is 215 cm high at its top, the window starts at 220 cm |
| The piece starts above the bottom of the window | The wall cabinet is 145 cm above the floor, the window goes up to 210 cm |
| A door or a plain opening | The wardrobe is in front of the door |

A piece with a name is called by it. In the second row, the numbers only show the form of the sentence.

## Rules for a possible plan

These join the earlier rules, for every accepted edit and every opened file. Walls and openings are checked first.

| Rule | Reason shown |
| --- | --- |
| The box of a piece overlaps no solid part by more than 0.5 mm, and 0.01 mm for roundings | No space for the *piece* |
| Its fields are within the limits above, and its kind is in the list | Invalid input, or damaged project |

Pieces may overlap each other, be outside every room, and cover openings.

## Following walls

After a command that changed walls or corners, and after openings have followed, for each piece:

| The piece | Then |
| --- | --- |
| Overlaps no solid part, and is in a room if it was in one | Stays exactly as it is |
| Doesn't | Goes to the nearest place to where it was, in a room if it was in one. Same angle and sizes |
| Has no such place | The command is refused, naming the piece |

After `delete-walls`, a piece doesn't have to be in a room, because its room may be open. A command that changes only openings, names or
locks doesn't look at pieces. A command for a piece only checks that piece, which has to fit where it was put.

A drag tries every movement from the plan before the drag, so pieces go back when the wall does.

## Resizing

What stays in place when `set-piece` changes the width or the depth:

| `keeps` | Width | Depth |
| --- | --- | --- |
| Not given | The middle | The back if it touches a wall, otherwise the middle |
| `middle` | The middle | The middle |
| `left`, `right` | That side | The middle |
| `back`, `front` | The middle | That side |

Left and right are those of someone who looks at the plan with the back of the piece towards the top. The back touches a wall when it is at
most 1 mm from it.

## Editor, not stored in the file

| State | Change |
| --- | --- |
| Selection | Selected walls, one selected opening, or one selected piece. Selecting one clears the others. A piece that no longer exists is dropped |
| Panel | None, Build, Furnish, Assistant, or the settings of what is selected |
| Type of room | The one that is open in Furnish. It stays while the page is open |
| News | Also the pieces that an assistant added, changed or moved aside |

## Modes

These join the earlier modes. Only one mode is active at a time.

| Mode | Holds | Ends with |
| --- | --- | --- |
| Furnishing | Kind, size, place under the pointer, angle, preview or reason | A click on a possible place commits and selects it. Escape leaves |
| Moving a piece | The piece, where it is held, its place and angle, preview, reason | Release commits. Escape, or an interruption, drops it |
| Turning a piece | The piece, its angle, preview, reason | The same |
| Stretching a piece | The piece, the side that moves, preview, reason | The same |
| Typing a piece size | Width, depth or a distance and its side, typed text, preview or reason | Enter commits. Escape drops it |
| Typing a piece setting | Which setting, typed text, preview or reason | Enter or leaving the field commits. Escape drops it |

Moving, turning and stretching are gestures, so changes by an assistant wait for their end. The typing modes and Furnishing carry on
when an assistant changes the plan, as for openings, and end when their piece is gone.

As before, every preview is a dry run and every commit is one transaction with the origin `user`. The covering of a preview is worked
out from the preview, so marks show during a gesture.
