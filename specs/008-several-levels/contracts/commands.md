# Contract: Commands for Floors

This adds to the command contracts of [walls](../../001-draw-and-reshape/contracts/commands.md), [openings](../../002-doors-and-windows/contracts/commands.md),
[furniture](../../005-furniture/contracts/commands.md) and [window openings](../../007-window-openings/contracts/commands.md). Names, limits and defaults are those of [data-model.md](../data-model.md).

## New commands

| Name | Capability | Inputs | Result | Requirements |
| --- | --- | --- | --- | --- |
| `add-floor` | edit | `where`: `above` the highest or `below` the lowest. `walls`: `same` outside walls as the floor next to it, or `none`. Optional: `name`, `ceiling`, `thickness`, `newFloor`, an id for it | One more floor | FR-002 to FR-004, FR-009 |
| `set-floor` | edit | `floor`, and one or more of: `name`, `ceiling`, `thickness` | Only what is named changes. An empty name brings back the usual one | FR-008, FR-009 |
| `delete-floor` | delete | `floor` | It is gone with everything on it, locked walls included | FR-011 |

Later commands of the same transaction can use `newFloor`.

## Changed commands

| Name | Change |
| --- | --- |
| Every command about a plan | One more input, `floor`, added by the registry. What the command does, and its other inputs, stay the same |
| `start-plan` | Replaces the plan of one floor. Its name and heights stay (FR-019) |
| `describe-plan` | Gives the home, below. Takes an optional `floor` |

`floor` can be left out while the home has one floor. This is checked for each command in turn: after an `add-floor` in the same transaction, there are two.

### What `describe-plan` gives

| Field | Contains |
| --- | --- |
| `unit` | `mm` |
| `floors` | Each floor from the lowest to the highest: `id`, `name` as shown, `isGround`, `liesAt`, `ceiling`, `thickness`, `totalArea`, then everything that `describe-plan` gave about the plan before, and `tooTall` |
| `totalArea` | That of the home |
| `pieceKinds` | As before, once |

`tooTall` lists `piece` or `opening`, with `message`, the sentence shown to the user. With `floor`, the other floors only have what comes before their plan, so that the answer stays short.

## Results

| Field | Contains |
| --- | --- |
| `floor` | The floor that the command was about. None when it only reads |
| `created`, `removed` | The ids on that floor, as before |
| `floorCreated`, `floorRemoved` | True when the floor itself is new or gone. Everything on it is then listed too |

## Refusals

| When | Code | Message |
| --- | --- | --- |
| Several floors, and no `floor` | `invalid-input` | This home has several floors. Say which one: s1 is Ground floor, s2 is Floor 1. |
| No such floor | `unknown-element` | The home has no floor s9. |
| `newFloor` is in use | `invalid-input` | The id s1 is already in use. |
| Deleting the only floor | `impossible`, reason `last-floor` | A home needs at least one floor. |
| Same outside walls, when there are none | `impossible`, reason `no-outside-walls` | Ground floor has no closed room, so there are no outside walls to copy. |
| A 21st floor | `impossible`, reason `too-many-floors` | A home can have 20 floors at most. |

Refusals about a plan also have the `floor`.

## For the editor

The core also gives, without changing anything: the name and the height of each floor, its outside faces, where they line up with those of another floor and how far apart they are, what is too tall, and the
floors that a step is about.
