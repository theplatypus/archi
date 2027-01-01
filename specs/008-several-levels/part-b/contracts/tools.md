# Contract: MCP Tools for Levels

This adds to the [tools for floors](../../contracts/tools.md). The chat beside the plan and assistants online use the same ones.

| Tool | Declared as | Permission needed |
| --- | --- | --- |
| `add-step`, `move-step-line`, `move-step-point`, `set-level` | Changes, not destructive | Look and change |
| `delete-steps` | Destructive | Look and change |

They come from the [commands](commands.md), can be used in `change-plan` and `try-change`, and each is one step to undo.

## Changed results

- `created` and `removed` of a floor can have steps. A change that adds a step also gives where its raised side is.
- The cause of a refusal can be a step. It is said to be on its floor.
- What the user has selected can be a step, or a level with a point inside it.
- Warnings stay as they are, and count with the heights of levels. Changing a height can cause them too.

## Changed instructions

- A level is a part of a floor at its own height. A floor is a storey. "Lower the living room by 30 cm" is a level, "add a floor above" isn't.
- For a whole room, use `set-level` with a point inside it. Only draw a step for a part of a room.
- Heights count from the main height of the floor, and those of windows and furniture from the level that they stand on.
- After `add-step`, the smaller side is the one that got the height. Check with the point in the answer that it is the one the user means.
- Call a level by its room and height, such as "the lower part of the living room", and not by its point.

## Between the page and the tools

The selection, the results and the refusals in the [messages](../../../003-mcp-server/contracts/bridge.md) change. So Archi gets version 0.6.0 and the relay number 4. Older tools are refused with the existing message.
