# Project Persistence and Interoperability

## Native Project File

The native envelope is `{ format: "archi-project", version: 2, validated, draft }`.
The validated part is `{ plan, locks }`. Its `plan` uses the existing
[Archi Plan JSON v1 contract](../../001-local-floor-planning/contracts/archi-plan-v1.md).
The draft is null or the position overlay, working locks, and active intent described
in the [data model](../data-model.md). Both belong to one file. Pending choices,
computed diagnostics, and undo history are runtime state.

- Read a v1 native envelope with the existing decoder. Preserve all IDs, coordinates,
  attachments, and measurement records. Migrate each true `rightAngle` flag to an
  explicit perpendicular target of 90° or 270° from the saved turn. Preserve unlocked
  measurements as readings. Write v2 on the next save.
- Validate a v2 envelope before switching the open project. Apply full physical
  validation to `validated` and structural validation to `draft`. Recompute tentative
  diagnostics after opening. Reject missing or duplicate targets, bad references, and
  unsupported versions without replacing the open project.
- Preserve the existing ability to open supported v1 files at the current request
  limit. Size the v2 request allowance for the full valid plan and its bounded
  corner/lock overlay. Enforce the limit before replacing the active project.
- Keep prepare/saved semantics. The save response includes the exact captured aggregate,
  and acknowledgement marks that aggregate saved even if later edits have arrived.

## Views and Open Export

The 2D snapshot exposes validated geometry, lock values, and a distinct optional
draft overlay. The 3D preview receives validated geometry and labels the last
validated version while a draft is open. It picks up the repaired revision as soon
as that revision is accepted.

The public v1 JSON remains the exchange of validated geometry. Preserve its schema
and file semantics. Native-only explicit locks beyond the v1 perpendicular flags
and the draft overlay stay in the project file. The editor and the export boundary
require resolution or discard before offering a validated export.

## MCP Boundary

The [MVP MCP tools](../../001-local-floor-planning/contracts/mcp.md) use the
following rules for the local web service and its stdio adapter.

- `archi_get_plan` retains `revision` and its v1 `plan` payload. Add `mode` with
  `validated` or `unresolved-draft` so clients can identify the snapshot. The
  revision identifies the full current project state even when its validated
  geometry has not changed.
- `archi_move_door` checks the existing grant, then rejects writes with
  `DRAFT_UNRESOLVED` while a draft is open. Outside a draft use the shared
  validated command path, normal revision checking, and editor-visible undo.
- This feature exposes no new geometry mutation tool. Verify the read and rejected
  write against a local client when MCP is wired, and verify an accepted door move
  and its undo after resolution. Preserve the existing loopback and offline boundaries.
