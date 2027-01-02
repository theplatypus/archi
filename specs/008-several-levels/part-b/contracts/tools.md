# Contract: MCP Tools for Levels

This adds to the [tools for floors](../../contracts/tools.md). The chat beside the plan and assistants online use the same ones.

| Tool | Declared as | Permission needed |
| --- | --- | --- |
| `add-step`, `move-step-line`, `move-step-point`, `set-level` | Changes, not destructive | Look and change |
| `delete-steps` | Destructive | Look and change |

They come from the [commands](commands.md), can be used in `change-plan` and `try-change`, and each is one step to undo.

## Changed results

- `created` and `removed` of a floor can have steps. A change that adds a step also gives `raised`: for each new step, `step` with the `x` and `y` of a point in the side that got the height.
- The cause of a refusal can be a step. It is said to be on its floor. When two steps would cross, it is the older one.
- What the user has selected can be a step, with its `id`, or a level, which has no id: its `kind`, and the `x` and `y` of a point inside it.
- An opening that gets another height above the floor because a level changed is in the plan that is read next, and not in the warnings.
- Warnings stay as they are, and count with the heights of levels. Changing a height can cause them too.

## Changed instructions

- A level is a part of a floor at its own height. A floor is a storey. "Lower the living room by 30 cm" is a level, "add a floor above" isn't.
- For a whole room, use `set-level` with a point inside it. Only draw a step for a part of a room.
- Heights of levels count from the main height of the floor. `aboveFloor` of openings and furniture counts from the level beside or under them.
- Changing a level moves furniture up or down with it, and leaves openings at their place in the wall. If a door should stand on the new floor, set its `aboveFloor` to 0.
- After `add-step`, the smaller side is the one that got the height. Check with the point in the answer that it is the one the user means.
- Call a level by its room and height, such as "the lower part of the living room", and not by its point.

## Between the page and the tools

The selection, the results and the refusals in the [messages](../../../003-mcp-server/contracts/bridge.md) change. So Archi gets version 0.6.0 and the relay number 4. Older tools are refused with the existing message.
