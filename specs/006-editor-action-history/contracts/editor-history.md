# Editor History Contract

## Editor snapshot

Existing authenticated project reads, mutation responses that return snapshots, and the NDJSON project event stream carry the same history view for a given snapshot.

| Field | Semantics |
|-------|-----------|
| `history.entries` | Newest commit first. Each item includes its session-local ID, readable action and affected target, editor or MCP origin, and applied or undone status. |
| `history.canUndo`, `history.canRedo` | Availability from the same cursor as the entry statuses. |
| `undoOrigin` | Preserve the existing field and derive it from the next undoable entry. |

The editor applies its existing sequence ordering. History contains metadata only. The published MCP read and write results preserve their existing shape.

## Undo and Redo

`POST /api/project/undo` and `POST /api/project/redo` use the existing local-editor authentication and origin checks. Both accept the current JSON revision token with `instanceId` and `revision`. Run each request through the session queue. A successful response is HTTP 200 with the current snapshot. An unavailable step at a valid revision returns the unchanged snapshot. A stale token returns HTTP 409 with the existing conflict response. Authorization, malformed-request, and origin failures follow the current browser API rules.

## User interaction

- History is a keyboard-operable disclosure beside Undo and Redo. Opening and dismissing it take one action each and leave the plan and edit controls unchanged.
- The list uses readable action and target labels, textual applied and undone statuses, and an MCP origin indicator. Empty history has a visible message. Entry clicks have no effect.
- Disable unavailable traversal buttons. After a successful traversal, use the normal snapshot update to redraw the 2D and 3D views, refresh History, and update the status feedback.
- Pending reviews and local previews use the editor's existing invalidation rules on revision change. Project replacement clears the rendered entries, including entries received from another editor tab.
