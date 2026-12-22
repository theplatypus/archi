# Project Persistence, Export and MCP Contract

## Native project compatibility

Write `{ format: "archi-project", version: 3, validated, draft }`.
`validated` contains the v2 plan and existing native locks. `draft` is null
or the existing unresolved overlay expressed by stable junction IDs. Load native
v1 and v2 with their existing validators before migration. Retain wall, corner,
opening and furniture IDs, wall reference directions and resolved geometry.
Reuse legacy corner IDs as junction IDs and derive stable, collision-safe IDs
for legacy independent ends. Convert a legacy connection to a one-host face
anchor. Do not merge old independent ends by coordinate equality. Map lock and
draft references and keep the original intent and validated baseline. Reject
invalid documents before replacing the open project. Advance the saved baseline
only after successful native file write.

## Open exchange

Publish an immutable Archi Plan JSON v2 schema and field guide alongside v1. The v2
UTF-8 document contains only `format: "archi-plan"`, `version: 2`, `unit: "mm"`
and `project`. The level graph follows the [data model](../data-model.md):
junction IDs and anchors, directed wall ends and reference profile, contacts
and survey-boundary membership, opening hosts, offsets and furniture. Face
anchors and contacts carry ordered host IDs and face orientation. Fractional
stations use 0.001 mm precision. Readers reconstruct wall solids, joined caps and
openings with the published orientation, projection and precision rules. Neither
exchange version includes the native locks array, unresolved overlay, credentials,
file paths, camera, pending operations or undo history. V2 can retain the legacy
right-angle meaning through the boundary projection and compatible angle flags.

Keep the authenticated `GET /api/project/export` route. Accept
`?planVersion=2` for an exact current v2 snapshot. The editor uses v2 by default
and may expose v1 as a compatibility choice. Existing unversioned callers or
explicit v1 callers receive v1 only when it preserves the full representable plan.
Return a documented 409 `PLAN_VERSION_REQUIRED` with v2 guidance otherwise.
Check the unresolved-draft guard first and retain its existing 409 response. Both
versions use the same immutable accepted snapshot including unsaved edits. Valid
open or empty plans may use v2. Keep the current browser save and overwrite guards.

A v1 projection must round-trip to equivalent editable topology and physical
geometry at the model's declared precision, including host and join semantics.
Coincident independent ends, newly shared nodes or a v2-only reference that would
lose that distinction or geometry cannot be approximated in v1. Retain the
existing v1 schema and examples for legacy readers.

## Local MCP

| Tool | Compatibility and response |
| --- | --- |
| `archi_get_plan` | Existing `{}` keeps the v1 default. Add optional `planVersion: 2` for the canonical v2 graph and advertise v1/v2 output variants in discovery. Success retains `{ revision, mode, plan }`, on both versions. If v1 is unavailable, return `PLAN_VERSION_REQUIRED` and instruct the client to retry with `planVersion: 2`. |
| `archi_move_door` | Preserve `{ doorId, offsetMm, expectedRevision }` and `{ revision, doorId, offsetMm }`. Resolve the surviving door by ID on its current segment and interpret the integer input from that segment's reference start. Reject deleted IDs, stale revisions, out-of-bounds or obstructed cuts and draft-time writes with existing errors. |

MCP reads during an unresolved draft still return the requested compatible
validated baseline and `mode: "unresolved-draft"` when representable. Apply the
same project-scoped grants and door validation as the MVP. Add no topology write
tool. Keep the stdio transport local and update the reference client to exercise
both legacy and opt-in read modes. Document the retry for old clients and test
successful moves, rejected moves and one-step undo from the real client.
