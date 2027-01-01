# Contract: MCP Tools for Window Openings

This changes the [tools](../../003-mcp-server/contracts/tools.md) that come from the [commands](commands.md). None is added, and permissions stay. The chat
beside the plan uses the same ones.

## Reading

In `describe-plan`, each window also has `type`, `hinges`, `opensTo` and `alsoTilts`. The description says:

- what each type is, and which of the other fields it uses
- that `left` and `right` are those of the wall, facing its end, and that the `sizes` of a room name the wall and the side that face it. So a
  window opens into a room when its `opensTo` is that side

## Changing

The descriptions of `place-opening`, `set-opening` and `move-opening` say:

- the types of each kind of opening, and that `alsoTilts` is for windows only
- that a window opens into the room when nothing else is said, and to the `right` of its wall when it has a room on both sides or on neither
- that a window that goes to another wall keeps opening into the room, or out of it
- that a French window is a window with `aboveFloor` 0

## Versions

| Between | Change |
| --- | --- |
| The page and the downloaded tools | Archi 0.4.0. Tools of another version are refused with the existing message |
| The page and the relay | Number 2. A page with number 1 is told to save and reload, as in the [relay contract](../../006-online-version/contracts/relay.md#number) |

The messages themselves don't change.
