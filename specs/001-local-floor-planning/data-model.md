# Data Model: Local Floor Planning MVP

## Persistent Entities

| Entity | Fields | Relationships and rules |
|--------|--------|-------------------------|
| Project | `id`, `name`, `level` | Owns one level. IDs survive save, export, and MCP reads. |
| Level | `id`, `name`, `elevationMm`, `roomOutline`, `walls`, `openings`, `furniture` | Elevation is zero. `roomOutline` is null until a room perimeter is committed. |
| Room outline | `corners` | One simple counterclockwise ring. Array order defines adjacency, with implicit closure. |
| Inside corner | `id`, `position`, `rightAngle` | One point shared by both incident perimeter walls. A right-angle lock requires perpendicular incident sides, including reflex corners. |
| Wall | `id`, `reference`, `thicknessMm`, `heightMm` | The reference is a room side or a centreline. Thickness and height are positive. New walls default to 2,700 mm high. |
| Room-side reference | `kind: "room-side"`, `startCornerId`, `endCornerId`, `measurement` | Exactly one wall per consecutive corner pair. Its directed segment is the room-side face. |
| Measurement | `enteredMm`, `status` | Nullable until entered. Status is `confirmed` or `recheck`. The current inside dimension is derived from the two corners. |
| Centreline reference | `kind: "centreline"`, `start`, `end` | A freestanding wall or partition. Each end is a point or an attachment. The wall is centred on the resolved segment. |
| Point endpoint | `kind: "point"`, `point` | Stored plan coordinates for an unattached end. |
| Attached endpoint | `kind: "attachment"`, `hostWallId`, `face`, `referenceEnd`, `distanceMm` | References the host's `left` or `right` face and its oriented `start` or `end`. The world position is derived. |
| Opening | `id`, `kind`, `wallId`, `offsetMm`, `widthMm`, `heightMm`, `sillMm` | A door or window cut through its host. The door sill is zero. |
| Furniture item | `id`, `kind`, `position`, `widthMm`, `depthMm`, `heightMm`, `rotationMilliDegrees` | Position is the centre of its footprint. |
| Plan payload | `format`, `version`, `unit`, `project` | One committed project revision, used in project saves, exports, and MCP plan reads. |

Project, level, corner, and element IDs are unique within the project. Perimeter order and
wall direction are stable after creation. Normalise winding when committing the initial
contour. The open sketch gesture lives in the browser until its ring is committed.
See the [export contract](contracts/archi-plan-v1.md) for field and coordinate semantics.

## Inside Dimensions and Edit Commands

- Use millimetres. Store point coordinates on a 0.001 mm grid. Accept entered readings in
  whole millimetres and display the distance between adjacent inside corners rounded to the
  nearest millimetre, with halves rounded up.
- A dimension command carries the wall ID, fixed corner ID, target inside length, and base
  revision. The fixed corner must belong to that wall. Keep its saved position exactly.
  Place the opposite corner along the current bearing from the fixed corner at the new
  distance. Minimise total squared displacement of the remaining corners, subject to
  preserving the bearing of every side incident to a locked right angle. Solve the linear
  equality system with rank-aware constrained least squares. Reject inconsistent systems
  and candidates that reverse a constrained side.
- The right-angle drawing aid snaps a corner to perpendicular and persists its lock after
  validation. Setting a lock on an existing corner first proposes a perpendicular edit
  with the adjoining side selected by the user as the bearing to keep. Validate the rest
  of the outline and any existing locks before applying it.
- Quantize changed stored positions once. Check that the fixed corner is unchanged, the
  edited dimension rounds to the entered value, and each locked corner is within 0.01°
  of perpendicular with its turn preserved. Check positive area, CCW winding, at least
  1 mm per side, and a simple contour without non-adjacent contact or immediate backtracking.
  Use exact orientation tests on the integer grid for contour intersections. Validate joins,
  attached endpoints, and openings on the same candidate.
- Compare other recorded sides at display precision before publishing. A changed reading
  produces a revision-bound preview listing the recorded value and the before/after
  dimensions. A confirmed proposal changes those records to `recheck` and stores the edited
  side's new reading as `confirmed`. Recording a value that already matches the dimension
  confirms it without moving geometry. A user can re-enter or verify a matching reading to
  confirm it. Cancelled, stale, and invalid candidates preserve geometry and survey records.
  The fixed end is a choice for the command. The resulting coordinates, locks, and readings
  are persistent.

## Wall Footprints, Joins, and Openings

1. **Room walls.** The inside corners stay fixed on a thickness edit. Offset the exterior
   support line to the right by the wall thickness. At a non-collinear corner, intersect
   adjacent exterior support lines and share the seam from the inside corner to that
   intersection. Limit its length to eight times the greater adjacent thickness. At
   straight collinear joins use a perpendicular seam and an exterior step when thicknesses
   differ. Reject unstable, crossed, reversed, or otherwise invalid strips. Adjacent strips
   share their seam and the outer room boundary encloses the inside contour.
2. **Partitions.** Resolve hosts before dependents using an acyclic wall dependency graph.
   At most one attachment is allowed per centreline end. Determine its world point on the
   chosen host face using the stored distance from that face's actual trimmed reference end.
   Store the endpoint as the attachment alone. Offset the partition footprint half its
   thickness on either side of the resolved centreline. For an attached end, intersect both
   side lines with the host face to form a flush cap. The partition approaches from outside
   the solid host on the selected face side. Check the full contact segment against the
   finite face, joins, and openings. Reject missing hosts, dependency cycles, grazing
   caps, and offsets or contacts that no longer fit. Host motion and thickness edits rerun
   the same resolution before any geometry is committed.
3. **Openings.** Measure `offsetMm` from the host reference start along its direction, using
   the inside face for room-side hosts and the resolved centreline for other hosts. The
   jamb planes are perpendicular at `offsetMm` and `offsetMm + widthMm`. Check the full-depth
   cut lies within the host footprint, the vertical cut fits within the host height, and
   horizontal cut interiors for one host are disjoint. A proposal that invalidates a
   hosted opening or attachment is rejected with a reason.
4. **Views and exchange.** Feed the same joined footprints and opening cuts to SVG and the
   Three.js meshes. Clip wall geometry at jamb planes and emit wall solids below and above
   each opening as needed. Map model `(x, y)` to `(x, -y)` before SVG viewport transforms and
   `(x, y, z)` to Three.js `(x, z, -y) / 1000`. Derive dimensions and wall footprints from
   the persisted references. A blank plan has no plan meshes.

## Runtime Entities and Transitions

| Entity | Fields | Lifetime |
|--------|--------|----------|
| Project session | Instance ID, current snapshot, revision, saved baseline | Opens at revision zero. Reopening the same file creates a new instance. |
| Edit proposal | Instance ID, base revision, command, candidate snapshot, affected dimensions | Local to the editing session. Valid only at the original revision. |
| Undo entry | Prior snapshot and origin (`editor` or `mcp`) | One per successful edit. Undo restores that snapshot as a new revision. |
| MCP grant | Random token, project instance ID, scope (`read` or `read-write`) | The local service revokes it on grant removal, project replacement, or shutdown. |

The local service serializes edits, validates the entire candidate in its command queue,
and publishes one new snapshot with one undo entry. A confirmation rechecks the proposal's
revision and instance. Editor and MCP changes share opening and attachment validation.
A read returns the current committed snapshot, which includes accepted unsaved edits.

A project file is a versioned `.archi` JSON envelope with `format: "archi-project"`,
`version: 1`, and `plan` containing the full Archi Plan JSON v1 payload. On open, validate the
envelope, apply any supported migration, and validate both structure and geometry before
replacing the active plan. The browser acknowledges the exact saved snapshot on successful
file close. Pending saves belong to the originating instance. An export captures the
current snapshot independently of save status. Close and switch actions retain the
existing Save, Discard, or Cancel flow.
