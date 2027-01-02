# Contract: Commands for Levels

This adds to the [commands for floors](../../contracts/commands.md). Like every command about a plan, these take `floor`. Names and limits are those of [data-model.md](../data-model.md).

## New commands

| Name | Capability | Inputs | Result | Requirements |
| --- | --- | --- | --- | --- |
| `add-step` | edit | `points`, in order. The first and last are each a place along a wall (`wall`, `distance`) or on a step (`step`, `x`, `y`), unless `closed`. The others are `x` and `y`. Optional: `height` of the smaller side, `newStep`, an id for it | One more step, attached at both ends or closed. The smaller side is 150 higher, or at `height` | FR-021, FR-024 |
| `move-step-line` | edit | `step`, `line`, counted from 1, `distance`: positive to its right, negative to its left | The line moves sideways | FR-029 |
| `move-step-point` | edit | `step`, `point`, counted from 1, `to`: `x` and `y`, or for an end also a place along a wall or on a step | The point moves. An end given a wall or a step is attached to it | FR-029, FR-030 |
| `delete-steps` | delete | `steps` | They are gone | FR-029, FR-032 |
| `set-level` | edit | `x`, `y` in the level, and one or both of: `height`, `ceiling`, which is a height or `floor` to follow that of the floor | Only what is named changes | FR-022, FR-023, FR-025 |

No command creates a lock. A step can't have one.

## Changed commands

| Name | Change |
| --- | --- |
| `move-wall`, `move-corner`, `attach-end`, `set-size`, `set-thickness`, `split-wall`, `delete-walls` | Attached steps and the heights of levels follow. Their inputs stay the same |
| `set-floor` | A ceiling that a level following it would reach is refused |
| `place-opening`, `set-opening` | `aboveFloor` is for every kind, from 0 to 10000, and counts from the highest level beside the opening. Left out, a new window starts 900 above it, and a door or plain opening 0 |
| `start-plan` | Steps and levels go too |
| `describe-plan` | See below |

### What `describe-plan` adds to a floor

| Field | Contains |
| --- | --- |
| `steps` | `id`, `points`, `closed`, `from`, `to`, and `lines`: for each line, `length` and, where it parts two levels, `lowerSide` (`left` or `right`, or none when they are the same) and `difference` |
| `rooms[].levels` | Only when the room has several levels, or one that isn't at the main height or has its own ceiling: `inside`, `height`, `area`, `upToCeiling`, and `ceiling` when it has its own |
| `openings[].standsAt`, `pieces[].standsAt` | The height beside or under it, when it isn't 0 |
| `openings[].aboveFloor` | Worked out from the highest level beside it, and so below 0 when a level was raised past it. For a door or plain opening, only when it isn't 0 |

## Results

`created` and `removed` list steps too. Adding a step also gives `level`, the point called `inside` of the side that got the height.

## Refusals

| When | Code | Message |
| --- | --- | --- |
| No such step | `unknown-element` | The plan has no step t9. |
| No such line or point | `invalid-input` | The step t1 has 2 lines. |
| No room at a point | `unknown-element` | There is no room at 9000, 200. |
| An end that isn't attached, in a step that isn't closed | `invalid-input` | A step goes from a wall or a step to another one, or back to its start. |
| Steps cross | `impossible`, reason `steps-cross` | Steps can't cross. |
| A new step leaves its room | `impossible`, reason `step-outside` | A step stays inside a room. |
| A wall or a step would leave behind an end that is attached to it | `impossible`, reason `step-in-the-way` | There is a step here. |
| A line that is too short | `impossible`, reason `too-short` | Too short. |
| A level would reach the ceiling that it follows | `impossible`, reason `reaches-ceiling` | Living room at +230 cm would reach the ceiling. |

Where a step is the cause, the refusal has `step`.
