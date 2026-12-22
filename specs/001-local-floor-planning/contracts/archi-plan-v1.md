# Archi Plan JSON v1

## Exchange Format

Write `*.archi-plan.json` as RFC 8259 UTF-8 JSON with no byte order mark and unique
property names. Use `application/json` when a media type is needed. The top-level fields
are `format: "archi-plan"`, `version: 1`, `unit: "mm"`, and `project`. The
[portable Draft 2020-12 schema](archi-plan-v1.schema.json) uses local references.

Publish and distribute this contract, its schema, and sample files alongside the release
with permission for third parties to implement independent readers. The exported snapshot
includes accepted unsaved plan edits. Grants, file locations, camera settings, the undo
stack, and pending dimension edits are session state.

The local editor exports one snapshot through the authenticated
`GET /api/project/export` route. The route returns the JSON document directly and
rejects an open non-physical draft with HTTP 409. The export can proceed once the
draft is resolved or discarded.

## Coordinates and Inside Dimensions

- Use a right-handed Cartesian frame. Positive `x` points right and positive `y` points
  up in the default overhead view. Positive `z` is elevation. The level is at `z = 0`.
  The origin is local to the project.
- Point coordinates are decimal millimetres on a 0.001 mm grid. Entered measurements,
  thicknesses, heights, and offsets are whole millimetres. Compute an inside dimension
  from its two inside corner coordinates using Euclidean distance. Round the positive
  result to the nearest millimetre for display, with halves rounded up.
- `level.roomOutline` is null until a room perimeter exists. Otherwise its `corners`
  are ordered counterclockwise without duplicating the first corner. Consecutive IDs,
  including the wraparound pair, identify one `room-side` wall each. Their positions
  form its directed inside face. Persist the corner's `rightAngle` flag. The only array
  whose order defines geometry is `corners`.
- A room-side `measurement` is null until entered. `enteredMm` preserves the recorded
  laser reading. A `confirmed` reading equals the displayed inside dimension. A
  `recheck` reading remains available to compare against current geometry.

## Wall Footprints and Attachments

For each directed wall, left and right are relative to its start-to-end direction.

1. For a room-side wall, the left face is the inside segment. Offset its right support
   line outward by `thicknessMm`. Adjacent non-collinear walls share a seam from the
   inside corner to the intersection of their right support lines. The seam is at most
   eight times the greater adjacent thickness. At a straight collinear corner, extend
   the seam perpendicular to the shared direction through the common thickness.
   Unequal thicknesses leave a step in the exterior boundary.
2. A `centreline` wall has a `point` or `attachment` record at each end. Resolve an
   attachment on the chosen `hostWallId` face at `distanceMm` along the finite face from
   its selected trimmed endpoint. Measure towards the other face end. The `start` and
   `end` labels follow the host direction even when a join moves the physical face
   endpoint along its support line. Resolve hosts before dependents.
3. Offset a centreline's left and right faces by half its thickness. A free end has a
   perpendicular cap. An attached end has a cap formed by intersecting the two side
   lines with the host face, flush to that face. The partition approaches from outside
   the solid host on the selected face side. The full cap fits on its solid face
   interval without crossing an opening or corner seam. Wall height extends above the
   level. A reader can derive the footprints from the references and thicknesses.
4. An opening's near jamb is `offsetMm` along its host reference from the reference
   start. The far jamb is at `offsetMm + widthMm`. Use the inside segment for a
   room-side host and the resolved centreline for any other host. Cut through the
   full wall thickness between those perpendicular jamb planes from `sillMm` to
   `sillMm + heightMm` above the level. Doors have zero sill height.
5. A furniture item's `position` is its footprint centre. At rotation zero its width
   axis lies along positive `x` and its depth axis along positive `y`. Rotation is
   counterclockwise about positive `z`, in thousandths of a degree. Furniture sits on
   the level. Its dimensions define a bounding solid.

## Semantic Checks

In addition to the file schema, check coordinate grid alignment, unique IDs, contour
adjacency and winding, intersections, and side lengths of at least 1 mm. Verify that
right-angle locks are within 0.01° of perpendicular and confirmed readings agree with
the rounded dimension. Validate the derived footprints, finite attachment contacts,
acyclic host references, and the full horizontal and vertical extents of each opening.
The interiors of horizontal opening spans on the same host are disjoint.

## Examples

- The [reference room](reference-room.archi-plan.json) has four walls with a 4,000 ×
  5,000 mm inside rectangle, two openings, and two pieces of furniture. The door
  spans 900–1,800 mm on the south inside face and the window spans 1,500–2,700 mm on
  the east inside face.
- The [survey room](survey-room.archi-plan.json) has six inside sides of 5,000, 3,000,
  2,000, 2,000, 3,000, and 5,000 mm in ring order. Its angled partition starts on the
  left face of the south wall, 1,500 mm from that face's end, at `(3500, 0)`.
  One prior reading of 2,100 mm is marked for recheck against the current 2,000 mm.

## Compatibility

This is the pre-release v1 contract. It supersedes the earlier centreline-only draft.
After the first supported release, preserve v1 semantics and the ability to validate
v1 exports. A structural or semantic change requires a new version, an updated
contract, and migration guidance for existing readers. The Archi project save envelope
has a separate version and migration path.
