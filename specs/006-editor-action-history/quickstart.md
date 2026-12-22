# Quickstart — Validate Editor Action History

Run these checks once the feature is implemented. Use Node.js 24, desktop Chrome, and the local environment and fixture conventions from the [existing editor quickstart](../003-edit-floor-plan/quickstart.md).

```sh
npm ci
npm run typecheck
npm test
npm run test:web
npm run serve:local
```

Run the server in a separate terminal if needed. Open the launch URL it prints. Install dependencies and Chrome before disconnecting external networking for the offline checks.

## History and traversal

1. Create a fresh project and open History. It takes one action and shows an empty state. Undo and Redo are disabled. Close History in one action.
2. Commit three distinguishable edits, such as adding a wall, adding a door, and moving the door. Reopen History. Verify one readable entry per edit, newest first. Click an entry and verify the plan and controls stay the same.
3. Leave History open and undo two edits. Confirm that the undone entries remain visible with text statuses. Identify the next undo and redo from the list. Redo twice and compare the drawing and 3D preview with their original results at each step. Verify stable entries and no duplicates.
4. Undo again. Try a cancellation, a rejected edit, and an edit that leaves the state unchanged. Verify that Redo is still available and the list is unchanged. Commit a different edit and confirm the abandoned entries disappear and Redo is disabled.
5. Exercise a committed edit involving locks or a non-physical draft. Compare geometry, locks, and draft status before the edit, after Undo, and after Redo. Issue traversal requests carrying the same revision and verify only the first available transition succeeds. See the [editor contract](contracts/editor-history.md).

## MCP and offline verification

1. Create a write grant from the Local MCP panel. Run `npm run verify:mcp -- --grant-file /absolute/path/to/grant.json --plan-version 2` to list the doors. Repeat with `--door-id <id> --offset-mm <offset>`, using a different valid offset on the host wall. Verify that the open list shows the door move with its MCP origin and that Undo and Redo restore the exact door positions.
2. Issue a stale-revision MCP write. Verify rejection with no change to History, Redo availability, or plan. Use a second editor tab to confirm that accepted changes propagate through the project update stream.
3. With external networking disconnected and loopback available, create a plan, make edits, undo one edit, and save. Verify History remains available. Reopen the file and verify that the saved geometry appears in both views and History is empty.
4. Run the existing structured export and independent-reader checks. Verify units, scale, and exported elements. Open a supported older file and verify it starts with empty History.
