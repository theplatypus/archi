---
description: "Implementation tasks for Wall Context Actions"
---

# Tasks: Wall Context Actions

**Input** — `specs/004-wall-context-actions/`

**Prerequisites** — [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [editor contract](contracts/editor.md), and [MCP contract](contracts/mcp.md)

**Tests** — The independent checks below follow the specification and [quickstart](quickstart.md). Paths are relative to the Archi package directory. `[P]` identifies work that can proceed alongside another indicated task once the listed dependencies are met.

## Phase 1 — Setup

- [X] T001 Confirm the feature branch and active Spec Kit feature, install the locked Node.js 24 dependencies, and run the baseline typecheck and unit suite using `.specify/feature.json`, `package.json`, and `package-lock.json`. Record baseline failures before editing.

## Phase 2 — Foundational

- [X] T002 [P] Consolidate the existing boundary versus centreline role check for consumers of `src/domain/wall-topology.ts`, preserving graph profile, boundary membership, and round-trip semantics per [Wall segment.reference](data-model.md).
- [X] T003 [P] Establish the common selected-segment action surface in `src/web/editor-2d/wall-panel.ts` and `src/web/editor-2d/editor.css`. Render only actions that have been wired, give them accessible names, and support dismissal on selection change.
- [X] T004 Confirm the shared revision, preview, validation, and undo integration points in `src/local-server/survey-api.ts`, `src/local-server/project-session.ts`, and `src/web/api.ts`. Preserve the existing draft and origin handling when routing the feature's edits, following [State transitions](data-model.md#state-transitions).

## Phase 3 — User Story 1: Select and edit a wall (P1)

**Goal** — Select a segment, change its height and thickness, and delete it from the contextual menu.

**Independent test** — Select each of two walls and clear selection. Edit both dimensions, reject an invalid edit, cancel a delete with an impact warning, then confirm and undo the deletion.

- [X] T005 [P] [US1] Implement one atomic dimension edit in `src/domain/survey-commands.ts` and `src/domain/plan-format.ts`, reusing the existing geometry and opening checks for [Wall segment.height and Wall segment.thickness](data-model.md). Leave the reference and identity intact.
- [X] T006 [P] [US1] Connect selected-wall highlighting, action-menu targeting, and dismissal in `src/web/main.ts` and `src/web/editor-2d/canvas.ts`. Ignore stale actions when the selected segment no longer exists.
- [X] T007 [US1] Wire Settings validation, unit conversion, cancellation, and atomic submission in `src/web/editor-2d/wall-panel.ts` and `src/web/api.ts` after T005–T006. Show only height and thickness fields.
- [X] T008 [US1] Route Delete through the impact review and existing cascade in `src/web/editor-2d/wall-panel.ts` and `src/domain/topology-edits.ts`. Preserve cancellation, detachment, room measurement updates, undo, and [Opening.host wall ID](data-model.md) handling.
- [X] T009 [US1] Run the US1 independent test, the last-wall deletion, and the 2D/3D dimension checks from `specs/004-wall-context-actions/quickstart.md`.

## Phase 4 — User Story 5: Draw walls on a new or existing plan (P1)

**Goal** — Use one Wall tool to create or repair a perimeter and add a wall to an existing plan.

**Independent test** — Close a perimeter and then draw a joined interior wall with the same tool. Check joins, thickness and save/reopen. Verify Slide eligibility after US4.

- [X] T010 [P] [US5] Route Wall placement from the base plan and resolved targets in `src/web/editor-2d/wall-placement.ts`, `src/domain/wall-placement-command.ts`, and `src/domain/topology-edits.ts`. Preserve [Wall segment.reference and Wall segment.thickness](data-model.md). Reuse open perimeter continuation and close logic, route host-interior joins ahead of free perimeter tips, and route additions to closed plans to the non-perimeter path, and pass the entered thickness to either command. Use the same routing for preview and commit.
- [X] T011 [P] [US5] Implement the single Build → Wall action and thickness validation, unit display, and per-visit reset in `src/web/editor-2d/build-menu.ts` and `src/web/editor-2d/editor.css`. Follow [Build selection.starting thickness](data-model.md).
- [X] T012 [US5] Wire Wall placement, preview, snapping, existing automatic host splits, and cancellation in `src/web/main.ts` and `src/local-server/survey-api.ts` after T010–T011. Keep incomplete drawings off the undo stack.
- [X] T013 [US5] Run the single-tool perimeter and post-closure addition scenarios in `specs/004-wall-context-actions/quickstart.md`. Verify two interior host joins, retained closed perimeter, default and custom thicknesses, invalid input, cancellation, and save/reopen. Check role-based Slide eligibility after US4.

## Phase 5 — User Story 2: Partition a selected wall at a chosen point (P2)

**Goal** — Add a shared draggable junction at a selected interior station without changing the existing outline.

**Independent test** — Use Partition at an off-center location, select both segments, drag the shared handle, and verify rehosted openings and undo. Try a locked wall, endpoint, and opening span.

- [X] T014 [P] [US2] Extract the reusable split operation and add manual split validation in `src/domain/wall-split.ts` and `src/domain/survey-commands.ts`. Preserve [Wall segment.ID, Wall segment.reference, Wall segment.height, Wall segment.thickness, Wall junction.anchor, Opening.ID, Opening.host wall ID, Opening.offset, Opening.width, Opening.height, Opening.sill, and Length lock.target ID](data-model.md). Keep the upstream ID, allocate a downstream ID, remap joins and hosts, and reject splits through excluded points or constraints.
- [X] T015 [P] [US2] Implement selected-wall placement, candidate marker, and retry or cancellation state in `src/web/editor-2d/canvas.ts`. Use the selected wall's interior station and retain the target on a rejected click.
- [X] T016 [US2] Connect the contextual Partition action, topology preview, and revision-checked click commit in `src/web/main.ts` and `src/local-server/survey-api.ts` after T014–T015. Route subsequent handle drags through `src/web/editor-2d/endpoint-drag.ts`.
- [X] T017 [US2] Run horizontal, vertical, diagonal, attached, hosted-opening, constrained, cancellation, and undo checks in `specs/004-wall-context-actions/quickstart.md`. Retest automatic splits caused by joins.

## Phase 6 — User Story 3: Lock a wall's length (P2)

**Goal** — Toggle a length lock from the selected segment's menu and visibly identify it.

**Independent test** — Lock a wall, try direct and indirect edits that alter length, apply legal settings, then unlock and repeat the previously blocked move.

- [X] T018 [P] [US3] Extend length-lock target resolution and validation to open boundary walls, closed boundary walls, and non-perimeter walls in `src/domain/constraints/contour.ts`, `src/domain/constraints/locks.ts`, and `src/local-server/survey-api.ts`, following [Length lock.target ID, Length lock.kind, and Length lock.length value](data-model.md). Keep contour-specific angle behavior, preserve locks on surviving segments when the perimeter opens, remove a deleted segment’s lock, and use one undoable edit per toggle.
- [X] T019 [P] [US3] Add the visible state and Lock Length or Unlock Length action to `src/web/editor-2d/wall-panel.ts`, using the existing lock command and accepted snapshot.
- [X] T020 [US3] Verify the toggle, save/reopen, both blocked length changes, a successful settings edit, and undo. Verify deletion removes only the deleted segment’s lock when a perimeter opens using `specs/004-wall-context-actions/spec.md` and `specs/004-wall-context-actions/quickstart.md`.

## Phase 7 — User Story 4: Slide a non-perimeter wall (P2)

**Goal** — Translate a non-perimeter wall in free or perpendicular mode with shared editor and MCP validation.

**Independent test** — Move a joined non-perimeter wall with a door using both modes in the editor and an authorized stdio client. Compare vectors, joins, opening placement, revision, error handling, origin, and one-step undo.

- [X] T021 [P] [US4] Implement the shared Slide operation in `src/domain/partition-slide.ts` using [Slide candidate.wall ID, Slide candidate.mode, Slide candidate.requested vector, Slide candidate.applied vector, Slide candidate.affected geometry or rejection, Wall junction.anchor, Opening.host wall ID, Opening.offset, and Length lock.length value](data-model.md). Project before quantizing one common vector; preserve both resolved ends, joins, opening placement and constraints; return zero movement without a change.
- [X] T022 [P] [US4] Add the Slide schemas, tool discovery and stdio dispatch in `src/mcp/tools.ts` and `src/mcp/stdio.ts`, following `specs/004-wall-context-actions/contracts/mcp.md`. Keep both existing read response shapes and introduce the opt-in v2 lock view.
- [X] T023 [P] [US4] Implement the pointer and Shift gesture in `src/web/editor-2d/partition-slide-drag.ts`, following [Slide candidate.project instance, Slide candidate.revision, Slide candidate.mode, and Slide candidate.requested vector](data-model.md). Recompute on Shift changes without pointer movement, and cancel on Escape or pointer cancellation.
- [X] T024 [US4] Wire the Slide operation to editor preview, contextual eligibility, and one commit in `src/local-server/survey-api.ts`, `src/web/editor-2d/wall-panel.ts`, and `src/web/main.ts` after T021 and T023. Render affected neighbors and rejection reasons. Reject stale confirmation and preserve revision and undo on zero movement.
- [X] T025 [US4] Dispatch Slide and the optional lock read in `src/local-server/mcp-api.ts`, using `src/local-server/mcp-grants.ts` and `src/local-server/project-session.ts` after T021–T022. Allow lock reads with an authorized read or read-write grant. Require a current-project write grant for Slide and check revision and draft state inside the queue. Validate the full candidate, report the applied vector and outcome, and commit changing edits once with MCP origin. Preserve the existing door move contract.
- [X] T026 [US4] Update tool-catalog verification in `src/mcp/verify.ts` and exercise both modes through stdio, including rejected and zero moves, read-only lock access and Slide rejection, read compatibility, current-host door moves, and editor undo, using `specs/004-wall-context-actions/quickstart.md`.
- [X] T027 [US4] Verify live Shift switching and a diagonal Slide in both editor and MCP within 0.0005 mm per axis of the ideal vector. Check identical endpoint displacement, unchanged length and orientation, successful point joins and blocked face joins using the specified fixtures, hosted opening offsets, constraint and stale-edit rejection, and one-step undo in `specs/004-wall-context-actions/quickstart.md`. Verify that a locked non-perimeter wall can Slide, including save/reopen and undo. Confirm that thickness changes never alter Slide eligibility.

## Phase 8 — Polish and cross-cutting validation

- [X] T028 Run typecheck, unit, integration, and Playwright suites using `package.json` and `playwright.config.ts`. Update existing test expectations for the expanded tool catalog and compatible read schemas in `tests/integration/mcp-contract.test.ts` and `tests/e2e/mcp.spec.ts`.
- [X] T029 Execute the offline package, legacy project compatibility, save/reopen, and independent structured export checks using `src/domain/project-format.ts` and `specs/004-wall-context-actions/quickstart.md`.
- [ ] T030 Reconcile observed results against FR-001–FR-011 and SC-001–SC-005 in `specs/004-wall-context-actions/spec.md`, including the five-participant discoverability check. Record any verification that required a separate environment or participant group.

## Validation results

- Type checking, 72 unit and integration tests, and 15 Chrome tests passed. The browser suite includes contextual Partition, Shift switching on a diagonal wall, and MCP authorization, revision rejection and undo.
- The extracted local package passed create, save, reopen, 3D, export, and local stdio read with non-loopback browser requests blocked and file pickers supplied by the test. An independent Python JSON Schema and geometry check confirmed the exported millimetre scale, seven walls, the door host and width, and the 180 mm added wall.
- T030 remains open for SC-001. The five-participant discoverability trial needs a participant group.

## Dependencies and execution order

Setup → Foundation → US1 and US5 → US2, US3, and US4 → cross-cutting validation. US1 establishes the menu for the later actions. US5 can use the foundational menu and existing drawing commands without requiring any new contextual action. US2 and US3 can be exercised on existing projects. US4 can use previously drawn non-perimeter walls, with the US5 role and thickness check repeated after both stories land.

Within each story, finish domain and UI work before their integration and run the independent check after integration. The following pairs or groups work in separate files within each phase:

| Story | Parallel example |
| --- | --- |
| US1 | T005 domain dimensions and T006 selection integration |
| US5 | T010 placement routing and T011 Build menu |
| US2 | T014 topology and T015 placement interaction |
| US3 | T018 validation and T019 menu action |
| US4 | T021 geometry, T022 public tool contract, and T023 gesture |

Across stories, coordinate changes to shared files such as `src/web/main.ts`, `src/web/editor-2d/wall-panel.ts`, and `src/domain/survey-commands.ts`. Parallelize the marked work within each phase first.

## Implementation strategy

1. **MVP** — Complete setup, foundation, and US1 to demonstrate contextual selection, atomic settings, and safe deletion on existing plans.
2. **P1 creation** — Add US5 to draw perimeter and additional walls using one Wall action with editable thickness.
3. **Geometry and constraints** — Deliver US2, US3, and US4 in independently verified increments.
4. **Release validation** — Run the complete offline and MCP quickstart and review the success criteria.
