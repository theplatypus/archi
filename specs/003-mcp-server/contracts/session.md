# Contract: What Changes in the Session

Completes the [session contract](../../001-draw-and-reshape/contracts/session.md). Its section "Left for the MCP feature" is settled here.

| Left open | Settled |
| --- | --- |
| The bridge, or a session run by the server | The bridge: the page keeps the only session ([bridge.md](bridge.md)) |
| A change while the user is dragging | It waits for up to 10 seconds, in the editor ([data-model.md](../data-model.md)). The session doesn't know about gestures |
| Which capabilities and projects | `read` always. The rest with "Look and change". Only the project open in the connected page |
| Opening and saving files | Never by an assistant |

**New**: `undoOwn`, for an agent, with its name, the session and the revision. It is refused with `not-yours` when the latest step isn't by that agent, and `outdated` like any
change. The user's undo doesn't change.

**Unchanged**: transactions, dry runs, answers, revisions, one history for everyone.
