# Contract: Command Registry

The complete list of what can be read or changed in a plan. The editor uses it today, and MCP tools will be
generated from it later. Commands are run by the [session](session.md), never directly.

## What the registry holds for each command

| Field | Use |
| --- | --- |
| `name` | Stable name, such as `move-wall`. It becomes the MCP tool name |
| `title`, `description` | What it does, its units and its effects, written for someone who can't see the screen |
| `input` | Schema of the inputs. It checks them and produces the JSON Schema that agents read. Unknown inputs are refused |
| `capability` | `read`, `edit`, `lock`, `delete` or `replace`. With "Look only", an assistant may only use `read` ([MCP tools](../../003-mcp-server/contracts/tools.md)) |
| `run` | Takes a plan and valid inputs, returns a new plan or a refusal. It never changes the plan it was given |

The registry can be listed, so that a caller discovers every command without knowing Archi's code.

Commands know nothing about the screen, the pointer, files or the browser. Lengths and positions are in
millimetres.

## Commands

| Name | Capability | Inputs | Result | Requirements |
| --- | --- | --- | --- | --- |
| `describe-plan` | read | None | Corners, walls, sizes of each face, rooms with names and areas, total area | FR-019, FR-026 |
| `start-plan` | replace | `rectangle`, `l-shape` or `blank` | A new plan | FR-001, FR-002 |
| `add-wall` | edit | Two ends, kind, thickness | One more wall | FR-003, FR-005, FR-006 |
| `move-wall` | edit | Wall, distance sideways | Neighbours stretch. A neighbour in line gives a connecting wall | FR-007, FR-009, FR-011 |
| `move-corner` | edit | Corner, position | An attached corner stays on its wall | FR-008, FR-009 |
| `attach-end` | edit | Free corner, corner or place along a wall | The end is joined. Joining a corner removes the free one. Refused when the corner has several walls or is attached already | FR-008 |
| `set-size` | edit | Wall, side, from and to as `describe-plan` lists them, length, end that moves, keep the angles | The size reads the length to within 0.01 mm | FR-021 |
| `split-wall` | edit | Wall, distance from its start | Two walls in line, unlocked | FR-010 |
| `set-thickness` | edit | Wall, thickness | The reference line stays in place | FR-024 |
| `set-locked` | lock | Walls, locked or not | Only the lock changes | FR-017 |
| `delete-walls` | delete | Walls | Corners without a wall go too. Attached walls get a free end | FR-025 |
| `name-room` | edit | A point in the room, name | An empty name restores the default | FR-027 |

**Ends of a wall**: an existing corner, a place along a wall (wall and distance from its start), or a new
point.

**Ids**: `add-wall`, its new points, and `split-wall` accept ids for what they create, so that a later command
of the same transaction can refer to it. Without one, the next free id is used. An id already in use is
refused. The result lists everything that was created and removed.

## After every command

Attached corners follow their wall, connecting walls of zero length disappear, room names follow their
room, and all the rules in [data-model.md](../data-model.md) are checked. An attached corner with a single
wall follows in that wall's direction. With several walls, it moves to the nearest point.

A connecting wall is one between two walls in line, which means within about 10° of each other. Any other wall that gets this short is refused, so that a
move never deletes it.

## Locks

- Only `set-locked` can turn a lock on. New walls from any other command are unlocked, including both halves
  of a split and connecting walls.
- A locked wall refuses every command that would move its ends, change its thickness, split it or delete it.
- `start-plan` replaces the whole plan, locked walls included, because one undo restores it.

## Refusals

| Refusal | Contains |
| --- | --- |
| Unknown command | The name |
| Invalid inputs | Each wrong input and what was expected |
| Unknown wall, corner or room | The id or point |
| Impossible plan | The reason from [data-model.md](../data-model.md) and the wall that causes it |

## Not commands

Selection, zoom, Snap, Sizes, panels and tools belong to the editor, because they don't change the plan.
Opening and saving files belong to the application around the session. An assistant can do neither:
it reads what is selected, and nothing more ([MCP tools](../../003-mcp-server/contracts/tools.md)).
