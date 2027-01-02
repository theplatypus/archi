# Data Model: Several Levels, Part B

**Spec**: [spec.md](../spec.md) | **File format**: [contracts/project-file.md](contracts/project-file.md)

This adds to the [data model of Part A](../data-model.md). Lengths are in millimetres.

## Stored

The `plan` of a floor gets `steps` and `levels`. Both are empty at first, in a new home and on a copied floor.

### Step

| Field | Meaning |
| --- | --- |
| `id` | Unique on its floor, such as `t1` |
| `points` | 2 to 100 places, each with `x` and `y`. At least 3 when it is closed |
| `closed` | Whether its last point is joined to the first one |
| `from`, `to` | What the first and the last point are attached to: `wall` or `step`, with its id. Missing for a free end, and when it is closed |

A step has no height, no thickness and no lock. Its left and right are those of someone who follows its points.

### Level

Only for a level that has a height or a ceiling of its own.

| Field | Meaning |
| --- | --- |
| `x`, `y` | A point inside it |
| `height` | -3,000 to 3,000, from the main height of the floor |
| `ceiling` | 1,000 to 10,000, from the level up. Missing when it follows the ceiling of the floor |

### Opening

Every kind has one more field, in place of `aboveFloor` of windows:

| Field | Meaning |
| --- | --- |
| `bottom` | Its lower edge, from the main height of the floor: -3,000 to 13,000 |

Nothing but a typed height, or an assistant that gives one, changes it. Without levels, it is what `aboveFloor` was for a window, and 0 for the others.

## Rules for a possible plan

These are added to the existing ones. No rule about the plan itself asks for levels, what is covered or what is too tall.

| Rule | Reason when it fails |
| --- | --- |
| A line of a step has at least 80 mm | Too short |
| An attached end is on its wall or step, not at its very end, and not on its own step | There is a step here |
| Two steps don't cross or touch, except where one is attached, and a step doesn't cross itself | Steps can't cross |
| A new step is inside one room from start to end | A step stays inside a room |

About a floor, whenever a height or a ceiling changes:

| Rule | Reason when it fails |
| --- | --- |
| Every stored level without a ceiling of its own is lower than the ceiling of the floor | Living room at +230 cm would reach the ceiling |

## Computed, never stored

| Item | From |
| --- | --- |
| Levels of a room | Its spaces between walls and steps. One, the whole room, without a step that divides it |
| Height of a level | That of the stored level whose point is inside, or 0 |
| Area of a level | Its space, without the walls and levels inside it. Those of a room add up to its area |
| Ceiling above a level | `height` and `ceiling` of the level, or the `ceiling` of the floor |
| Height up to the ceiling | The ceiling above it, without its height |
| Sides of a line of a step | The levels on its left and right, and the difference between them. None where both are the same level |
| Height under a piece | The highest level that touches it. 0 outside rooms |
| Height beside an opening | The highest level along its width, on both sides of its wall. 0 without a room |
| Height of an opening above the floor | Its `bottom`, without the height beside it. Below 0 when a level was raised past its lower edge |
| Step in a door or plain opening | The difference between the levels at its middle, on both sides of its wall |
| Smaller side of a new step | The level with the smaller area of the two that it makes. The right one when they are the same |

### What is covered and too tall

The comparisons of [furniture](../../005-furniture/data-model.md) and [Part A](../data-model.md#computed-never-stored) stay, with these heights:

- Bottom of a piece: the height under it, and its `aboveFloor`. That of an opening: its `bottom`. Their tops: their `height` more.
- Ceiling: the lowest one above the levels that touch it.

Sentences count a piece from the level under it, and an opening from the highest one beside it, as users type heights:

| When | Sentence |
| --- | --- |
| Too tall on a level | The wardrobe goes up to 215 cm, the ceiling is at 190 cm |
| Covers a window that stands on another height | The chest of drawers is 80 cm high and stands 30 cm higher, the window starts at 90 cm |

A window that starts at the floor or below it is one that a piece on the floor is "in front of", as a French window today.

Without levels, every sentence is as before.

## Changes

| Change | What happens to steps and levels |
| --- | --- |
| Add a step | The smaller side gets the height of the level before it plus 150, or keeps it if the ceiling leaves no space or 3,000 would be passed. The other side keeps it |
| Move a line of a step | As for a wall: the lines beside it keep their direction, and attached ends slide along what they are attached to |
| Move a point of a step | The two lines beside it follow. An attached end slides, and a free one can be attached |
| Delete a step | Other steps that were attached to it get a free end. The levels become one, as the larger one |
| Move or delete a wall | See [research.md](research.md#3-how-a-height-stays-with-its-level) |
| Split a wall | An attached end belongs to the half where it is |
| Set a height to 0, without a ceiling of its own | The stored level goes |
| Any change of a level or a step | Every `bottom` of an opening and every `aboveFloor` of a piece stays |
| Add an opening | Its `bottom` is its usual or given height above the floor, from the height beside it |
| Move an opening, along its wall or to another one | Its `bottom` stays |
| Start again | The steps and levels of that floor go |

Everything that an edit does to them is the same step in the history.

## Editor

| State | Meaning |
| --- | --- |
| `step` | The id of the selected step, and the line of it that is held or was clicked |
| `level` | A point in the selected level |
| `panel` | One more value, `level` |

Only one of the selected walls, opening, piece, step and level is set at a time. New modes: drawing a step, dragging a line or a point of one, typing a distance, and typing a setting of a level. Each shows a dry run of the session, as the others do.
