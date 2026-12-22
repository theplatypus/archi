---
description: "Implementation tasks for Shape Templates"
---

# Tasks: Shape Templates

**Inputs** [Specification](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md), [interface contract](contracts/template-apply.md), and [validation guide](quickstart.md).

**Format** `- [ ] TNNN [P] [USn] Description with path`. A `[P]` task can run alongside the work identified in the parallel examples once its named prerequisites are ready. Paths start at the Git checkout root. Write the listed acceptance tests before implementing their story and use the quickstart for end-to-end verification.

## Phase 1 — Setup

- [X] T001 Use Node.js 24 and run `npm --prefix archi ci` against `archi/package-lock.json`. Check the baseline with `npm --prefix archi run typecheck` and `npm --prefix archi test` from the checkout root and confirm an installed Playwright browser channel.

## Phase 2 — Shared foundation

- [X] T002 [P] Define the transient template request and normalized preview types in `archi/src/domain/shape-template-input.ts`. Model each allowed field set and the blank case using [Template input.shape](data-model.md#template-input) and the [template object contract](contracts/template-apply.md#template-object).
- [X] T003 [P] Allow `createOutline` in `archi/src/domain/room-outline.ts` to receive initial wall dimensions while preserving defaults for current callers. Keep ordinary wall and junction references and null measurements per [Committed outline and result](data-model.md#committed-outline-and-result).

## Phase 3 — US1 Start a plan from a parametric shape (P1)

**Goal** Offer all shape choices with a dimensioned preview and create an ordinary boundary through the editor.

**Independent test** With external networking disabled, create a 1000 × 800 cm rectangle with 250 cm height and 30 cm thickness. Verify the four walls, room-side dimensions, fitted 2D and unsaved 3D views, then save and reopen. Check single-field square input, blank, and cancel.

### Acceptance tests

- [X] T004 [P] [US1] Cover default shapes, perpendicular adjacent edges and correct wall counts, exact centering, the rectangle's inside and outside spans, and the empty blank result in `archi/tests/unit/shape-templates.test.ts` (FR-002, FR-005, SC-001).
- [X] T005 [P] [US1] Cover the new and empty level chooser, live dimension updates, accessible controls, square, blank and cancel, accepted rectangle in 2D and 3D, fit at maximum span, and offline save/reopen in `archi/tests/e2e/shape-templates.spec.ts` (FR-001, FR-005, FR-009, FR-010).

### Implementation

- [X] T006 [US1] Generate the centered counterclockwise inside-face rings for all five nonblank shapes and the empty preview for blank in `archi/src/domain/shape-template-geometry.ts`. Use supplied arm dimensions or the default proportions in [Outline conventions](data-model.md#outline-conventions), apply the existing `archi/src/domain/wall-footprints.ts` offset logic, and derive dimension labels and preview footprints from the result.
- [X] T007 [US1] Register version 1 `template.apply` and its editor survey action in `archi/src/domain/command-catalog.ts` and `archi/src/domain/survey-commands.ts`. Evaluate the generated outline through `archi/src/local-server/survey-evaluation.ts` using ordinary unlocked corners and the existing full project validation. Preserve unrelated project data, reject levels with walls by naming their IDs, respect the unresolved draft guard, and return unchanged state for eligible blank requests.
- [X] T008 [P] [US1] Build the accessible chooser in `archi/src/web/editor-2d/template-chooser.ts` and style it in `archi/src/web/editor-2d/editor.css`. Render the pure local preview, show shape and centimetre field labels, restore focus on dismissal, use the reference defaults in `archi/specs/008-shape-templates/research.md`, and leave editor state untouched on cancel. Include the shape-specific dimension inputs and one size field for square.
- [X] T009 [P] [US1] Update `archi/src/web/editor-2d/canvas.ts` so fitting can accommodate the largest valid outline with wall thickness at a smaller supported viewport.
- [X] T010 [US1] Wire the chooser into the empty-level actions and the New project result in `archi/src/web/main.ts`. Capture the chooser's project instance and revision, send the authoritative edit through `archi/src/web/api.ts`, block duplicate or stale submissions, and handle rejection without mutating the session. Fit when the accepted closed outline first appears and render both views from the existing snapshot flow.

## Phase 4 — US2 Keep template values within realistic bounds (P1)

**Goal** Show actionable field feedback and enforce the same dimension limits through every apply path.

**Independent test** Reject one input below and above each range, accept exact endpoints when the shape is valid, and distinguish a narrow outline notch from a notch closed by wall thickness.

### Acceptance tests

- [X] T011 [P] [US2] Write boundary, missing and malformed value, rounding, 20 cm L notch, and 60 cm U notch clearance fixtures in `archi/tests/unit/shape-template-validation.test.ts`. Cover meeting and overlapping exterior faces and confirm diagnostic fields and values (FR-002, FR-003, SC-002).
- [X] T012 [P] [US2] Extend `archi/tests/e2e/shape-templates.spec.ts` to exercise exact bounds and immediate field feedback, disable validation on conflicts, and compare the project and revision after refusal. Use the fixtures in `archi/specs/008-shape-templates/quickstart.md` (FR-002, FR-003, FR-010).

### Implementation

- [X] T013 [US2] Enforce scalar bounds before whole-millimetre normalization in `archi/src/domain/shape-template-input.ts`. Implement the canonical rules for [Template input.sideMm, Template input.lengthMm, Template input.widthMm, Template input.heightMm, and Template input.thicknessMm](data-model.md#template-input) and return diagnostics carrying the parameter, bound, and supplied value.
- [X] T014 [US2] Validate rounded arm and notch spans and outward wall clearance in `archi/src/domain/shape-template-geometry.ts` using [Outline conventions.legWidthMm, Outline conventions.barDepthMm, Outline conventions.stemWidthMm, Outline conventions.armWidthMm, and Outline conventions.armDepthMm](data-model.md#outline-conventions). Return field-specific conflicts for invalid proportions or closed notches and reuse the ordinary footprint and project checks for the full outline.
- [X] T015 [US2] Display the normalized dimensions and associated error text and disable Validate for invalid inputs in `archi/src/web/editor-2d/template-chooser.ts`. Preserve the same diagnostics through `archi/src/domain/command-catalog.ts`, `archi/src/local-server/survey-api.ts`, and `archi/src/local-server/command-execution.ts` so schema and domain refusals return `INVALID_ARGUMENT` with the field-specific reason and the existing batch index where applicable.

## Phase 5 — US4 Edit a template like a hand-drawn plan (P1)

**Goal** Make committed templates behave like manually drawn boundaries, with one attributable History entry and stable geometry after redo or reopen.

**Independent test** Compare matching template and hand-drawn rectangles. Drag a corner, change a dimension and thickness, lock an angle, add a partition, and delete a wall. Verify matching behavior, single-step undo and redo of a fresh template, and persistence.

### Acceptance tests

- [X] T016 [P] [US4] Compare ordinary edits and refusals applied to template and hand-drawn rectangles in `archi/tests/integration/shape-template-history.test.ts`. Verify null measurements and unlocked corner flags on creation, one history entry, removal of every created wall and junction on undo, stable IDs on redo, and existing envelope round-trips (FR-005, FR-006, FR-009, SC-003).
- [X] T017 [P] [US4] Extend `archi/tests/e2e/shape-templates.spec.ts` with the browser undo and redo workflow, a corner drag and lock after creation, and stale submission and unresolved draft cases (FR-006, FR-007, FR-010).

### Implementation

- [X] T018 [US4] Add a template-specific History description in `archi/src/local-server/edit-description.ts` and use the existing single commit in `archi/src/local-server/project-session.ts` via the editor and command paths. Ensure the template survey action stays out of automatic perpendicular-lock refresh in `archi/src/local-server/survey-evaluation.ts` and verify undo and redo use the same stored geometry.

## Phase 6 — US3 Shape and orient L, T, and U outlines (P2)

**Goal** Make arm overrides, proportional defaults, and mirrors visible and consistent between the preview and applied shape.

**Independent test** Edit one L arm value, resize the overall span, flip on both axes, then apply. Confirm the override, recalculated defaults, notch location, and centering. Verify the centered T stem, equal U arms, and end-to-end flips.

### Acceptance tests

- [X] T019 [P] [US3] Extend `archi/tests/unit/shape-templates.test.ts` for proportional and explicit inputs, both L mirrors, T and U end-to-end mirrors, exact centering on odd dimensions, and invalid mirror or shape-specific fields (FR-003, FR-004, SC-001).
- [X] T020 [P] [US3] Extend `archi/tests/e2e/shape-templates.spec.ts` for arm override retention, invalid default conflicts, preview labels, available controls per shape, and the mirrored wall outline after application (FR-003, FR-004).

### Implementation

- [X] T021 [US3] Add reflection and preserve exact symmetry for customized arms in `archi/src/domain/shape-template-input.ts` and `archi/src/domain/shape-template-geometry.ts`. Enforce [Template input.mirrorX and Template input.mirrorY](data-model.md#template-input) and [Outline conventions.legWidthMm, Outline conventions.barDepthMm, Outline conventions.stemWidthMm, Outline conventions.armWidthMm, and Outline conventions.armDepthMm](data-model.md#outline-conventions). Reflect about the origin without translating the footprint or reversing the final ring winding.
- [X] T022 [US3] Track explicit arm overrides and recompute omitted defaults after changes to overall size in `archi/src/web/editor-2d/template-chooser.ts` per [Editor draft and preview](data-model.md#editor-draft-and-preview). Keep invalid explicit values visible for correction, show dependent dimensions, and expose only permitted mirror controls in the dimensioned preview.

## Phase 7 — US5 Create a template from an MCP client (P2)

**Goal** Publish the catalog command and the intent tool with matching validation, dry-run geometry, and revision and history behavior.

**Independent test** With a local walls edit grant, dry-run and apply an L through each route at the appropriate revision. Verify proposed and committed IDs, undo from the editor, and reject an out-of-range request without changing the level.

### Acceptance tests

- [X] T023 [P] [US5] Extend `archi/tests/integration/mcp-apply.test.ts` for intent and catalog parity, dry-run dimensions and provisional IDs, blank no-op, scoped grants, stale revision, unresolved draft, occupied level, indexed rollback, and legacy command compatibility. Run the US2 bounds and clearance fixtures through both routes (FR-007, FR-008, FR-010, SC-002).
- [X] T024 [P] [US5] Extend `archi/tests/e2e/mcp-first.spec.ts` to assert additive tool discovery and run accepted and rejected stdio template calls. Check structured and text result agreement, 2D and 3D updates, attributions, resource notifications, and editor undo and redo of the same IDs (FR-005, FR-008, FR-009, SC-005).

### Implementation

- [X] T025 [US5] Add the per-command template result in `archi/src/local-server/command-execution.ts` using the wall and junction references from the accepted candidate. Implement [Committed outline and result](data-model.md#committed-outline-and-result) and the [template result fields](contracts/template-apply.md#result-and-effect). Remap all nested IDs to provisional labels during dry run, keep the existing net batch diff, and return the blank result without an edit.
- [X] T026 [P] [US5] Publish the `archi_apply_template` input and result schemas and validator in `archi/src/mcp/tools.ts` and add it to `archi/src/mcp/stdio.ts` dispatch. Use the version 1 template field sets from `archi/src/domain/command-catalog.ts` and advertise the result and diagnostic behavior in `archi/specs/008-shape-templates/contracts/template-apply.md`.
- [X] T027 [US5] Normalize the intent tool to one `template.apply` command before the existing queued apply operation in `archi/src/local-server/mcp-api.ts`. Preserve the grant and capability checks, expected revision, deadline, dry run, commit attribution, and refusal envelope.
- [X] T028 [US5] Add the editor template action to `archi/tests/fixtures/editor-mutation-inventory.ts` and verify it through `archi/tests/integration/command-parity.test.ts`. Confirm the catalog advertises the same shape options and validation as the editor.

## Phase 8 — Cross-cutting validation

- [X] T029 Run `npm --prefix archi run typecheck`, `npm --prefix archi test`, and `npm --prefix archi run test:web` using the scripts in `archi/package.json`. Complete the offline save, reopen, independent export parsing, and stdio client checks in `archi/specs/008-shape-templates/quickstart.md`, including a pre-feature project fixture (SC-005).
- [ ] T030 Run the five-participant mirrored L first-use check in `archi/specs/008-shape-templates/quickstart.md` and verify the threshold in `archi/specs/008-shape-templates/spec.md` (SC-004).

## Dependencies and execution order

```text
Setup → Shared foundation → US1 → US2 → US4
                                  └─ after US2 → US3
US4 + US3 → US5 → Cross-cutting validation
```

- US2 requires the preview and common command from US1. US4 and US3 both build on the validated template path from US2. Complete US4 first for the P1 checkpoint. Their implementation tasks can overlap when they touch separate files, with serial changes to their shared browser test file.
- US5 requires US3's full shape options and US4's history behavior. Its catalog and intent paths share the reducer created in US1.
- Run each story's independent acceptance scenario at its checkpoint. Cross-cutting validation follows the complete feature.

### Parallel examples by story

| Story | File-independent work |
|---|---|
| US1 | Run T004 and T005 in parallel. After T006, T008 and T009 can proceed beside T007. Integrate with T010 after all three. |
| US2 | Run T011 and T012 in parallel. Complete T013 and T014 before wiring diagnostics in T015. |
| US4 | Run T016 and T017 in parallel before T018. |
| US3 | Run T019 and T020 in parallel before T021 and T022. |
| US5 | Run T023 and T024 in parallel. After the tests are in place, T025 and T026 can proceed independently from the established catalog input. Integrate with T027 after both. |

## Implementation strategy

1. Deliver the first working editor slice through US1 and validate the rectangle workflow.
2. Complete US2 and US4 for the P1 MVP with dimension feedback and normal editing and History behavior.
3. Add US3 for full arm and mirror controls, then US5 for local MCP access and the shared dry-run contract.
4. Complete offline, compatibility, and usability validation before calling the feature ready.
