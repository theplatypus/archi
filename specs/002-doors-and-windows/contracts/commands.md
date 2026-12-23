# Contract: Commands for Openings

This adds to the [command registry](../../001-draw-and-reshape/contracts/commands.md) of the first feature. What
the registry holds for each command, how commands run and how they are refused stay the same.

## New commands

| Name | Capability | Inputs | Result | Requirements |
| --- | --- | --- | --- | --- |
| `place-opening` | edit | Wall, place, kind. Optional: sizes, door type, hinges, side, id | One more opening | FR-001, FR-002, FR-004 |
| `move-opening` | edit | Opening, place. Optional: another wall, side for a door | The opening is there, with the same width | FR-011, FR-012, FR-016 |
| `set-opening` | edit | Opening, and one or more of: width, height, height above the floor, door type, hinges, side. Optional: what stays in place | Only what is named changes | FR-014, FR-015, FR-018 to FR-020 |
| `delete-openings` | delete | Openings | The walls are whole again | FR-007 |

Names and values are those of [data-model.md](../data-model.md). A place is the distance from the start corner of the
wall to the middle of the opening.

- **Exactly there or refused**: these commands never push another opening and never look for a nearer place. An agent
  reads the free space in `describe-plan` first.
- **Not for this kind**: a height above the floor for a door, or hinges for a window, is an invalid input.
- **`place-opening`**: without hinges, they go on the side of the nearest neighbour. Without a side, the door opens to
  the right of the wall, which is the inside of a starting outline.
- **`set-opening`**: `keeps` is `middle` (default), `start` or `end`, and tells which part stays when the width changes. A
  new door type without a width follows FR-019.
- **`move-opening`** to another wall keeps `hinges` as it is written, so towards the start or the end of the new wall.

## Changed commands

| Name | Change |
| --- | --- |
| `describe-plan` | Also lists each opening with its fields and its distance to the neighbour on each side, and the free stretches of each wall |
| `split-wall` | Openings stay in place, in the half where they are. Refused inside an opening, and as too short within 80 mm of an end, even a millimetre from it |
| `delete-walls` | Deletes the openings of these walls too |
| `start-plan` | The new plan has no openings |

Every other command that changes walls carries the openings along, as described in
[data-model.md](../data-model.md#following-walls).

## Locks

A locked wall accepts all four new commands. `set-locked` doesn't apply to openings.

## Refusals

| Refusal | Contains |
| --- | --- |
| Unknown opening | The id |
| Impossible plan | As before. When an opening is the cause, its id as well as its wall |

`created` and `removed` in the result also list openings.
