---
description: "Implementation tasks for 007 — MCP-first commands"
---

# Tasks — 007 MCP-first commands

**Input** — [specification](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md), [MCP contract](contracts/mcp.md), and [validation guide](quickstart.md).

**Format** — Each entry has a task ID and Git-root-relative paths. Story tasks have a story label. `[P]` denotes work on separate files that can proceed alongside the other named tasks once their prerequisites are available. New files named below are planned implementation or verification targets.

Story phases start with the spec-required checks. Add the checks before the corresponding implementation and confirm they catch the missing behavior.

**Verification** — Related browser checks now share the stdio flows in `mcp-first.spec.ts` and `mcp.spec.ts`. See [the release evidence](../../tests/e2e/offline-release-results.md#007--mcp-first-commands).

**Snapshot scope** — 007 frames a selected level. Validated geometry is the default, with an explicit labeled draft mode. Room framing follows room resources.

## Phase 1 — Setup

- [X] T001 Install locked dependencies with Node.js 24 and run the existing typecheck and Vitest baseline through `archi/package.json`. Identify any pre-existing failures before modifying the command and file paths.
- [X] T002 Record the browser mutation inventory and existing fixture mappings in `archi/tests/fixtures/editor-mutation-inventory.ts` by tracing normal entry points through `archi/src/local-server/browser-api.ts`, `archi/src/local-server/survey-api.ts`, and `archi/src/local-server/draft-api.ts`. Include wall drawing, measurement and compensation, locks, drafts, topology, openings, furniture, and any remaining project mutations.

## Phase 2 — Foundations

- [X] T003 [P] Create the shared typed command registry and input/result schema validation in `archi/src/domain/command-catalog.ts`. Declare evaluator and effect interfaces that use the existing validated plan, locks, and optional draft. Cite [data-model.md](data-model.md#command-processing), `Command definition.name`, `Command definition.version`, `Command definition.inputSchema`, `Command definition.resultSchema`, `Command definition.units`, `Command definition.validationRules`, `Command definition.confirmationRules`, `Command definition.primaryCapability`, `Command definition.resultSlots`, and `Command definition.effects`, and [data-model.md](data-model.md#project-and-level), `Project state.validatedPlan`, `Project state.locks`, and `Project state.draft`.
- [X] T004 [P] Add reusable grant identity and execution-time lookup to `archi/src/local-server/mcp-grants.ts` and `archi/src/mcp/grant-config.ts`. Preserve current grants and reject revoked, wrong-project, or unauthorized use. Make explicit full-edit grant creation callable via `archi/src/local-server/browser-api.ts` for the MVP stdio fixture without expanding legacy permissions. Provide the server-side interfaces for requested-command and evaluated-effect checks. Cite [data-model.md](data-model.md#authorization-and-reads), `Grant.id`, `Grant.token`, `Grant.clientLabel`, `Grant.projectInstance`, `Grant.creationTime`, `Grant.scope`, and `Grant.lifecycle`.
- [X] T005 [P] Add plan v3 and envelope v4 schemas in `archi/specs/007-mcp-first-commands/contracts/archi-plan-v3.schema.json` and `archi/specs/007-mcp-first-commands/contracts/archi-project-v4.schema.json`. Preserve graph references and existing geometry, metadata, lock, and draft constraints. Cite [data-model.md](data-model.md#project-and-level), `Plan v3.formatVersion`, `Plan v3.minorVersion`, `Plan v3.unit`, `Plan v3.levels`, `Plan v3.levelId`, `Envelope v4.plan`, `Envelope v4.locks`, `Envelope v4.draft`, and `Envelope v4.recovery`.
- [X] T006 Add the shared transaction and committed-event interfaces to `archi/src/local-server/project-session.ts` and `archi/src/domain/plan.ts`. Retain the FIFO, instance and revision assertions, save baseline, and restoration states. Provide execution-time grant and deadline checks and a single publication point for commits. Preserve fresh session semantics for Open/New. Cite [data-model.md](data-model.md#project-and-level), `Session.instanceId`, `Session.revision`, `Session.eventSequence`, `Session.projectState`, `Session.saveBaseline`, `Session.historyCursor`, and `Session.grants`, and [data-model.md](data-model.md#command-processing), `Change event.revision`, `Change event.operation`, `Change event.actor`, `Change event.originalAuthor`, `Change event.affectedElements`, and `Change event.affectedResources`.

## Phase 3 — User Story 1 (P1) — Apply a multi-step change safely

**Independent test** — Offline over stdio, dry-run a dependent batch, check the unchanged revision, apply at that revision, and verify one committed edit. Reject a batch whose last command fails and preserve the plan, revision, dirty state, and History.

- [X] T007 [P] [US1] Add packaged stdio acceptance coverage for dry-run and apply, a ten-command rollback, stale revisions, timed-out commands, and invalid or oversized batches in `archi/tests/e2e/mcp-first.spec.ts`, `archi/tests/integration/mcp-apply.test.ts`, and `archi/tests/unit/command-batch.test.ts`.
- [X] T008 [P] [US1] Add evaluator fixtures for earlier-step references, forward/duplicate references, no-op effects, and transient edits in `archi/tests/unit/command-batch.test.ts`.
- [X] T009 [US1] Register the partition/wall addition and opening placement/move commands on the registry in `archi/src/domain/command-catalog.ts`, reusing the existing geometry and opening rules in `archi/src/domain/wall-placement-command.ts` and `archi/src/domain/openings.ts`. Make their browser route adapters submit the same intent through `archi/src/local-server/browser-api.ts`.
- [X] T010 [US1] Implement detached batch evaluation, alias resolution, per-step scope checks, zero-based failure indexes, dry-run output, and commit/no-op behavior in `archi/src/local-server/command-execution.ts` and `archi/src/local-server/project-session.ts`. Report dimensions, warnings, and net effects without reserving IDs or mutating state on dry-run. Cite [data-model.md](data-model.md#command-processing), `Batch.commands`, `Batch.expectedRevision`, `Batch.dryRun`, `Batch.aliases`, `Batch.commandIndex`, `Change set.created`, `Change set.modified`, `Change set.deleted`, `Change set.elementReference`, `Change set.changedDimensions`, `Change set.warnings`, and `Change set.affectedCapabilities`.
- [X] T011 [US1] Publish `archi_apply` with its input/output schema, revision and error semantics, text mirror, call size, and execution deadline in `archi/src/mcp/tools.ts`, `archi/src/mcp/stdio.ts`, `archi/src/local-server/mcp-api.ts`, and `archi/src/local-server/server.ts`. Retain the bridge response and timeout limits from [research.md](research.md#revisions-references-and-bounds).
- [X] T012 [US1] Run the US1 stdio and batch fixtures through `archi/tests/integration/mcp-apply.test.ts` and `archi/tests/unit/command-batch.test.ts`. Verify a five-command commit advances the revision once and a dropped response can be reconciled by reading the current revision in `archi/tests/e2e/mcp-first.spec.ts`.

## Phase 4 — User Story 2 (P1) — Share validation and one undo history

**Independent test** — Compare editor and MCP rejection of the same invalid opening. Apply an MCP edit and a browser edit, undo both in order, and redo a batch with the same IDs. Exercise draft recovery and ownership checks.

- [X] T013 [P] [US2] Add command-parity coverage for the 001–004 reference edits and ten invalid fixtures in `archi/tests/integration/command-parity.test.ts`. Compare the inventory in `archi/tests/fixtures/editor-mutation-inventory.ts` against actual browser routes and MCP registration, with an uncovered editor command fixture that fails the check.
- [X] T014 [P] [US2] Add mixed-origin undo/redo, ownership, explicit confirmation, draft lifecycle, and stable-ID coverage in `archi/tests/integration/command-history.test.ts` and `archi/tests/e2e/mcp.spec.ts`.
- [X] T015 [US2] Route remaining draw, wall drag/slide/split/delete, survey, lock, measurement, compensation, and furniture actions through the registry in `archi/src/domain/command-catalog.ts` and the adapters in `archi/src/local-server/browser-api.ts` and `archi/src/local-server/survey-api.ts`. Reuse existing domain validation and the constraint worker. Bind choices to revision and evaluated candidate and derive deletion previews from the same effects.
- [X] T016 [US2] Register explicit enter, mutate, discard, and resolve draft commands in `archi/src/domain/command-catalog.ts`, `archi/src/local-server/draft-api.ts`, and `archi/src/local-server/draft-recovery.ts`. Preserve tentative diagnostics and the validated baseline. Apply resolution atomically and reject ordinary writes while unresolved per [data-model.md](data-model.md#draft-lifecycle).
- [X] T017 [US2] Persist batch intent, origin, effect permissions, and restorations at the history cursor in `archi/src/local-server/project-session.ts` and `archi/src/domain/plan.ts`. Keep no-op and redo-branch semantics. Cite [data-model.md](data-model.md#command-processing), `History entry.id`, `History entry.normalizedBatch`, `History entry.label`, `History entry.target`, `History entry.originalAuthor`, `History entry.effectCapabilities`, and `History entry.restorableState`.
- [X] T018 [US2] Publish `archi_undo` and `archi_redo` through the shared cursor in `archi/src/mcp/tools.ts`, `archi/src/mcp/stdio.ts`, and `archi/src/local-server/mcp-api.ts`. Enforce expected revision, next-step ownership, and current effect scope with documented errors.
- [X] T019 [US2] Show MCP client attribution in the drawing, Undo/Redo controls, and read-only History while retaining editor undo of any next entry in `archi/src/web/main.ts` and `archi/src/web/editor-2d/controls.ts`.
- [X] T020 [US2] Run `archi/tests/integration/command-parity.test.ts`, `archi/tests/integration/command-history.test.ts`, and `archi/tests/e2e/mcp.spec.ts`. Verify that draft and accepted edits remain undoable and show the expected 2D and 3D state.

## Phase 5 — User Story 3 (P2) — Discover and read the plan

**Independent test** — Discover the read surface, command catalog, and four prompts. Read unsaved project, level, element, and draft data at the reported revision in millimetres. Validate saved projects across envelope versions.

- [X] T021 [P] [US3] Add stdio discovery, scoped resource reads, and prompt contract checks in `archi/tests/e2e/mcp-first.spec.ts`. Compare the list tool and resource catalogs and exercise missing or unauthorized selections.
- [X] T022 [P] [US3] Add migration and backup cases in `archi/tests/integration/project-v4.test.ts` and `archi/tests/e2e/project-migration.spec.ts` covering saved versions, drafts and locks, future minor rejection, backup failure/cancellation, and save/reopen equivalence.
- [X] T023 [US3] Implement v1–v3 envelope reads and v4 saves using the single-level plan projection in `archi/src/domain/project-format.ts`, `archi/src/domain/plan-format.ts`, `archi/src/domain/export-plan.ts`, and `archi/src/local-server/project-files-api.ts`. Preserve old export and read projections and existing save acknowledgement. Cite [data-model.md](data-model.md#project-and-level), `Plan v3.levelId`, `Envelope v4.plan`, `Envelope v4.locks`, `Envelope v4.draft`, `Envelope v4.sourceVersion`, and `Session.saveBaseline`.
- [X] T024 [US3] Preserve and compare the migrated source bytes, select a distinct local backup, and verify the backup before first overwrite in `archi/src/web/files/project-files.ts` and `archi/src/web/files/write-file.ts`. Abort an unsafe or incomplete overwrite and acknowledge only a completed project save. Cite [data-model.md](data-model.md#project-and-level), `Envelope v4.originalSourceBytes`, `Envelope v4.backup`, and `Session.saveBaseline`.
- [X] T025 [US3] Expose the plan, level and element tools, command catalog, and all specified JSON resources through `archi/src/mcp/tools.ts`, `archi/src/mcp/resources.ts`, `archi/src/mcp/stdio.ts`, and `archi/src/local-server/mcp-api.ts`. Enforce grant and URI scope. Cite [data-model.md](data-model.md#authorization-and-reads), `Read view.revision`, `Read view.mode`, `Read view.levelId`, `Read view.data`, and `Read view.draftAvailability`.
- [X] T026 [US3] Publish the four argument-declaring prompts in `archi/src/mcp/prompts.ts` and connect list/get in `archi/src/mcp/stdio.ts`, using the existing release tools for catalog discovery, dry-run, apply, and review.
- [X] T027 [US3] Run `archi/tests/e2e/mcp-first.spec.ts`, `archi/tests/integration/project-v4.test.ts`, and `archi/tests/e2e/project-migration.spec.ts`. Check migration round-trips and unchanged independently readable exports.

## Phase 6 — User Story 4 (P2) — Inspect a level visually

**Independent test** — Close all editor tabs and request a PNG of the selected level with unsaved edits. Compare reference geometry and revision, check layer visibility, and request a visibly labeled draft PNG explicitly.

- [X] T028 [P] [US4] Add offline level snapshot fixtures and stdio contract checks in `archi/tests/e2e/mcp-first.spec.ts`. Check PNG dimensions, reference positions, hidden layers, unknown level, unavailable views, explicit draft mode, and pinned revision during concurrent edits.
- [X] T029 [P] [US4] Bundle the resvg WASM rasterizer, its worker assets, and a local licensed font for the offline release via `archi/package.json`, `archi/package-lock.json`, and `archi/scripts/build.mjs`.
- [X] T030 [P] [US4] Extract wall, opening, furniture, dimension, and draft drawing geometry for offline rendering in `archi/src/domain/level-drawing.ts` and reuse it in `archi/src/web/editor-2d/canvas.ts`.
- [X] T031 [US4] Render the chosen level and layer selection from one pinned revision with a bounded worker in `archi/src/local-server/snapshot-worker.ts` and `archi/src/local-server/mcp-api.ts`. Fit the entire level with preserved aspect ratio and visibly label explicitly requested unresolved drafts. Cite [data-model.md](data-model.md#authorization-and-reads), `Snapshot result.revision`, `Snapshot result.levelId`, `Snapshot result.mode`, `Snapshot result.width`, `Snapshot result.height`, and `Snapshot result.image`.
- [X] T032 [US4] Publish `archi_snapshot` with documented bounds, view errors, and PNG image content in `archi/src/mcp/tools.ts` and `archi/src/mcp/stdio.ts` per [the snapshot contract](contracts/mcp.md#snapshots).
- [X] T033 [US4] Run `archi/tests/e2e/mcp-first.spec.ts` on a packaged build and verify that the reference level PNG arrives within two seconds with no browser tab.

## Phase 7 — User Story 5 (P2) — Keep editor and MCP in sync

**Independent test** — Subscribe to the level, delete a wall from the editor, and observe a resource update. Change a wall height over MCP and verify both views update without reload. Repeat on Undo and Redo.

- [X] T034 [P] [US5] Add level subscription, reconnect, revision, and both-view update coverage in `archi/tests/e2e/mcp-first.spec.ts`, including the one-second timings and no notification for dry runs or failed edits.
- [X] T035 [US5] Publish authorized resource invalidations from the commit stream in `archi/src/local-server/mcp-api.ts`, `archi/src/mcp/resources.ts`, and `archi/src/mcp/stdio.ts`. Manage subscriptions and close delivery for revoked or replaced grants. Cite [data-model.md](data-model.md#command-processing), `Change event.revision`, `Change event.operation`, `Change event.affectedResources`, and `Change event.affectedElements`.
- [X] T036 [US5] Feed committed revisions consistently into the editor's 2D, 3D, and History updates in `archi/src/local-server/browser-api.ts`, `archi/src/web/api.ts`, and `archi/src/web/main.ts`. Run the sync scenarios in `archi/tests/e2e/mcp-first.spec.ts`.

## Phase 8 — User Story 6 (P2) — Control client grants

**Independent test** — Compare read-only and capability-limited grants, exercise a wall deletion with a hosted opening, then revoke one grant and confirm the other remains usable.

- [X] T037 [P] [US6] Add accepted and denied calls covering scoped effects, transient mutations, legacy grants, queue-time revocation, and cross-project grants in `archi/tests/integration/mcp-grants.test.ts`. Exercise grant creation, listing, and revocation in `archi/tests/e2e/mcp.spec.ts`.
- [X] T038 [US6] Complete read, full edit, and capability-limited grant creation and enforcement in `archi/src/local-server/mcp-grants.ts`, `archi/src/local-server/browser-api.ts`, and `archi/src/local-server/command-execution.ts`. Check each step and its cascading effects, including dry runs, undo/redo, and existing legacy permissions. Cite [data-model.md](data-model.md#authorization-and-reads), `Grant.scope`, `Grant.projectInstance`, and `Grant.lifecycle`.
- [X] T039 [US6] Add scope selection and an active-grant list with client, project, scope, creation time, and revoke controls in `archi/src/web/mcp-panel.ts`. Exercise both grant suites and verify that token data stays within the grant flow.

## Phase 9 — User Story 7 (P3) — Preserve legacy clients

**Independent test** — Run the existing three tool contracts unchanged. Inspect migration metadata, and undo a changing legacy client edit from the editor.

- [X] T040 [P] [US7] Add compatibility assertions for unchanged strict payloads and tool errors plus separate deprecation metadata in `archi/tests/e2e/mcp.spec.ts`. Keep `archi/tests/integration/mcp-contract.test.ts` as the original compatibility gate.
- [X] T041 [US7] Route `archi_move_door` and `archi_slide_partition` through the canonical commands and retain `archi_get_plan` v1/v2 projection, flags, and existing errors in `archi/src/local-server/mcp-api.ts` and `archi/src/mcp/tools.ts`. Preserve existing revision requirements and zero-displacement Slide.
- [X] T042 [US7] Attach replacement notices outside legacy payloads in `archi/src/mcp/stdio.ts`, update the packaged verifier's discovery contract in `archi/src/mcp/verify.ts`, and document migration and the deprecation window in `archi/specs/007-mcp-first-commands/release-notes.md`.
- [X] T043 [US7] Run `archi/tests/integration/mcp-contract.test.ts` and `archi/tests/e2e/mcp.spec.ts` and exercise a legacy client edit with Undo in `archi/tests/e2e/mcp.spec.ts`.

## Phase 10 — Release verification

- [X] T044 Run typecheck, Vitest, Playwright, build, and the packaged stdio workflow using `archi/package.json` and `archi/specs/007-mcp-first-commands/quickstart.md`. Verify exactly 11 tools and exercise an accepted and a rejected call for each. Check the renderer and schemas are included in the offline package.
- [ ] T045 Run offline create/save/reopen/export, independent export parsing, level snapshot and event timing, and the five-user History check from `archi/specs/007-mcp-first-commands/quickstart.md`. Record results against SC-001–SC-008 in `archi/tests/e2e/offline-release-results.md`.

## Dependencies & execution order

Setup (T001–T002) precedes the foundations (T003–T006). T003–T005 can proceed together, then T006 establishes the shared session boundary. The release phase follows all seven stories.

| Story | Implementation dependencies |
|---|---|
| US1 | Foundations. Uses existing project reads for its checkpoint. |
| US2 | US1 batch execution and its command registration. |
| US3 | US2 registry for a complete catalog. Its schema, migration, and backup work can start after foundations. |
| US4 | US2 draft behavior and US3 level and read contracts. Geometry extraction and packaging can start independently after foundations. |
| US5 | US2 commit and history behavior and US3 resource URIs. Integrate changes to the common MCP files after US4 if working in numeric order. |
| US6 | Foundations for grant scaffolding and US1/US2 for per-step and history enforcement. Complete verification with the US5 subscription path. |
| US7 | US2 command parity and US3 v1/v2 projections. Complete after US4 and US5 tool wiring and US6 scope enforcement for full compatibility coverage. |

### Parallel execution examples

| Story | Work that can proceed in parallel |
|---|---|
| US1 | T007 stdio tests and T008 evaluator fixtures. |
| US2 | T013 parity tests and T014 history/draft tests. |
| US3 | T021 discovery checks and T022 migration checks. |
| US4 | T028 snapshot checks, T029 asset packaging, and T030 geometry extraction. |
| US5 | T034 sync coverage alongside US4 rendering in T030–T031. |
| US6 | T037 grant coverage alongside US5 event delivery in T035. |
| US7 | T040 compatibility coverage alongside US6 grant UI in T039. |

## Implementation strategy

1. **MVP** — Complete setup, foundations, and US1. Demonstrate preview, atomic apply, and rollback from a local stdio client. Use the independent test before expanding command coverage.
2. **Incremental delivery** — Add US2 shared validation and history, then US3 discovery and file migration. Add level PNGs, live resource updates, grant management, and compatibility. Use each story's independent test at its checkpoint.
3. **Release** — Complete validation for all seven stories and the offline checks. Room framing follows room resources.
