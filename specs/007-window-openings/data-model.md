# Data Model: Window Openings

**Spec**: [spec.md](spec.md) | **Reasons for these choices**: [research.md](research.md)

This adds to the [data model of openings](../002-doors-and-windows/data-model.md). Doors, plain openings, walls and pieces don't change.

## Window

It keeps `id`, `wall`, `at`, `kind`, `width`, `height` and `aboveFloor`, and gets four fields. All are always there.

| Field | Meaning | New window |
| --- | --- | --- |
| `type` | `double`, `single`, `sliding`, `tilting` or `fixed` | `double` |
| `hinges` | `start` or `end` of the wall. For a sliding window, the end it slides towards | The end of the nearest neighbour |
| `opensTo` | `left` or `right` side of the wall, facing its end | See [Side](#side) |
| `alsoTilts` | Whether its leaves tilt too | `false` |

What each type uses. The other fields are kept as they are, and are used again when the type changes back (FR-007).

| Type | On screen | `hinges` | `opensTo` | `alsoTilts` |
| --- | --- | --- | --- | --- |
| `single` | One leaf | Yes | Yes | Yes |
| `double` | Two leaves | No | Yes | Yes |
| `sliding` | Sliding | Yes | Yes | No |
| `tilting` | Tilting | No | Yes | No |
| `fixed` | Fixed | No | No | No |

One function gives this table. The toolbar, the settings and the signs ask it, so that they can't disagree.

## Rules

| Rule | When it is broken |
| --- | --- |
| A door is `single`, `double` or `sliding`. `tilting` and `fixed` are for windows | Invalid input, or damaged project |
| Only windows have `alsoTilts` | Invalid input, or damaged project |
| Only doors and windows have a type, hinges and a side | Invalid input, or damaged project |

No rule about the possible plan is added: how a window opens never stops anything (FR-011). It doesn't count for coverings either.
Only the sentence changes for a French window: when it and the piece both start at the floor, it is "The base cabinet is in front of the window", as for a door.

## Side

The **inside** of a wall at a place is the side with a face of a room there, when there is one on one side only. It follows from the plan and isn't stored.

| Change, without a given side | Side of the window |
| --- | --- |
| It is placed | The inside. Without one, `right` |
| It moves along its wall | As it was |
| It moves to another wall | The outside there if it opened to the outside, otherwise the inside. Without one, `right` |
| Anything else: walls, rooms, sizes, type, splitting | As it was |

On screen, the side of the pointer takes the place of `right`. Commands never turn a wall round, so left and right keep their meaning.

## Editor

No new mode. Two existing ones change:

| Mode | Change |
| --- | --- |
| Placing | A window gets the side of the pointer where the wall has no single inside |
| Sliding | The side in the mode, until now for doors only, is also that of the pointer when a window reached its present wall. It is used where that wall has no single inside. Everything is worked out from the plan before the drag, so dragging back restores the window |

Two values are worked out from an opening and used by several parts of the screen:

| Value | Meaning |
| --- | --- |
| How far it comes out | Millimetres from the face of the wall: a leaf, an arrow, the dashed line, or 0 for a fixed window and a plain opening |
| Side of its sizes | Where it doesn't open to. For a fixed window and a plain opening, as before: inside the room |

## Equality and news

Comparing plans and pointing out what an assistant changed already look at every field of an opening, so the four new ones count without a change.
