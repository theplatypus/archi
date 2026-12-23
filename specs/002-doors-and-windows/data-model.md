# Data Model: Doors and Windows

**Spec**: [spec.md](spec.md) | **File format**: [contracts/project-file.md](contracts/project-file.md)

This adds to the [data model of the first feature](../001-draw-and-reshape/data-model.md). Lengths are in millimetres.

## Stored

### Plan

One more field: `openings`, the openings by id.

### Opening

| Field | Meaning |
| --- | --- |
| `id` | Unique among the openings of the plan, such as `o1` |
| `wall` | Id of its wall |
| `at` | Distance from the start corner of the wall to the middle of the opening |
| `kind` | `door`, `window` or `plain` |
| `width`, `height` | 300 to 10,000 mm |
| `aboveFloor` | 0 to 10,000 mm. Windows only |
| `type` | `single`, `double` or `sliding`. Doors only |
| `hinges` | `start` or `end` of the wall. For a sliding door, the end it slides towards. Doors only |
| `opensTo` | `left` or `right` of the wall, facing its end. Doors only |

A double door keeps `hinges` without using it, so that it is found again when the door becomes single. An opening has no
lock.

### Usual sizes

| Kind | Width | Height | Above the floor |
| --- | --- | --- | --- |
| Single or sliding door | 900 | 2,100 | |
| Double door | 1,400 | 2,100 | |
| Window | 1,200 | 1,200 | 900 |
| Plain opening | 900 | 2,100 | |

They are used only when an opening is placed, and for the width when a door changes type (FR-019).

## Computed, never stored

| Item | From |
| --- | --- |
| Parts of a wall | The wall between its start, the corners attached along it, and its end |
| Free part | In each part, the stretch that the faces on both sides of the wall have in common, and that lies between the two ends of the wall |
| Neighbours of an opening | The ends of its free part, or the nearest edges of other openings in it |
| Free space of an opening | From one neighbour to the other |
| Nearest place | For a wall, a width and a wanted place: the closest place where it fits, if any |

Rooms, areas and wall sizes don't depend on openings (FR-010).

## Rules for a possible plan

These join the rules of the first feature, for every accepted edit and every opened file. Walls are checked first.

| Rule | Reason shown |
| --- | --- |
| An opening lies inside one free part of its wall, to within 0.01 mm | No space for the door, window or opening |
| Openings of a wall don't overlap by more than 0.01 mm | The same, for the later one along the wall |
| A cut isn't inside an opening | There is an opening here |
| The wall of an opening exists | Damaged project (files only) |
| Only doors have a type, hinges and a side, and only windows a height above the floor | Invalid input, or damaged project |

## Following walls

After a command that changed walls or corners, for each opening that the command didn't touch:

| Its wall | The opening |
| --- | --- |
| Is gone | Is gone too. Only `delete-walls` and `start-plan` remove a wall that has openings |
| Kept its direction | Stays at the same place in the home, along the line of the wall |
| Turned, and only its start moved | Keeps its distance to the end |
| Turned otherwise | Keeps its distance to the start |

Two parts of a wall meet at the middle of the space that the attached wall takes between them. Then, in each part, the
openings whose middle is there are pushed by the least that makes them fit, in their
order. When they don't fit, the rules above refuse the edit. Places are rounded to a millionth of a millimetre.

`split-wall` gives the openings beyond the cut to the second half. A connecting wall with an opening doesn't disappear
when it gets short.

## Editor, not stored in the file

| State | Change |
| --- | --- |
| Selection | Selected walls, or one selected opening. An opening that no longer exists is dropped |
| Panel | None, Build, or the settings of what is selected |

## Modes

These join the modes of the first feature. Only one mode is active at a time.

| Mode | Holds | Ends with |
| --- | --- | --- |
| Placing | Kind, place under the pointer, preview or reason | A click on a possible place commits and selects it. Escape leaves |
| Sliding | The opening, where it is held, its wall and place, preview | Release commits. Escape, or an interruption, drops it |
| Widening | The opening, the edge that moves, preview | The same |
| Typing an opening size | Width or distance, typed text, side, preview or reason | Enter commits. Escape drops it |
| Typing an opening setting | Which setting, typed text, preview or reason | Enter or leaving the field commits. Escape drops it |

As before, every preview is a dry run and every commit is one transaction with the origin `user`.
