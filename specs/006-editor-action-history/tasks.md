---
description: "Implementation tasks for Editor Action History"
---

# Tasks: Editor Action History

**Input** — [Plan](plan.md), [specification](spec.md), [research](research.md), [data model](data-model.md), [editor contract](contracts/editor-history.md), and [quickstart](quickstart.md).

Tasks use sequential IDs. `[P]` identifies work that can proceed alongside another task once shared prerequisites are complete. `[US1]` and `[US2]` identify story work. Source paths are relative to the Archi package directory. The story checkpoints use the acceptance walkthroughs and existing suites.

## Phase 1 — Setup

- [X] T001 Confirm Node.js 24 and desktop Chrome are available, install the locked dependencies from `package-lock.json`, and establish the pre-change baseline with the typecheck and existing integration suite from `package.json`.

## Phase 2 — Foundational

- [X] T002 Define the structured edit descriptor and metadata-only editor snapshot fields in `src/domain/plan.ts` according to the [editor snapshot contract](contracts/editor-history.md#editor-snapshot). Implement the [History timeline](data-model.md#history-timeline) fields `Entry.action kind`, `Entry.target descriptor`, `Entry.origin`, and `Entry.applied status` in the types. Preserve the existing `undoOrigin` shape.
- [X] T003 Replace the Undo stack with the timeline in `src/local-server/project-session.ts`. Implement [History timeline](data-model.md#history-timeline) fields `Timeline.baseline ProjectState`, `Timeline.entries`, `Timeline.cursor`, `Entry.ID`, and `Entry.post-edit state`. Append exactly one entry per accepted change, discard the undone suffix only after detecting a different state, and retain complete state through Undo and snapshot publication. Derive compact entries, statuses, and availability together.
- [X] T004 Implement the [Project editing session](data-model.md#project-editing-session) fields `Session.instance ID`, `Session.revision`, `Session.sequence`, and `Session.saved baseline` in `src/local-server/project-session.ts` and preserve their [transition rules](data-model.md#state-transitions). Wire project replacement to reset the timeline and keep save acknowledgement independent of traversal. Keep stale project and revision checks ahead of mutations.

**Checkpoint** — Snapshot reads and the existing update stream reflect the same project state and history. Undo preserves its previous one-step behavior.

## Phase 3 — User Story 1 — Review Recent Edits (P1)

**Goal** — Open a read-only list and identify recent changes and their origin.

**Independent test** — Start with an empty list. Add a wall, move a door, and confirm the readable entries appear newest first. Click an entry, close and reopen the list, and verify the plan and edit availability stay the same. Make an authorized MCP door move and verify the origin and Undo behavior.

- [X] T005 [P] [US1] Supply action and target descriptors for ordinary survey edits, topology changes, and accepted compensation reviews in `src/local-server/survey-api.ts`. Carry the original intent through pending choices and label accepted compound and deletion edits using the appropriate pre-edit target.
- [X] T006 [P] [US1] Supply descriptors for committed draft transitions and accepted repair choices in `src/local-server/draft-api.ts` and `src/local-server/draft-recovery.ts`. Leave cancelled, rejected, and superseded previews outside the commit path.
- [X] T007 [P] [US1] Supply the door-move descriptor and preserve MCP origin in `src/local-server/mcp-api.ts`. Keep tool results and grant and revision behavior compatible, following [the MCP fixture decision](research.md#mcp-verification-fixture).
- [X] T008 [P] [US1] Add History disclosure styling to `src/web/editor-2d/editor.css` for `.history-panel`, including a scrollable entry list and legible text statuses.
- [X] T009 [US1] Add the keyboard-operable History disclosure beside Undo in `src/web/main.ts` using `.history-panel`. Render the latest snapshot's list with read-only entries, action and target text, status, MCP origin, and empty-state text. Preserve existing editor interactions and clear old project entries when the instance changes.

**Checkpoint** — Run the History inspection and MCP-origin portions of [quickstart.md](quickstart.md) with the existing Undo control.

## Phase 4 — User Story 2 — Follow Undo and Redo (P2)

**Goal** — Traverse the linear sequence one edit at a time while the plan and open list stay synchronized.

**Independent test** — Leave History open after two edits. Undo both and redo both, checking the same entries and the corresponding 2D and 3D states at each step. Undo once more, attempt a no-op, then commit a different edit and confirm only the new edit removes the redo entries.

- [X] T010 [US2] Implement Redo in `src/local-server/project-session.ts` using the [History timeline](data-model.md#history-timeline) fields `Timeline.cursor` and `Entry.post-edit state` and the [state transitions](data-model.md#state-transitions). Preserve entry IDs, restore the complete next state, and leave the timeline and revision unchanged when a valid request has no step available.
- [X] T011 [US2] Add `POST /api/project/redo` in `src/local-server/browser-api.ts` using the existing editor origin and authentication checks, revision parser, and session queue. Return the agreed snapshot or conflict as defined in the [Undo and Redo contract](contracts/editor-history.md#undo-and-redo).
- [X] T012 [US2] Add the Redo button beside Undo and History in `src/web/main.ts`. Bind both controls to snapshot availability, submit the current revision, and reuse the ordered snapshot and feedback paths to refresh the History list and both views. Keep review and local preview invalidation consistent with other revision changes.

**Checkpoint** — Run the full traversal and branching walkthrough from [quickstart.md](quickstart.md).

## Phase 5 — Cross-cutting validation

- [X] T013 [P] Run the existing typecheck, Vitest, and Playwright commands in `package.json`. Verify draft and lock restoration, duplicate or stale traversal requests, and update-stream synchronization using [quickstart.md](quickstart.md) and `tests/integration/survey-session.test.ts` as references.
- [X] T014 [P] Execute the offline save and reopen, legacy-file, structured export, and accepted and rejected MCP scenarios in `specs/006-editor-action-history/quickstart.md`. Confirm that save retains the current list, reopen restores the saved plan with an empty list, and MCP results retain their published shape.

## Dependencies & Execution Order

- T001 → T002 → T003 → T004 establishes the shared session behavior.
- After T004, T005–T008 can run concurrently in separate files. T009 integrates the list, descriptors, and styles.
- After T004, T010 → T011 can proceed alongside US1. Complete T004 before further changes to the session. T012 follows T009 and T011 so the editor changes integrate against the endpoint and established disclosure.
- T013 and T014 follow both stories and can run independently with separate project fixtures and server instances.

## Parallel Example — User Story 1

After T004, work on survey labels (T005), draft and repair labels (T006), MCP labels (T007), and History styles (T008) independently. Then integrate the disclosure in T009.

## Parallel Example — User Story 2

After T004, implement session Redo and its route (T010 → T011) alongside US1's descriptor and UI work. Integrate the Redo control (T012) after the Story 1 editor changes are complete.

## Implementation Strategy

**MVP** — Complete the setup, shared foundation, and US1 to demonstrate a read-only list with recognizable edits, MCP attribution, and existing Undo.

**Full delivery** — Add US2 for single-step Redo with live status and plan updates. Close both validation tasks before treating the feature as ready.
