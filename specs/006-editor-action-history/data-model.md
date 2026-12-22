# Data Model — Editor Action History

## Project editing session

- **Instance ID** identifies one loaded or newly created project. Opening or creating a project rotates this ID, sets a fresh baseline, and clears history.
- **Revision** increases on each accepted state change or successful traversal. Restoring an old state creates a new revision.
- **Sequence** orders published snapshots, including save acknowledgement when the revision stays the same.
- **Saved baseline** is the state last acknowledged as persisted. Dirty status compares the current state against this baseline and is independent of the history cursor.

## History timeline

The timeline owns a baseline ProjectState, entries in commit order, and a cursor in the inclusive range from zero to the entry count. The current state is the baseline at zero and the preceding entry's post-edit state elsewhere. Store immutable full states including validated geometry, locks, and drafts. Do not copy archived states into editor snapshots.

Each entry has a stable, session-local ID, an action kind, a readable target descriptor, an editor or MCP origin, and the complete accepted post-edit state. Capture descriptors when accepting an edit so deletion, compensation, and later renaming preserve the original intent. A compound edit creates one entry. Derive applied status from whether the entry is before the cursor.

## State transitions

| Operation | Effect |
|-----------|--------|
| Accepted different edit | Truncate the undone suffix, append one entry, advance the cursor and revision, and publish. |
| Cancelled, rejected, or no-op edit | Preserve state, revision, cursor, and entries. |
| Undo with an applied entry | Move the cursor back one position, advance revision, and publish the restored full state. |
| Redo with an undone entry | Move the cursor forward one position, advance revision, and publish the restored full state. |
| Traversal unavailable at a valid revision | Return the current snapshot with no mutation or publication. |
| Traversal at a stale revision or from a replaced instance | Reject before changing state. |
| Save acknowledgement | Update only the saved baseline and publish. |
| Open or create | Replace session state and baseline, clear the entries, reset cursor and revision, and publish with a new instance ID. |

Keep entry IDs unique within the project instance even after a redo suffix is dropped. ProjectState, saved files, exports, and MCP results keep their existing representations.
