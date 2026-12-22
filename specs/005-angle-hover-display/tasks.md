---
description: "Implementation tasks for Angle Hover Display"
---

# Tasks — Angle Hover Display

**Input** [Implementation plan](plan.md), [specification](spec.md), [research](research.md), [data model](data-model.md), [UI contract](contracts/angle-inspection.md), and [quickstart](quickstart.md).

**Paths** All source and test paths are relative to the application directory containing `package.json`.

## Phase 1 — Setup

- [X] T001 Install the locked dependencies with Node.js 24 and run the baseline typecheck from `package.json`. Confirm the Chromium channel in `playwright.config.ts` and locate the existing fixtures in `tests/fixtures/constraint-projects.ts`.

## Phase 2 — Foundational

- [X] T002 Isolate room-wall and partition length annotations into a group in `src/web/editor-2d/canvas.ts`. Preserve boundary wall names, other plan labels, and normal rendering. Apply temporary suppression independently of baseline visibility, following [data-model.md](data-model.md) for `Canvas length visibility.Normal visibility` and `Canvas length visibility.Temporary suppression`.

**Checkpoint** The dedicated group renders as before when inspection is inactive.

## Phase 3 — User Story 1: Read nearby corner angles (P1, MVP)

**Goal** Show the focused interior angle and its two directly connected neighbors while temporarily suppressing length dimensions.

**Independent test** In a five-corner room, hover a corner, travel to its badge and open angle controls, switch corners, then leave for empty canvas. Check the three degree badges and arcs, continuous hover during the handoff, and restoration of the prior dimension visibility.

- [X] T003 [P] [US1] Define screen-scaled arc and round degree badge styles with distinct focus emphasis and readable neighboring values in `src/web/editor-2d/editor.css`.
- [X] T004 [P] [US1] Add one reusable interior arc and badge placement calculation in `src/web/editor-2d/angle-annotation.ts`, using the full-precision angle convention in `src/domain/constraints/contour.ts` and the canvas SVG coordinate projection. Cover convex and reflex sweeps in the design. Follow [data-model.md](data-model.md) for `Interior corner angle.Current incident wall directions`, `Interior corner angle.Measured value`, and `Visible angle badge.Arc and badge placement`.
- [X] T005 [US1] In `src/web/editor-2d/canvas.ts`, resolve the focused corner and its wraparound neighbors from the current outline, render the arc and badge set from T004, and replace normal chips for the same corners only. Apply T002 suppression solely during active inspection so hidden dimensions are also excluded from focus and hit testing. Follow [data-model.md](data-model.md) for `Interior corner angle.Corner ID`, `Visible angle badge.Corner ID`, `Visible angle badge.Formatted degrees`, and `Visible angle badge.Focused or neighboring role`.
- [X] T006 [US1] Manage pointer inspection on the stable SVG root in `src/web/editor-2d/canvas.ts`. Support the path from corner to focused badge, switch focus on entering another valid corner, and clear inspection on exit, invalidation, or gesture takeover. Preserve corner click, keyboard selection, drag, and drawing. Follow [data-model.md](data-model.md) for `Angle inspection.Active outline identity` and `Angle inspection.Focused corner ID`, including the inactive state.
- [X] T007 [US1] Connect the focused corner's existing inspector controls in `src/web/main.ts` and `src/web/editor-2d/dimensions-panel.ts` to the inspection lifecycle in `src/web/editor-2d/canvas.ts`. Keep the overlay active on a reachable pointer path to the matching open controls. Cancel on project replacement, and retain focus across scene revisions when the corner is still valid. Keep hover itself free of selection and project writes.

## Phase 4 — User Story 2: Recognize locked angles (P2)

**Goal** Distinguish locked and unlocked angle badges and reflect existing lock actions immediately.

**Independent test** Hover each of two neighboring corners with the same angle and different lock states. Verify the closed padlock, color, and accessible names in both roles. Change a lock via the existing inspector while inspection is active and verify the annotation updates. After exit, check the normal unselected locked angle.

- [X] T008 [P] [US2] Add a distinct locked badge treatment in `src/web/editor-2d/editor.css` that works for focused and neighboring badges and leaves the degree text and closed padlock legible in grayscale.
- [X] T009 [P] [US2] In `src/web/editor-2d/canvas.ts`, derive lock state by corner ID from the latest scene, reuse the closed padlock glyph, and give inspection badges an accessible name with corner, degrees, and explicit lock state. Refresh on existing inspector lock actions without a new hover and preserve the normal unselected lock marker and name. Follow [data-model.md](data-model.md) for `Interior corner angle.Lock state` and `Visible angle badge.Accessible lock state`.

## Phase 5 — Cross-Cutting Validation

- [X] T010 Execute the triangle, five-corner, concave, invalidated-target, and initially hidden dimension scenarios in `specs/005-angle-hover-display/quickstart.md` against `specs/005-angle-hover-display/contracts/angle-inspection.md`. Record whether each satisfies the 200 ms target and annotation restoration requirements. Verify that hover alone preserves geometry, measured values, and locks, with external requests blocked.
- [X] T011 Run typecheck and the existing unit and browser suites from `package.json`, including the offline save/reopen regression in `tests/e2e/geometry-locks.spec.ts`. Exercise corner selection and dragging before and after hover.
- [ ] T012 Run and record the grayscale first-attempt recognition check in `specs/005-angle-hover-display/quickstart.md` against SC-003 in `specs/005-angle-hover-display/spec.md`.

## Dependencies & Execution Order

- **Setup → Foundation → US1 → US2 → Cross-cutting validation.** US2 uses the inspection badges from US1 and has separate acceptance criteria.
- **US1** T003 and T004 can run together after T002. T005 integrates both, T006 wires the canvas lifecycle, and T007 connects the existing inspector.
- **US2** T008 and T009 can run together after US1. Agree on the locked badge class before editing their separate files.
- **Validation** Run T010–T012 once both stories are integrated. The offline regression also runs as part of the existing browser suite.

## Implementation Strategy

Ship the US1 MVP after its independent hover, handoff, and restoration checks. Add the US2 lock treatments and dynamic labels on the same overlay, then run the cross-cutting validation from the quickstart.

## Validation Results

- T010 passed in Chrome on the triangle, five-corner and concave fixtures with external requests blocked. Each fixture generated the three badges within the 200 ms render threshold. Checks covered pointer handoff, target removal on project replacement, restoration with visible and initially hidden dimensions, and unchanged geometry and lock state after the interaction.
- T011 passed under Node.js 24. Typecheck succeeded, along with 63 unit and integration tests and 17 browser tests, including the offline lock/save and corner-drag regressions.
- T012 remains open. SC-003 requires a timed grayscale recognition check with ten human participants.

## Worktree setup

Paths in this section are relative to the Git worktree root.

- [X] T013 Copy the local dev launcher and its build integration into `archi/package.json`, `archi/scripts/dev.mjs`, `archi/scripts/server-build-options.mjs`, `archi/scripts/build.mjs`, and `archi/src/local-server/server.ts`. Document and verify startup from the worktree root in `archi/specs/005-angle-hover-display/quickstart.md`.
- [X] T014 Document fresh-worktree setup in the repository-root `AGENTS.md`. Verified install, build, local startup, typecheck, 63 unit and integration tests, and 14 browser tests from a fresh checkout of main with no copied files. The guide also documents the optional dev launcher for branches that include it.
