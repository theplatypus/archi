# Local MCP Contract

## archi_slide_partition

Discover the tool through `tools/list`. It requires an active read-write grant for the current project.

| Required input | Meaning |
| --- | --- |
| `partitionId` | Current non-perimeter wall ID, obtained through the graph read. The tool and input retain the planned names. |
| `expectedRevision` | Nonnegative safe integer from the current plan read. |
| `mode` | `free` or `perpendicular`. |
| `dxMm`, `dyMm` | Finite signed displacement components in plan axes, each within the supported plan coordinate bounds. |

Reject unknown fields. Free mode uses the requested vector. Perpendicular mode projects that vector onto the normal of the original wall. In either mode, round the resulting vector once to the 0.001 mm plan grid and apply that same vector to both endpoints. Rounding may introduce at most 0.0005 mm of error per axis. The editor previews the rounded movement, and MCP reports the applied vector. A vector that rounds to zero leaves the plan and undo history unchanged. Both use the same domain operation as editor preview and commit.

Successful structured content returns `revision`, `partitionId`, `mode`, `appliedDxMm`, `appliedDyMm`, and `changed`. A valid zero displacement returns `changed: false` and the existing revision. A changed result advances the revision once and creates one MCP-origin undo entry. Openings move with the wall and existing joins are preserved.

| Failure | Condition |
| --- | --- |
| `ACCESS_DENIED` | A grant is missing, invalid, revoked, scoped to another project, or read-only. |
| `STALE_REVISION` | The request targets an older revision. |
| `DRAFT_UNRESOLVED` | The session has an unresolved draft. |
| `INVALID_ARGUMENT` | Invalid arguments, missing segment, or a wall ineligible for Slide. |
| `INVALID_GEOMETRY` | A join, geometry, opening, or lock rule prevents the requested move. Explain the conflict without exposing internals. |

Errors preserve the plan, revision and undo history. Use the existing stdio error convention and the serialized session write path.

## Read and existing writes

`archi_get_plan` accepts `{ "planVersion": 2, "includeLocks": true }` with an authorized read or read-write grant for a graph read with a top-level `locks` array of validated lock records. The graph exposes perimeter and non-perimeter wall roles through its existing profile and boundary membership, dimensions in millimetres, and opening hosts by wall ID. Keep default and existing v2 reads on their established shape. Use output schema variants to validate both response forms. Keep `archi_move_door` inputs and result compatible and validate against the current host after split or Slide.
