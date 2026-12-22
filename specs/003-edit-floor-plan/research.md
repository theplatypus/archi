# Research: Edit an Existing Floor Plan

## Wall connectivity and room boundaries

**Decision** — Make named junctions and directed wall segments the canonical model.
Keep survey-boundary membership and wall reference profile explicit. Expose one
optional, ordered closed contour to the existing survey and lock logic. Commit each
completed segment during initial layout. Keep the current pointer leg transient.
A valid open or empty plan is an ordinary project state.

**Rationale** — The current ordered room ring requires one wall per consecutive
corner pair, and current wall removal rewires the next wall. Opening a perimeter
must leave the other segments in place. A surviving inside-face wall must still
build outward from that face. Detached walls keep their resolved reference
endpoints. Coincident coordinates alone cannot establish connectivity when
snapping is disabled.

**Alternatives considered** — Representing an open perimeter as an unresolved draft
would disable export and MCP writes. Converting surviving perimeter walls to
centrelines would shift their solid footprints. A general planar arrangement
would add face discovery and multi-room semantics beyond this feature. [CGAL 2D
Arrangements](https://doc.cgal.org/latest/Arrangement_on_surface_2/classCGAL_1_1Arrangement__2.html)

## Split stations, openings and contacts

**Decision** — Split by projected station on the directed reference span. Reuse an
existing endpoint when the preview selects it. Retain the upstream segment ID and
allocate a new downstream ID. Rebase openings and attachments from their resolved
pre-edit positions. Join both pieces at a shared junction and evaluate the new cap
against the continuous host face across the seam. Use fractional millimetres in
the v2 exchange for rebased stations.

**Rationale** — A split can preserve geometry and still change a downstream
opening's offset from its host start. Integer-only stations would drift for
diagonal splits. Testing a new cap against just one child segment would reject
valid T-junctions at the seam. Opening checks need the full contact interval,
including any crossing into the other child segment.

**Alternatives considered** — Coordinate proximity implies false connectivity.
A blind midpoint cut can move an opening or detach a wall despite preserving
the overall host length. Retaining the whole host under one ID would prevent
independent selection and edits.

## Gesture and transaction boundaries

**Decision** — Use pointer capture on the stable SVG root and transform coordinates
through the current SVG matrix. Rank snap candidates deterministically in screen
space. Render the selected target and affected walls before release. Submit one
revision-bound explicit intent, and share pure geometry validation between local
preview and the authoritative server. Reuse the constraint worker for edits that
need compensation and the existing confirmation and undo flow for one atomic commit.

**Rationale** — Pointer capture preserves a drag when SVG children are replaced
or the pointer leaves the viewport. The same candidate can be displayed and
committed without a second snap search. Server validation protects against stale
geometry after a concurrent editor or MCP edit. The client can clear an active
gesture without modifying the project.

**Alternatives considered** — Choosing a fresh target on release can change the
promised join. Per-frame production requests add queue contention and expose
transient geometry to other readers. Copying physical validation into the editor
risks disagreement with accepted geometry. [W3C Pointer Events](https://www.w3.org/TR/pointerevents3/)
· [SVG coordinate transforms](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Scripting#converting_pointer_coordinates_to_user_units)

## Archive, exchange and MCP evolution

**Decision** — Introduce native envelope v3 and a published v2 exchange schema.
Migrate native v1 and v2 from their decoded snapshots, including legacy locks
and supported drafts. Keep v1 for losslessly representable exports. Advertise
optional `planVersion: 2` on the existing MCP read tool, preserve legacy default
reads when the plan is representable, and fail explicitly with migration guidance
otherwise. Preserve the existing door move interface and authorization.

**Rationale** — V1 cannot encode junction identity, an open inside-face perimeter
or the topology of joined split siblings. Replacing v1 fields in place would
break validators. Keeping a lossless legacy projection preserves existing clients
where possible and makes the format boundary visible where they must upgrade.

**Alternatives considered** — Flattening topology to coincident points loses
connection identities. Putting graph data in a sidecar breaks independent recovery
from a single exchange file. An additional tool per topology action would exceed
the editor-only mutation scope. [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12)
