# Data Model: MCP Server

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/bridge.md](contracts/bridge.md)

The plan and the project file don't change. Nothing below is saved.

## Connection (in the page)

| Field | Meaning |
| --- | --- |
| `state` | See below |
| `code` | 12 characters out of `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, random. Only while it is shown |
| `name` | What the assistant calls itself: plain text, 1 to 40 characters, without line breaks. Longer ones are cut, empty ones become "Assistant" |
| `permission` | `change` ("Look and change", offered first) or `look` ("Look only") |

```text
        open the panel            right proof             Connect
  off ─────────────────▶ code ─────────────────▶ asking ─────────────▶ on
   ▲   close the panel     │   Refuse, close,       │   Disconnect,    │
   └───────────────────────┴───── tools closed ─────┴── tools closed ──┘
```

- Opening the panel makes a new code each time. A code is used once.
- `permission` starts at `change` for each connection and can be switched in `asking` and `on`.
- Opening or creating a project keeps the connection. Closing or reloading the page ends it.
- From `code`, tools of another version give a message in the panel, and the state stays `code`.

## Connection (in the tools)

At most one page. `none`, `asked` (the right page has proved itself, the user hasn't answered) or `on`. A new `connect` that
succeeds closes the previous page's connection, with the reason `replaced`.

## Version of the plan

`<session id>.<revision>`, such as `mb2x8k-1.14`. The assistant gives it back as it is. It is current when both parts are those of the
open session.

## Change (in the page)

| Field | Rule |
| --- | --- |
| `commands` | 1 to 200 [commands](../001-draw-and-reshape/contracts/commands.md) |
| `label` | What is shown and kept in the history: 1 to 60 characters, plain text. The title of the command when there is only one |
| `version` | Required. The version of the plan that the assistant has seen |
| `origin` | `agent`, with the name of the connection. Set by the page, never by the assistant |

**Order of the checks**, all in the page:

1. The connection is `on`. Otherwise the message is ignored.
2. The permission allows it: with `look`, everything whose capability isn't `read` is refused, unless it is only a try. A lock
   is never hidden inside another change: commands whose capability is `lock` are refused next to other ones (FR-016).
3. No gesture is in progress. Otherwise it waits, first come first served, for at most 10 seconds.
4. The version is current, checked after the wait.
5. The commands themselves, by the session.

**Gestures that make it wait**: `dragging`, `sliding`, `widening`, and `drawing` once the wall has its start.

## Undo by the assistant

Allowed when the latest step of the history is by an agent with the same name, and the version is current. The user's undo and redo
don't change.

## News (in the editor)

What the last change by an assistant did, for 4 seconds: `name`, `label`, and the ids of the walls and openings to highlight. A newer
one replaces it. Undo and redo remove it.

A wall is highlighted when it is new, when it isn't on the same line as before (0.01 mm), or when its thickness, its kind or its lock has
changed. An opening is highlighted when it is new, or when its place in the home, its size, its kind or another setting has changed.

## Typing while a change arrives

| In progress | Then |
| --- | --- |
| Size of a wall or an opening | The text and choices stay, and are checked on the new plan. The field closes only if what it measures is gone |
| Thickness, setting of an opening | The same |
| Room name | The text stays. The name goes to the room around the same point |
| A field in which nothing was typed yet | It shows the new value, selected, so that applying it doesn't bring the old one back |
| Tool without a gesture (placing, splitting, drawing before the start) | The tool stays, and its preview is computed again at the pointer |
