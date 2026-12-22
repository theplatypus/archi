# Data Model: Edit an Existing Floor Plan

## Persistent Entities

| Entity | Fields and relationships |
| --- | --- |
| Plan | `format: "archi-plan"`, `version: 2`, `unit: "mm"`, and `project`. Retain the single level, IDs, elevation and furniture model. |
| Level | Existing identity and furniture plus `junctions`, `walls`, `openings`, and nullable `roomBoundary`. |
| Junction | Stable `id` and an `anchor`. Use a free `point` or a derived `face` anchor. `rightAngle` projects the native perpendicular constraint for an eligible surveyed corner and is false elsewhere. Multiple ends share a junction by ID. Independent ends may have equal coordinates. |
| Face anchor | `hostWallIds` in reference order, `face: "left" \| "right"`, `referenceEnd: "start" \| "end"`, and nonnegative `distanceMm` along the resolved contiguous host face. A migrated anchor references one wall. Its resolved point may differ from the host reference line. |
| Wall segment | Stable `id`, `start` and `end` referencing distinct junction IDs, `profile: "inside-face" \| "centreline"`, `boundaryMember`, positive `thicknessMm` and `heightMm`, and nullable `measurement`. End records carry `junctionId` and may specify a face `contact` at a shared junction. |
| Face contact | Ordered `hostWallIds` and `face` for one incident end. The axis and cap use the selected face at the shared junction's station. Host spans may include both collinear children at a split. They encode incidence and contact across a seam independently of the cap polygon. |
| Surveyed room boundary | `roomBoundary: { wallIds }` for one simple CCW directed cycle of inside-face boundary members. `null` for incomplete, disconnected or absent boundary. Angle corner IDs are junction IDs in cycle order. |
| Measurement | Existing `enteredMm` and `status: "confirmed" \| "recheck"`, available for closed-room sides. A split removes the reading for the original full side and leaves unaffected readings unchanged. |
| Opening | Existing unique ID, kind, current `wallId`, offset and dimensions. `offsetMm` remains relative to the resolved directed host start. |
| Native project | `format: "archi-project"`, `version: 3`, `validated: { plan, locks }`, `draft`. Native locks and draft overlay remain separate from the public plan. |

A plain endpoint resolves to its junction anchor. A contacted endpoint additionally
uses the face point at the junction's host station. Resolve these physical points
and caps without changing logical junction identity. The branch's reference end
at the face defines its opening offsets. Along a split, the two through segments
share the reference junction and seam; the terminating branch meets the chosen
solid face. At an existing terminal corner, resolve the selected eligible host face
and its available solid interval from the approach and incident walls. Treat
ambiguous or non-fitting contacts as invalid.

`profile` controls thickness direction independently of boundary membership.
An inside-face wall has its reference on the left face and thickness to the right,
including when detached from a closed room. A centreline wall offsets both faces.
Boundary-tagged fragments remain identifiable after deletion. Only an explicit
closure or reconnection of eligible boundary fragments can restore the room
projection. Interior partition cycles cannot become the surveyed room. Clear
room-only measurements when the cycle opens and do not resurrect them on closure.

## Validation and Precision

- Unique IDs, valid junction and host references, minimum physical wall length
  of 1 mm, existing coordinate bounds and a 0.001 mm point grid. Reject newly
  introduced invalid overlaps or crossings, with explicit contacts as the supported
  joins. Preserve previously accepted legacy geometry on migration.
- A graph cycle is valid. A cycle in dependencies needed to resolve face anchors
  and contacts is invalid. Resolve hosts before dependents and deduplicate only
  explicit shared junctions.
- V2 rebased stations can use fractional millimetres on the 0.001 mm grid.
  For diagonal splits, quantize the projected point once and verify both child
  spans against the original support line and preserved openings and contacts.
  Cap geometric displacement from rebasing at 0.01 mm and keep values equivalent
  at displayed precision. Evaluate the sibling seam as a shared face for contacts.
  Reject a candidate that cannot satisfy these rules.
- Keep an opening only if its full cut fits on one surviving segment. Reject cuts
  touched by the split or overlapping the proposed cap, including across a seam.
  Rebase its offset from its old near jamb without altering its ID or extents.
  Remap off-seam host connections from resolved world positions. A connection at
  the split station reuses the junction and retains its resolved face point.
- For closed contours, reuse existing fixed reference and compensation rules.
  Reject splits of actively locked side lengths until unlocked. Preserve locks
  at eligible surviving targets only when satisfied. A collinear split junction is
  a 180° angle with no automatically assigned lock. Review measurements affected
  by endpoint movement using the existing workflow.
- On deleting a wall, remove its hosted openings together. Detach dependent ends
  at their last resolved points if the deleted wall supported that contact.
  Preserve unrelated incidences and resolve remaining caps against the new graph.
  Opening the boundary clears its measurements and contour locks. Show those
  effects before committing when there are dependent records.

## Runtime Entities and Transitions

| State or object | Purpose |
| --- | --- |
| Gesture | Pointer ID, base instance/revision, source endpoint, last pointer, snap setting and current candidate. Runs in the browser only. |
| Candidate | Explicit target, affected wall outlines and diagnostics. May reference a verified solver candidate. Preview and hover are transient. |
| Delete review | Opaque ID with base instance/revision, authoritatively derived dependent IDs and removals, and immutable candidate. |
| Accepted revision | Atomic plan graph, lock state and draft state. One undo entry per accepted segment, deletion, split addition or endpoint move. |

Cancel and conflict leave the accepted revision and undo history intact. Recompute
dependent geometry from the full candidate before publish. Undo restores the whole
prior topology and its IDs. Valid open and empty states remain usable in 2D, 3D,
native files, export and authorized reads. When a non-physical draft is open,
keep its existing recovery workflow and block structural graph edits until it is
resolved or discarded.
