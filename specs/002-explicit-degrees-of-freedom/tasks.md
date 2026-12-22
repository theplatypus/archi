---
description: "Implementation tasks for Explicit Degrees of Freedom"
---

# Tasks: Explicit Degrees of Freedom

**Input** — [Specification](spec.md), [plan](plan.md), [research](research.md),
[data model](data-model.md), [editor contract](contracts/editor-constraints.md),
[interop contract](contracts/project-interop.md), and [quickstart](quickstart.md).

**Tests** — Implement the independent tests and acceptance scenarios specified for each story.
Run the story’s new tests before its implementation and confirm the expected failures.

## Format: `[ID] [P?] [Story] Description`

Paths are relative to the `archi/` package root. `[P]` identifies separate work that
can run concurrently in the groups listed under Dependencies & Execution Order.
Model citations point to canonical field definitions and constraints.

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 [P] Configure the existing local build to bundle and locate a Node worker entry in `scripts/build.mjs` and `src/local-server/constraint-worker.ts`. Preserve the existing typecheck, unit test, browser test, and local launch commands.
- [X] T002 [P] Add reusable rectangle, U, triangle, L, and legacy save fixture builders in `tests/fixtures/constraint-projects.ts` from the exact witnesses in `specs/002-explicit-degrees-of-freedom/quickstart.md` and the existing reference room.

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T003 Define the immutable aggregate, lock types, and draft records in `src/domain/constraints/state.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Project state.validated`, `Project state.draft`, `Validated plan.plan`, `Validated plan.locks`, `Non-physical draft.positions`, `Non-physical draft.workingLocks`, and `Non-physical draft.intent`.
- [X] T004 Implement shared perimeter lookup, signed interior-angle evaluation, display rounding, and a stable alternating side/corner traversal in `src/domain/constraints/contour.ts`. Reuse the coordinate grid and handle reflex and straight corners.
- [X] T005 [P] Extend immutable snapshots, session revisions, dirty checking, and undo to cover the full aggregate in `src/local-server/project-session.ts` and `src/domain/plan.ts`. Preserve the validated geometry projection for existing consumers. Model — [data-model.md](data-model.md#runtime-entities) for `Undo and save records.Prior aggregate` and `Undo and save records.origin`.
- [X] T006 [P] Define and wire the worker message and lifecycle in `src/domain/constraints/solve-request.ts` and `src/local-server/constraint-worker.ts`. Cancel or ignore superseded work without holding the serial session queue. Model — [data-model.md](data-model.md#runtime-entities) for `Solve request.instanceId`, `Solve request.revision`, `Solve request.generation`, and `Solve request.intent`.
- [X] T007 [P] Define and validate edit intents in `src/domain/constraints/intent.ts`, including fixed-end dimension edits and the visible farthest reference for drags. Model — [data-model.md](data-model.md#persistent-entities) for `Edit intent.kind`, `Edit intent.targetId`, `Edit intent.target`, `Edit intent.referenceCornerId`, and `Edit intent.referencePosition`.

**Checkpoint** — The local app opens a project through the existing routes, and an obsolete
worker response cannot change its revision.

## Phase 3: User Story 1 - Keep measured dimensions and angles fixed (Priority: P1)

**Goal** — Capture and persist independent lock targets, keep them visible in 2D, and
preserve them across an edit with one valid compensation.

**Independent Test** — Lock a rectangle’s angles and one side. Resize with a selected
fixed corner and drag from the reference position. Check the unique compensation,
locked values, visible padlocks, and offline save/reopen.

### Tests for User Story 1

- [X] T008 [P] [US1] Cover displayed versus perpendicular locks, 90°/270° migration, unique compensation for resize and drag, refusal of direct locked edits, and malicious or stale edit inputs in `tests/unit/geometry-locks.test.ts` and `tests/integration/locked-edit-contract.test.ts`, following the [editor contract](contracts/editor-constraints.md).
- [X] T009 [P] [US1] Cover visible and accessible padlocks when deselected, independent unlocking, and offline round-trip of validated lock state and legacy readings in `tests/e2e/geometry-locks.spec.ts` and `tests/integration/constraint-project-format.test.ts`, following the [interop contract](contracts/project-interop.md).

### Implementation for User Story 1

- [X] T010 [US1] Implement lock capture, target validation, independent unlocking, and the perpendicular compatibility projection in `src/domain/constraints/locks.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Geometry lock.kind`, `Geometry lock.targetId`, `Geometry lock.value`, and `Geometry lock.rule`.
- [X] T011 [P] [US1] Implement normalized hard constraints, deterministic damped SVD steps with the existing bearing seed, and exact pin and lock verification after quantization in `src/domain/constraints/solver.ts`. Keep rigid motion out of shape compensation.
- [X] T012 [P] [US1] Implement forced-point path bounds and signed-projection closure checks with full accepted precision intervals in `src/domain/constraints/feasibility-bounds.ts`. Return inconclusive when a proof cannot be established.
- [X] T013 [US1] Connect the solver and feasibility checks in `src/domain/constraints/search.ts` and `src/local-server/constraint-worker.ts`. Search per eligible free value, reject invalid geometry and unchanged primaries, and merge equivalent results while retaining their eligible labels. Expose complete versus inconclusive single results.
- [X] T014 [P] [US1] Read v1, migrate saved right angles without moving corners, and write or reopen the validated form of v2 in `src/domain/project-format.ts` and `src/local-server/project-files-api.ts`. Acknowledge the exact written state. Model — [data-model.md](data-model.md#persistent-entities) for `Project file.format`, `Project file.version`, `Project file.validated`, and `Project file.draft`, and [data-model.md](data-model.md#runtime-entities) for `Undo and save records.exact written aggregate` and `Undo and save records.file acknowledgement ID`.
- [X] T015 [P] [US1] Add lock controls and accessible dimension and angle padlocks to `src/web/editor-2d/dimensions-panel.ts`, `src/web/editor-2d/canvas.ts`, and `src/web/editor-2d/editor.css`. Keep the padlocks visible on unselected geometry and distinguish locks from recorded readings.
- [X] T016 [US1] Route lock, unlock, resize, and corner drag through the authorized survey command flow in `src/domain/survey-commands.ts`, `src/local-server/survey-api.ts`, and `src/local-server/server.ts`. Use the nearest eligible label for a complete single result and revalidate before commit. Auto-apply a complete single result only when no earlier reading needs review. Leave the plan intact if the result requires a choice or repair.
- [X] T017 [US1] Wire lock controls, the fixed or reference corner, and the applied compensation label into `src/web/main.ts` and `src/web/api.ts`.
- [X] T018 [US1] Run the one-compensation, direct-edit refusal, padlock, and validated save/reopen scenarios in `specs/002-explicit-degrees-of-freedom/quickstart.md` for SC-001 and the validated and legacy cases of SC-005.

## Phase 4: User Story 2 - Choose which free dimension or angle adjusts (Priority: P2)

**Goal** — Review verified choices nearest-first, inspect geometry and changed values,
then accept one, cancel the preview, or undo the chosen edit.

**Independent Test** — Switch between the U-shaped fixture’s three ranked choices.
Choose the farther one and undo. Repeat on the triangle with a corner drag and
check cancellation and stale-choice handling.

### Tests for User Story 2

- [X] T019 [P] [US2] Test nearest-first ranking, contour-order ties, duplicate results, and ranked partial searches using the U and triangle witnesses in `tests/unit/compensation-ranking.test.ts`.
- [X] T020 [P] [US2] Test choice review, recorded-value confirmation, stale and superseded responses, cancellation, and atomic undo in `tests/integration/compensation-contract.test.ts` and `tests/e2e/compensation-chooser.spec.ts`, following the [editor contract](contracts/editor-constraints.md).

### Implementation for User Story 2

- [X] T021 [US2] Rank distinct options along the pre-edit contour in `src/domain/constraints/rank-options.ts`. Choose the nearest eligible label for equivalent results and build preview deltas. Model — [data-model.md](data-model.md#runtime-entities) for `Compensation option.optionId`, `Compensation option.primary`, `Compensation option.distance`, `Compensation option.positions`, `Compensation option.changedValues`, and `Compensation option.affectedMeasurements`.
- [X] T022 [US2] Store revision- and generation-bound choice sets and authoritative candidates in `src/local-server/constraint-proposals.ts`. Model — [data-model.md](data-model.md#runtime-entities) for `Choice set.proposalId`, `Choice set.base`, `Choice set.status`, and `Choice set.options`.
- [X] T023 [P] [US2] Build the ranked chooser and measurement review in `src/web/editor-2d/constraint-chooser.ts`. Display changed values, allow selection and cancellation, and label incomplete searches with verified options.
- [X] T024 [P] [US2] Render candidate geometry, affected sides, and the fixed/reference corner in a dedicated non-mutating SVG overlay in `src/web/editor-2d/constraint-preview.ts`.
- [X] T025 [US2] Wire proposal, apply, and cancel through `src/local-server/survey-api.ts` and `src/local-server/server.ts`. Recheck authorization, instance, revision, generation and physical validity; refresh stale choices only if the intent still applies.
- [X] T026 [US2] Connect the chooser, overlays, and revision updates to `src/web/main.ts` and `src/web/api.ts`. Request explicit selection for an inconclusive search even if only one verified result is available.
- [X] T027 [US2] Run the U and triangle chooser scenarios in `specs/002-explicit-degrees-of-freedom/quickstart.md` for SC-002, including unchanged snapshots after cancel and exact restoration after one undo.

## Phase 5: User Story 3 - Draft an otherwise impossible change and resolve it later (Priority: P2)

**Goal** — Opt in to a recoverable non-physical outline, save and reopen it locally, and
review a repair once a free side or angle makes the current intent feasible.

**Independent Test** — Enter draft mode on the blocked L-shaped edit, save and reopen the
crossed outline, unlock AB, and review a valid repair. Check 2D conflicts, validated 3D,
cancellation, atomic acceptance, undo, and discard.

### Tests for User Story 3

- [X] T028 [P] [US3] Test draft topology, separate lock and physical diagnostics, and certified versus inconclusive search results in `tests/unit/non-physical-draft.test.ts`. Include the crossed L, triangle path bound, and temporary opening and partition conflicts.
- [X] T029 [P] [US3] Test draft save/reopen, stale recovery, exact acknowledgements, resolve/undo/discard, and the labeled validated 3D view in `tests/integration/draft-recovery.test.ts` and `tests/e2e/non-physical-draft.spec.ts), following the [editor](contracts/editor-constraints.md) and [interop](contracts/project-interop.md) contracts.

### Implementation for User Story 3

- [X] T030 [P] [US3] Implement tentative point placement and structural-only validation in `src/domain/constraints/draft-outline.ts` using the existing topology and coordinate bounds. Model — [data-model.md](data-model.md#persistent-entities) for `Tentative position.cornerId` and `Tentative position.position`.
- [X] T031 [P] [US3] Derive draft diagnostics for crossing geometry, unmatched locks, undefined angles, invalid hosts, openings, and attachments in `src/domain/constraints/draft-diagnostics.ts`. Model — [data-model.md](data-model.md#runtime-entities) for `Draft diagnostic.code`, `Draft diagnostic.elementIds`, `Draft diagnostic.target`, and `Draft diagnostic.actual`.
- [X] T032 [P] [US3] Add revision-bound draft entry, tentative edit and unlock, and discard transitions in `src/local-server/draft-api.ts`. Keep the validated plan and entry locks recoverable.
- [X] T033 [P] [US3] Extend v2 encoding, decoding, and save acknowledgements to include the draft in `src/domain/project-format.ts` and `src/local-server/project-files-api.ts`. Recompute diagnostics on reopen and respect supported v1 and v2 file size allowances. Model — [data-model.md](data-model.md#persistent-entities) for `Project file.draft`, `Non-physical draft.positions`, `Non-physical draft.workingLocks`, and `Non-physical draft.intent`.
- [X] T034 [US3] Schedule repair from the tentative outline and latest intent after draft edits, unlocks, and reopen in `src/local-server/draft-recovery.ts` and `src/local-server/survey-api.ts`. Reuse ranked choices, reject stale results, and require review even for one repair.
- [X] T035 [US3] Wire draft entry, edit, recovery confirmation, and discard through existing authorized routes in `src/local-server/server.ts`. Commit validated repair and working locks together, clear the draft in the same revision, and make undo restore the prior aggregate.
- [X] T036 [P] [US3] Render the persistent draft indicator, raw closed stroke, and target/actual and host conflict markers in `src/web/editor-2d/draft-layer.ts` and `src/web/editor-2d/editor.css`.
- [X] T037 [P] [US3] Keep the 3D preview on the validated snapshot and label it while a draft is open in `src/web/preview-3d/view.ts`. Refresh from the accepted repair revision.
- [X] T038 [US3] Connect draft opt-in, editing, recheck, repair review, and discard to `src/web/main.ts` and `src/web/api.ts`. Show the distinction between a certified block and an inconclusive search.
- [X] T039 [US3] Run the offline crossed-outline recovery, capped search, draft save/reopen, and repair undo/discard scenarios in `specs/002-explicit-degrees-of-freedom/quickstart.md` for SC-003 and SC-005.

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T040 [P] Implement shared mode reporting and unresolved-draft guards for validated export and MCP writes in `src/local-server/project-interop.ts`. Verify the guards and v1 geometry payload in `tests/integration/project-interop-contract.test.ts` against the [interop contract](contracts/project-interop.md).
- [X] T041 Integrate the shared guard into `src/local-server/export-api.ts` and `src/web/files/export-file.ts` once MVP export tasks T043–T045 deliver those paths. Verify that unresolved drafts prompt for repair or discard and resolved exports still pass the independent v1 reader.
- [X] T042 Integrate `mode` reporting and `DRAFT_UNRESOLVED` with grant validation in `src/local-server/mcp-api.ts` and `src/mcp/tools.ts` once MVP MCP tasks T035–T041 deliver those paths. Add the blocked-write, accepted-read, and post-repair door move and undo checks in `tests/integration/mcp-contract.test.ts`.
- [ ] T043 [P] Record the offline acceptance, 30 warmed recovery runs and p95 for fixtures up to 12 sides, and first-time user results for SC-004 in `tests/e2e/constraints-release-results.md`. Record the availability of export and MCP separately using `specs/002-explicit-degrees-of-freedom/quickstart.md`.

## Dependencies & Execution Order

```text
Setup → Foundation → US1: locks and unique compensation
                         → US2: ranked choices and review
                              → US3: draft and deferred repair
                                   → Local acceptance
                                   → Export/MCP integration after MVP boundaries exist
```

- **Setup and foundation** — T001 and T002 can run together. Complete T003 and T004
  before T005–T007. Those three tasks use shared state and traversal definitions and
  work in separate files.
- **US1** — Start T008 and T009 together. Finish T010 before running the solver and
  bounds work T011–T012. T013 combines them. T014–T015 can proceed together, then
  T016–T018 integrate and verify the story.
- **US2** — Start T019 and T020 after US1. Complete ranking and proposal contracts
  T021–T022 before T023–T024. T025–T027 wire and verify the workflow.
- **US3** — Start T028 and T029 after US2. Run T030–T031 together, then T032–T033.
  T034–T035 integrate repair and the authorized transitions. T036–T037 can run
  together before T038–T039 connect and verify the experience.
- **Release** — T040 and T043 can run after US3. T041 and T042 require T040 and the
  respective paths from the [MVP task list](../001-local-floor-planning/tasks.md).
  The local editor acceptance can finish before those integrations. Complete the
  integration checks before publishing the affected MVP export and MCP contracts.

### Parallel Examples by User Story

| Story | Concurrent work after shared prerequisites |
|-------|--------------------------------------------|
| US1 | T011 builds the numerical solve while T012 builds safe contradiction checks. |
| US2 | T023 builds the chooser while T024 builds the candidate SVG overlay. |
| US3 | T030 validates tentative outline structure while T031 derives conflict diagnostics. T036 and T037 work on separate views. |

## Implementation Strategy

### First Demonstrable Increment

Complete setup, foundation, and US1. Demonstrate visible independent locks, one valid
compensation that preserves the fixed reference, and local save/reopen.

### Full Feature

Add ranked options and review in US2, then recoverable drafting and deferred repair in US3.
Use the independent tests at each checkpoint. Finish local acceptance and apply the
interop guards when the MVP export and MCP paths are available.
