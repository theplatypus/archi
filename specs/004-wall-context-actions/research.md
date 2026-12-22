# Research: Wall Context Actions

## Wall creation and the Partition action

- **Decision** — Offer one Wall tool with an editable 300 mm starting thickness. Route the first wall of a blank plan and valid free-tip continuations of an open perimeter through the boundary path. A join to an existing wall interior, a segment independent of an existing open perimeter, or a segment drawn after closure uses the non-perimeter path. A host-interior target takes precedence over a free perimeter tip on the opposite end. Other gestures that extend a free perimeter tip follow boundary validation. A valid join to the middle of a host uses the automatic split path. Provide a separate contextual Partition action to split the selected segment without adding another wall.
- **Rationale** — One creation gesture supports continuing a plan after closure. Boundary and centreline references already persist roles and determine Slide eligibility independently of wall thickness. Reuse the same routing and target resolution for preview and commit, and keep the starting thickness for the current Build visit.
- **Alternatives considered** — A separate creation type or a new saved wall-kind field would repeat the distinction already represented by topology. Routing every segment through the boundary command would prevent closed-plan additions.

## Split, locks and wall settings

- **Decision** — Extract the interior split operation from `wall-split.ts` for both manual and connection-triggered splits. Extend the existing length lock command beyond closed contour sides to open boundary sides and non-perimeter walls. Keep the existing displayed millimetre rounding rule, preserve surviving locks when the perimeter opens, and use the existing deletion impact review. Apply height and thickness as one candidate.
- **Rationale** — Existing split behavior preserves connections and rebases hosted opening offsets. Domain validation already handles note-worthy cases such as right-angle constraints and openings.
- **Alternatives considered** — Route split through a temporary joining wall or apply height and thickness as separate commits. Both complicate validation and undo.

## Slide geometry

- **Decision** — Resolve the source wall on the base revision. Apply the requested vector in free mode or project it onto the normal of the original wall in perpendicular mode. Quantize one common result and translate both targets by that vector. Move shared point junctions once. Resolve face joins on their existing host faces where both target endpoints can be reached.
- **Rationale** — The 0.001 mm grid can introduce at most 0.0005 mm rounding per displacement coordinate. One common grid vector preserves length and orientation. A candidate that cannot follow the original joins and target endpoints fails validation.
- **Alternatives considered** — Drag endpoints separately, detach blocked joins, or solve for a different endpoint displacement. Those approaches could change dimensions, joins, or the requested destination.

## MCP integration and compatibility

- **Decision** — Add a Slide tool for non-perimeter walls under current project-scoped read-write grants. Use an explicit revision, wall ID, mode and signed millimetre vector. Keep legacy read shapes and add an opt-in constraints view for graph v2. Keep the existing door move contract.
- **Rationale** — The stdio adapter and loopback MCP API both use explicit tool dispatch. Extending both and checking revision, draft state, and authorization in the session queue gives the same atomic edit as the editor. Existing clients can continue reading both established plan versions.
- **Alternatives considered** — Add locks unconditionally to the closed output object or create a second Slide tool for perpendicular movement. The opt-in response preserves legacy validation and a single write contract keeps both modes consistent.
