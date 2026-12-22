---
description: "Implementation tasks for editing an existing floor plan"
---

# Tasks: Edit an Existing Floor Plan

**Inputs** — [Specification](spec.md), [plan](plan.md), [research](research.md),
[data model](data-model.md), [editor contract](contracts/editor.md),
[interop contract](contracts/interop.md) and [validation guide](quickstart.md).

**Tests** — The specification defines independent tests and measurable acceptance
scenarios. Write each story's tests before its implementation and confirm the
expected initial failures.

**Format** — `[ID] [P?] [Story?] Description`. Paths in tasks are relative to the
Archi package root. `[P]` identifies work that can run concurrently in the groups
listed below.

## Phase 1: Setup

- [X] T001 Add reusable witnesses in `tests/fixtures/topology-projects.ts` for the legacy rectangle, two-host split with a downstream door, diagonal host, hosted deletion, open chain and shared junction. Reuse the published reference fixtures and the existing unresolved-draft fixture.

## Phase 2: Foundational

- [X] T002 [P] Write native round-trip and migration tests in `tests/integration/topology-migration.test.ts` for v1/v2 input, v3 reopen, stable independent and shared endpoints, legacy face anchors, retained locks and draft intent, invalid files and exact write acknowledgements.
- [X] T003 [P] Write graph projection tests in `tests/unit/wall-topology.test.ts` for closed, open and empty states, inside-face wall extents, explicit junction incidence, invalid references, host-resolution cycles and unchanged legacy geometry.
- [X] T004 Define the canonical plan, graph and native state types in `src/domain/plan.ts` and `src/domain/constraints/state.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Plan.format`, `Plan.version`, `Plan.unit`, `Plan.project`, `Level.junctions`, `Level.walls`, `Level.openings`, `Level.roomBoundary`, `Junction.id`, `Junction.anchor`, `Junction.rightAngle`, `Wall segment.id`, `Wall segment.start`, `Wall segment.end`, `Wall segment.junctionId`, `Wall segment.profile`, `Wall segment.boundaryMember`, `Wall segment.thicknessMm`, `Wall segment.heightMm` and `Wall segment.measurement`.
- [X] T005 [P] Implement junction lookup, graph validation and the optional ordered survey contour in `src/domain/wall-topology.ts` and `src/domain/room-outline.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Surveyed room boundary.roomBoundary` and `Surveyed room boundary.wallIds`, and [data-model.md](data-model.md#validation-and-precision) for grid, length and topology checks.
- [X] T006 [P] Define and dispatch schema validation for both plan versions in `specs/003-edit-floor-plan/contracts/archi-plan-v2.schema.json` and `src/domain/plan-format.ts`. Reuse the v1 validator. Model — [data-model.md](data-model.md#persistent-entities) for `Plan.version`, `Junction.anchor`, `Opening.kind`, `Opening.offsetMm` and the existing opening dimensions, with grid and station validation from [data-model.md](data-model.md#validation-and-precision).
- [X] T007 Resolve free and derived endpoints, directed wall profiles, shared faces, joined caps and opening cuts in `src/domain/attachments.ts`, `src/domain/wall-footprints.ts`, `src/domain/openings.ts` and `src/domain/project-geometry.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Face anchor.hostWallIds`, `Face anchor.face`, `Face anchor.referenceEnd`, `Face anchor.distanceMm`, `Wall segment.contact`, `Face contact.hostWallIds`, `Face contact.face` and `Opening.wallId`. Preserve accepted legacy geometry and distinguish graph cycles from host dependency cycles.
- [X] T008 [P] Adapt survey readings, corner locks and unresolved draft coordinates to the closed-contour projection in `src/domain/survey-dimensions.ts`, `src/domain/constraints/contour.ts`, `src/domain/constraints/locks.ts`, `src/domain/constraints/draft-outline.ts` and `src/domain/constraints/draft-diagnostics.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Measurement.enteredMm`, `Measurement.status` and `Junction.rightAngle`. Keep valid open boundaries separate from unresolved drafts.
- [X] T009 [P] Implement validated v1/v2 native migration and v3 encoding in `src/domain/project-format.ts` and wire them into `src/local-server/project-files-api.ts`. Preserve stable IDs, legacy geometry, locks and unresolved draft intent. Model — [data-model.md](data-model.md#persistent-entities) for `Native project.format`, `Native project.version`, `Native project.validated` and `Native project.draft`.
- [X] T010 Implement graph-aware session snapshots, candidate publishing and one-step undo in `src/local-server/project-session.ts`, `src/local-server/survey-api.ts` and `src/local-server/draft-api.ts`. Keep writes in the existing authorized revision flow and block structural edits during unresolved drafts. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Accepted revision`.
- [X] T011 Adapt the existing SVG and 3D views, dimension panels and wall selection to the common projection in `src/web/main.ts`, `src/web/editor-2d/canvas.ts`, `src/web/editor-2d/dimensions-panel.ts`, `src/web/editor-2d/wall-panel.ts`, `src/web/preview-3d/meshes.ts` and `src/web/preview-3d/view.ts`. Verify legacy views with `tests/e2e/preview.spec.ts` and the foundational tests.
- [X] T012 Add a lossless legacy projection in `src/domain/export-plan.ts` and use it in the existing v1 read paths in `src/local-server/export-api.ts` and `src/local-server/mcp-api.ts`. Reject unrepresentable v1 requests with the documented version guidance and preserve draft guards. Model — [data-model.md](data-model.md#persistent-entities) for `Level.roomBoundary`, `Junction.anchor`, `Wall segment.profile` and `Opening.offsetMm`.

**Checkpoint** — Legacy projects, including unresolved drafts, reopen with the
same geometry and surveyed values. Both views consume the shared projection.
Undo restores the full graph and native state.

## Phase 3: User Story 1 — Delete a Wall or Door (P1)

**Goal** — Delete doors and walls during initial layout or later editing, review
dependent effects and keep the surviving layout editable.

**Independent test** — Delete a door and inspect the continuous host. Delete a
perimeter wall, edit a surviving segment and reopen the saved open boundary.
Cancel a dependent deletion, then confirm and undo it once.

### Tests

- [X] T013 [P] [US1] Test deletion, continuous wall geometry, detachment at resolved endpoints, dropped readings and locks, last-wall deletion and exact undo in `tests/integration/topology-deletion.test.ts`. Exercise impact review, cancellation and stale confirmation through the [editor contract](contracts/editor.md#authorized-operations).
- [X] T014 [P] [US1] Cover door and wall deletion from a reopened room and initial layout, cancelled drawing, visible impact review and continued editing of the open boundary in `tests/e2e/topology-deletion.spec.ts`.

### Implementation

- [X] T015 [US1] Implement incremental initial-layout commits, closure and explicit boundary reconnection in `src/domain/topology-edits.ts` and register the `add-wall` command for free ends and existing boundary junctions in `src/domain/survey-commands.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Wall segment.boundaryMember` and `Surveyed room boundary.roomBoundary`.
- [X] T016 [US1] Implement door removal and deterministic wall-deletion candidates in `src/domain/topology-edits.ts` and `src/domain/survey-commands.ts`. Resolve dependency effects before mutation, preserve unaffected references and clear room-only records when the perimeter opens. Model — [data-model.md](data-model.md#persistent-entities) for `Opening.wallId`, `Wall segment.contact`, `Wall segment.measurement` and `Surveyed room boundary.roomBoundary`.
- [X] T017 [US1] Bind delete previews, confirmation, cancellation and atomic undo to the existing authorized editor flow in `src/local-server/survey-api.ts` and `src/local-server/server.ts`. Return dependent IDs and labels from the immutable candidate. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Delete review`.
- [X] T018 [US1] Expose selection delete actions and impact review in `src/web/editor-2d/objects-panel.ts`, `src/web/editor-2d/wall-panel.ts`, `src/web/api.ts` and `src/web/main.ts`. Commit completed initial segments and let cancel return to selection with completed segments intact.
- [X] T019 [US1] Run the deletion walkthrough in `specs/003-edit-floor-plan/quickstart.md` and the story tests in `tests/integration/topology-deletion.test.ts` and `tests/e2e/topology-deletion.spec.ts`. Check editable open and empty states, restored dependency IDs and unchanged history after cancellation.

## Phase 4: User Story 2 — Add a Wall and Split an Existing Wall (P1)

**Goal** — Add a wall to an existing or reopened plan and split eligible
interior joins while preserving hosted geometry and connections.

**Independent test** — Join the interiors of two hosts in the reopened reference
rectangle. Select four resulting host segments, check that the door has the
same world position on its downstream host and undo once.

### Tests

- [X] T020 [P] [US2] Write geometry and editor command tests in `tests/unit/topology-split.test.ts` and `tests/integration/topology-split.test.ts` for one and two splits, existing connections at the split station, existing junction reuse, diagonal rebasing, locked lengths, cap overlap, zero-length children and atomic undo.
- [X] T021 [P] [US2] Cover drawing after reopen, selecting each resulting segment, visible join rejection and undo in `tests/e2e/topology-split.spec.ts` against the [editor contract](contracts/editor.md#authorized-operations).

### Implementation

- [X] T022 [US2] Implement reusable host splitting and approved endpoint joins in `src/domain/wall-split.ts`. Preserve directed spans and profiles, update boundary ordering, reuse an existing junction at an endpoint and reject invalid or locked splits. Model — [data-model.md](data-model.md#persistent-entities) for `Junction.id`, `Wall segment.start`, `Wall segment.end`, `Wall segment.thicknessMm`, `Wall segment.heightMm` and `Surveyed room boundary.wallIds`.
- [X] T023 [US2] Rebase openings and connections from their previous resolved locations and validate shared caps in `src/domain/wall-split.ts` with the shared attachment and opening validators. Preserve object IDs, retain off-seam locations and rejoin coincident connections. Model — [data-model.md](data-model.md#persistent-entities) for `Opening.id`, `Opening.wallId`, `Opening.offsetMm`, `Face anchor.distanceMm`, `Face contact.hostWallIds` and `Measurement.status`, and [data-model.md](data-model.md#validation-and-precision) for diagonal precision and opening clearance.
- [X] T024 [US2] Execute a new segment and both candidate splits as one revision in `src/domain/survey-commands.ts` and `src/local-server/survey-api.ts`. Validate the combined graph, contacts, openings and surviving locks before publish. Keep error feedback and undo at the aggregate boundary.
- [X] T025 [US2] Add post-closure wall drawing, explicit end targets and join preview in `src/web/editor-2d/canvas.ts`, `src/web/editor-2d/wall-placement.ts` and `src/web/main.ts`. Send the displayed target, render the resulting segments independently and explain invalid joins without committing.
- [X] T026 [US2] Run SC-002 using `tests/e2e/topology-split.spec.ts` and the witness in `specs/003-edit-floor-plan/quickstart.md`. Verify the downstream host-relative offset, unchanged world jamb and complete restoration in one undo.

## Phase 5: User Story 3 — Drag a Wall End With or Without Snapping (P1)

**Goal** — Make endpoints identifiable and support live snapped and free preview
with a stable commit target, including movement of shared junctions.

**Independent test** — Hover and drag near a host, commit the indicated
join and undo it. Repeat with snapping disabled and compare the free preview to
the saved endpoint. Cancel a third drag and compare the unchanged revision.

### Tests

- [X] T027 [P] [US3] Test target ranking at multiple zoom levels, ties, switch-off at a stationary pointer, shared junction motion, invalid targets, stale release and solver compensation in `tests/unit/topology-snap.test.ts` and `tests/integration/topology-drag.test.ts`.
- [X] T028 [P] [US3] Cover hover enter/leave, pointer capture, live toggle and preview equality, interior split reuse, free placement and cancellation through real pointer input in `tests/e2e/topology-drag.spec.ts` against the [editor contract](contracts/editor.md#interaction-and-precision).

### Implementation

- [X] T029 [P] [US3] Implement deterministic screen-space target ranking and free placement in `src/web/editor-2d/snap-targets.ts`. Use the radius, eligibility, tie rules and coordinate projection from the editor contract. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Candidate`.
- [X] T030 [P] [US3] Implement shared-junction movement and exact-target join intent in `src/domain/wall-split.ts` and register `move-endpoint` in `src/domain/survey-commands.ts`. Reuse the split operation and preserve physical validation and existing incidence. Model — [data-model.md](data-model.md#persistent-entities) for `Junction.id`, `Junction.anchor` and `Wall segment.junctionId`.
- [X] T031 [US3] Route constrained closed-contour drags through the existing pinned solver and the review in `src/local-server/survey-api.ts`. Pin the displayed requested point, keep the target junction and reject stale solver results or invalid physical candidates.
- [X] T032 [US3] Implement the SVG pointer lifecycle, visible hover/focus and outlines, live snap toggle and exact release in `src/web/editor-2d/endpoint-drag.ts`, `src/web/editor-2d/canvas.ts`, `src/web/editor-2d/editor.css` and `src/web/main.ts`. Coalesce previews, cancel on the contract's lifecycle events and discard stale previews. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Gesture` and `Candidate`.
- [X] T033 [US3] Run the snapped, free, shared, invalid and cancelled scenarios in `tests/e2e/topology-drag.spec.ts` and `specs/003-edit-floor-plan/quickstart.md`. Verify the final preview matches the committed position and the undo or refusal matches the prior snapshot.

## Phase 6: Polish and Cross-Cutting Validation

- [ ] T034 [P] Write interop tests in `tests/integration/topology-interop.test.ts` and `tests/e2e/topology-interop.spec.ts` for v1 compatibility, draft guards, explicit v2 reads and export, migrated save/reopen and SC-004 view and topology agreement. Include a post-split door move, stale revision, deleted door and visible undo through stdio.
- [ ] T035 [P] Publish the v2 field guide in `specs/003-edit-floor-plan/contracts/archi-plan-v2.md` and a topology witness in `specs/003-edit-floor-plan/contracts/split-room.archi-plan.json`. Use the [interop contract](contracts/interop.md) and [data model](data-model.md) for independent reconstruction and units.
- [ ] T036 [P] Wire v2 and compatibility export in `src/domain/export-plan.ts`, `src/local-server/export-api.ts`, `src/local-server/server.ts`, `src/web/api.ts` and `src/web/files/export-file.ts`. Default the editor to v2 and preserve the legacy GET contract, accepted unsaved snapshot and local file guards.
- [ ] T037 [P] Advertise and handle MCP plan version negotiation in `src/mcp/tools.ts`, `src/mcp/verify.ts` and `src/local-server/mcp-api.ts`. Keep the authorized move API unchanged and resolve the current host for a surviving door. Extend the public usage guide in `specs/001-local-floor-planning/contracts/mcp.md` with legacy retry guidance.
- [ ] T038 Package both schemas, field guides and example plans through `scripts/build.mjs` and update `scripts/distribution-readme.md`. Check the extracted artifact offline with the native file flows and bundled stdio client.
- [ ] T039 Execute SC-004 against the three accepted edits in `tests/e2e/topology-interop.spec.ts` and the [quickstart](quickstart.md). Validate exports with an independent JSON Schema reader and record recovered geometry and browser/MCP outcomes in `tests/e2e/topology-release-results.md`.
- [ ] T040 Measure participant completion for SC-001 and SC-003 and warmed 2D and 3D performance with a 100-element plan. Record timings, observed failures and any unrun checks in `tests/e2e/topology-release-results.md`.

## Dependencies and Execution Order

```text
Setup → Foundation → US1: delete and edit open boundaries
                           → US2: add and split hosts
                                 → US3: drag, snap and cancel
                                       → offline interoperability and release checks
```

- **Foundation** — T002 and T003 can run together after T001. T005 and T006 can
  run together after T004. T007 requires T005. T008 and T009 can run together
  after T005–T007. Then integrate T010–T012.
- **US1** — T013 and T014 can run together. Complete T015–T018 in order for the
  open drawing and deletion workflow before T019.
- **US2** — T020 and T021 can run together after the foundation. T022–T025 reuse
  US1's completed segment command and editor review flow. The US2 test starts
  from a fixture and does not require user-performed deletion.
- **US3** — T027 and T028 can run together after the foundation. Run T029 and
  T030 together after T022–T024. T031 requires T030. T032 integrates T029–T031.
  The US3 test starts from a prepared plan and does not require user-performed
  wall insertion.
- **Release** — Write T034 before T036–T037. T034 and T035 can run concurrently
  after the foundation against prepared fixtures. T036 and T037 can run
  concurrently after T012 and T034. Run T038 once the v2 artifacts and routes
  are ready. Run T039 and T040 after all three stories, in sequence when recording
  to the same results file.

### Parallel Examples by Story

| Story | Concurrent work |
| --- | --- |
| US1 | T013 covers authoritative deletion and review contracts while T014 covers deletion in the browser. |
| US2 | T020 covers split geometry and command effects while T021 covers reopened-project selection and undo. |
| US3 | T029 builds screen-space snap ranking while T030 implements exact graph mutations after the split primitive is available. |

## Implementation Strategy

The first independently demonstrable increment is US1 after the foundation.
Verify door removal, wall-deletion review, undo and continued editing after
the perimeter opens. Deliver US2 next using the same wall command and the shared
geometry resolver. Deliver US3 using the same exact-target split operation.
All three stories remain P1 for the feature release, followed by the offline
interop and acceptance checks.
