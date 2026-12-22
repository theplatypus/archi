# Research — Editor Action History

## Session ownership and state

**Decision** — Keep one linear history in ProjectSession. Use a baseline ProjectState, accepted post-edit states, and a cursor. Give entries stable session-local IDs and capture their action and target descriptors at commit.

**Rationale** — The session already serializes writes, compares complete states for no-ops, publishes ordered snapshots, and retains prior states for Undo. A cursor can reuse complete states for both directions and truncate only the undone suffix on an accepted edit. Existing states encompass accepted geometry, locks, and non-physical drafts.

**Alternatives considered** — Two stacks work but require moving state and metadata together and merging them for display. Replaying commands could recalculate constraint and topology results and restore a different state. A browser-owned log would miss MCP edits and diverge across editor tabs.

## Edit descriptions

**Decision** — Capture intent at the accepted command boundary and pass structured action, target, and origin metadata into the session commit. Preserve that intent in pending choices through acceptance.

**Rationale** — Topology changes and compensation can affect multiple objects in one user action. A deleted target can be identified using its pre-edit state. The browser can render readable labels from a small descriptor without reverse-engineering graph changes or exposing internal IDs.

**Alternatives considered** — State diffs can describe incidental changes as primary actions. A generic revision label fails to distinguish ordinary edits.

## Editor transport and interaction

**Decision** — Extend existing editor snapshots with compact history metadata and add a Redo route using the Undo route's authorization, revision checks, and response flow. Render a read-only list alongside the existing controls.

**Rationale** — Project reads, mutation responses, and the NDJSON stream already converge on the latest snapshot. Including history and plan in a single update keeps statuses correct during edits from MCP or another editor tab. Existing session origin data remains available to the Undo control.

**Alternatives considered** — A separate History fetch introduces synchronization and stale-response handling. Entry navigation would change the clarified interaction.

## MCP verification fixture

**Decision** — Verify the MCP requirement with an authorized door move and a rejected stale write. Treat the wall move in User Story 1, scenario 4 as an example of a committed MCP edit.

**Rationale** — The current published MCP write tool moves doors. The same origin, visibility, and undo assertions are runnable for that tool.

**Alternatives considered** — Adding an MCP wall-move tool would change the published tool surface. A mocked origin alone would miss the local authorization and update stream.
