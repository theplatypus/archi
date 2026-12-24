# Contract: Session

The session holds the open plan and its history. It is the only way to change the plan, for the editor now
and for MCP later. It doesn't depend on the browser, so it can also run without an open editor.

```text
Editor (user gestures)      MCP (agent commands, later)
            \                    /
             Command registry            names, schemas, capabilities, checks
                     |
             Session                     transactions, dry run, undo, revision, origin
                     |
             Plan                        corners, walls, room names
           /         |        \
      2D view   3D view (later)   Project file
```

## Transaction

Every change is a transaction, even when it holds a single command.

| Field | Meaning |
| --- | --- |
| `commands` | One or more commands from the [registry](commands.md), run in order |
| `origin` | `user`, or `agent` with the agent's name |
| `label` | Short description for the history, such as "Move wall" |
| `sessionId`, `baseRevision` | The session and revision the caller was looking at. Required for an agent |
| `dryRun` | When true, gives the full result and changes nothing |

**All or nothing**: each command is checked in turn. If one is refused, the whole transaction is refused, the
plan stays as it was, and the answer says which command failed and why.

**One undo**: an accepted transaction is one step in the history, however many commands it holds.

## Answers

| Answer | Contains |
| --- | --- |
| Accepted | The new plan, the new revision, and what was created and removed. A dry run gives the current revision |
| Refused | The position of the command, and the refusal from the registry |
| Outdated | The current session and revision, when `sessionId` or `baseRevision` isn't the current one. The caller reads the plan again |

A transaction that leaves the plan identical is accepted, but adds no step and keeps the revision.

## Undo and redo

- There is one history, shared by everyone. Undo reverses the latest step, whoever made it.
- Each step keeps its label and origin, so that the editor can tell agent edits apart (constitution,
  principle IV). Archi shows it in the names of undo and redo
  ([editor controls](../../003-mcp-server/contracts/editor.md)).
- A new step clears the redo list.

## Revision

- A number that goes up with every change, including undo and redo, and is never used twice in a session.
- Opening or creating a project starts a new session with a new session id and an empty history. An outdated
  caller can't mistake one project for another, because it gives both.
- Neither is stored in the project file.

## How a gesture uses the session

1. Each pointer movement sends a dry run from the current plan. The screen shows its result.
2. When it is refused, the editor looks for the nearest accepted position, still with dry runs.
3. Releasing sends the last accepted transaction for real. Escape sends nothing.

So the preview, the result and an agent's edit all go through the same code.

## Left for the MCP feature

Settled in [its own contract](../../003-mcp-server/contracts/session.md). These were the questions:

- The bridge between a local MCP server and the page open in the browser, or a session run by the server
  itself.
- What happens when an agent sends a change while the user is dragging.
- Which capabilities an agent is allowed to use, and on which projects.
