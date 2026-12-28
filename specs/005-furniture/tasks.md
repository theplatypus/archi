---

description: "Tasks for furniture"
---

# Tasks: Furniture

**Input**: Design documents from `/specs/005-furniture/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see
them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: One phase per user story, in the order of "Order of Work" in plan.md: shared core, stories 1 to 4, a try by the
project owner, then the rest.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"Piece" and "covers" are those of the specification. The look and gestures come from the approved mockup in `design/`, rules 37 to 45. Its code
isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is committed with the
light tag `005-phase-N`.

---

## Phase 1: Setup

**Purpose**: Start from a finished chat, and know how walls perform before pieces exist.

- [X] T001 (project owner) Merge the chat of `specs/004-assistant-chat/`, or agree to start without waiting for it. Then create the branch `005-furniture`
- [X] T002 Compare the files listed under "Source Code" in `specs/005-furniture/plan.md` with the merged code, and correct the plan and these tasks where they differ
- [X] T003 Run all tests on the unchanged code, on a computer that isn't busy, and record their number and the drag times of `tests/e2e/speed.spec.ts` in `specs/005-furniture/validation.md`

---

## Phase 2: Foundational

**Purpose**: Pieces in the shared core and in the file, with no screen. Blocks every story.

### Tests

- [X] T004 [P] Write tests in `tests/core/pieces.test.ts` for the computed items and the rule of `data-model.md`: box at any angle, touching a wall and going 0.5 mm into it, corners, slanted walls, joints of three walls, free walls inside a room, nearest place compared with a fine grid, in a room or anywhere, no place at all, distance straight ahead to a wall, and the room of a piece
- [X] T005 [P] Write tests in `tests/core/pieces-following.test.ts` for "Following walls" in `data-model.md`: nothing moved without need, moved by a wall, a corner, a thickness and a new partition, an outside wall that jumps past a piece, a partition that goes past, a deleted wall, an edit of an opening that moves no piece, openings pushed first, a refusal that names the piece, and no rounding left after going back and forth
- [X] T006 [P] Write tests in `tests/core/coverings.test.ts` for "Coverings" in `data-model.md`: every combination of heights below, equal and above for a window, a door and a plain opening (SC-004), 99 and 100 mm from the wall, both sides of a partition, a piece beside the opening or at an angle, several of each, and each sentence with and without a name
- [X] T007 [P] Write tests in `tests/core/piece-commands.test.ts` for `contracts/commands.md`: both forms of a place, usual and missing sizes, a copy, `keeps` and its default, an empty name, exactly there or refused with the piece and the wall, a locked wall, never refused for an opening, `start-plan`, and what `describe-plan` adds
- [X] T008 [P] Write tests in `tests/core/kinds.test.ts` that compare the kinds, types of room, first choices, usual sizes and heights with the tables of "Pieces by Room" in `specs/005-furniture/spec.md`
- [X] T009 [P] Extend `tests/core/format.test.ts` for `contracts/project-file.md`: the example and the schema of this feature, identical plan after saving and opening, a piece in a wall, of an unknown kind, out of range or with an unknown field refused as damaged, one that covers an opening accepted, and the example of openings refused as format 2

### Implementation

- [X] T010 [P] List the 39 kinds with their name, types of room, usual sizes and heights in `src/core/plan/kinds.ts`, following "Kinds" in `data-model.md` (FR-001 to FR-003)
- [X] T011 Add pieces to the plan in `src/core/plan/model.ts`, following `data-model.md` for `Piece.id`, `Piece.kind`, `Piece.name`, `Piece.x`, `Piece.y`, `Piece.angle`, `Piece.width`, `Piece.depth`, `Piece.height` and `Piece.aboveFloor`, with the limits, free ids and the comparison of two plans (FR-009, FR-027). Keep what follows from the walls when only pieces change in `src/core/plan/computed.ts` (FR-013). Add a helper that puts a piece in a plan to `tests/core/build.ts`
- [X] T012 Compute the box, the solid parts, the overlap, the nearest place, the room and the distance to a wall in `src/core/plan/pieces.ts`, comparing bounding boxes first (`research.md` sections 2, 3 and 5)
- [X] T013 Check pieces after walls and openings in `src/core/plan/rules.ts`, and name the piece in refusals, with the wall only when there is one, in `src/core/commands/command.ts` (FR-008, FR-024). Show the message of the refusal in `src/editor/modes.ts`
- [X] T014 Move pieces aside in `src/core/plan/pieces.ts`, and do it once walls and openings are found possible, after every command that changed walls or corners, in `src/core/commands/registry.ts` (FR-022 to FR-025, `research.md` section 4)
- [X] T015 [P] Work out which pieces cover an opening, those that are new between two plans, and the sentences in `src/core/plan/coverings.ts`. Neither the rules nor the commands that change a plan may import it (FR-010 to FR-012, `research.md` section 6)
- [X] T016 [P] Add `place-piece` in `src/core/commands/place-piece.ts`, with both forms of a place, following `data-model.md` for `Piece.kind`, `Piece.name`, `Piece.x`, `Piece.y`, `Piece.angle`, `Piece.width`, `Piece.depth`, `Piece.height` and `Piece.aboveFloor`
- [X] T017 [P] Add `move-piece` in `src/core/commands/move-piece.ts`, following `data-model.md` for `Piece.x`, `Piece.y` and `Piece.angle`
- [X] T018 [P] Add `set-piece` in `src/core/commands/set-piece.ts`, following "Resizing" in `data-model.md`, and `data-model.md` for `Piece.name`, `Piece.width`, `Piece.depth`, `Piece.height` and `Piece.aboveFloor`
- [X] T019 [P] Add `delete-pieces` in `src/core/commands/delete-pieces.ts`
- [X] T020 [P] Give pieces with their room, coverings and kinds in `src/core/commands/describe-plan.ts` (FR-029)
- [X] T021 Put the four commands in the list and pieces in `created` and `removed` in `src/core/commands/registry.ts`, export what the editor needs from `src/core/index.ts`, and correct the list of tools that `tests/mcp/tools.test.ts` expects (FR-028)
- [X] T022 Read and write format 3 in `src/core/format.ts`, checking the limits of `data-model.md` for every field of `Piece`, and point `tests/e2e/files.spec.ts` to the example of this feature (FR-030, FR-031)
- [X] T023 Give Archi its next version in `package.json`, so that older tools are refused (`research.md` section 12)
- [X] T024 Add the four commands to `tests/core/random-actions.ts`, start some plans with pieces, and check after each edit FR-008, FR-009, FR-010 and that no piece disappears unless it or its plan was removed. Count accepted placements, moves and pieces moved aside, so that the test can't pass on refusals alone (SC-006)
- [X] T025 Add 60 pieces to a second large home in `tests/core/fifty-walls.ts`, and measure the 12 tries of one blocked movement with and without them. Record it in `specs/005-furniture/validation.md` (`research.md` section 5)
- [X] T026 Extend `tests/core/agent.test.ts` for "Check the shared layer" in `quickstart.md`

**Checkpoint**: A home can be furnished through the registry. On screen, Archi looks and behaves as before.

---

## Phase 3: User Story 1 - Furnish a room (Priority: P1) 🎯 MVP

**Goal**: Pick a piece by its room and size, point and click.

**Independent Test**: In the starting room, place a bed against a wall and a table in the middle, delete one, and undo until the plan is back to
the start.

### Tests

- [X] T027 [P] [US1] Write tests in `tests/editor/furnishing.test.ts`: turning to a wall and back, corners, slanted walls, sides of neighbours, whole centimetres, Snap off and Alt, the other side of a wall, no place near the pointer, Escape, and selection after the click
- [X] T028 [P] [US1] Write `tests/e2e/furniture.spec.ts` with real pointer gestures for the six acceptance scenarios, two clicks at most for any usual size (SC-002), and no dialog (SC-005)

### Implementation

- [X] T029 [US1] Find where a piece lands, its angle and its guide in `src/editor/piece-snapping.ts`, with the distances of `contracts/editor.md` (FR-015, FR-016)
- [X] T030 [US1] Implement the Furnishing mode in `src/editor/pieces.ts` (FR-005, FR-006)
- [X] T031 [US1] Hold one selected piece, exclusive with walls and openings, the Furnish panel and its type of room in `src/editor/store.ts`. Take and leave the tool, place, select and delete (FR-007, FR-026, FR-033). Drop a piece that an assistant removed, keep the tool in `src/editor/carry-on.ts`, and delete with the keyboard in `src/editor/shortcuts.ts`
- [X] T032 [P] [US1] Draw one sign for each of the 39 kinds in `src/ui/canvas/signs.tsx`, with a test in `tests/e2e/furniture.spec.ts` that none is missing (FR-032)
- [X] T033 [US1] Draw the pieces from the lowest top to the highest, with names and dashed outlines, in `src/ui/canvas/Pieces.tsx`, and keep names of rooms readable over them in `src/ui/canvas/RoomLabel.tsx` (FR-032)
- [X] T034 [P] [US1] Show width, depth and distances to walls in `src/ui/canvas/PieceMarks.tsx`, also when Sizes is off (FR-005, FR-019)
- [X] T035 [US1] Add both to `src/ui/canvas/Canvas.tsx`, follow the pointer with the tool, select with a click and go down a stack with the next ones in `src/ui/canvas/useGestures.ts`, and show the labels and guides in `src/ui/canvas/GestureHints.tsx`
- [X] T036 [P] [US1] Add Furnish to `src/ui/rail/Rail.tsx` and `src/ui/Icon.tsx`, and build the types of room, pieces and usual sizes in `src/ui/panel/FurnishPanel.tsx` (FR-002 to FR-004, FR-034)
- [X] T037 [US1] Build the piece toolbar with Delete in `src/ui/selection/PieceToolbar.tsx`, place it with `src/ui/selection/place.ts`, and add the toolbar and the panel to `src/ui/App.tsx` and `src/ui/theme.css`

**Checkpoint**: A room can be furnished. This is the smallest version worth trying.

---

## Phase 4: User Story 2 - Try another layout by dragging (Priority: P1)

**Goal**: Drag, turn and copy pieces.

**Independent Test**: Drag a sofa from one wall to another, turn it, move it to the next room, and undo three times.

### Tests

- [X] T038 [P] [US2] Write tests in `tests/editor/moving-pieces.test.ts`: along a wall and to its other side, staying at the last place with a reason and following again, the earlier angle when leaving a wall, the round handle with and without Snap, a quarter turn beside a wall, a copy beside, further away and without any place, Escape and interruption, and nothing changed by a click
- [X] T039 [P] [US2] Add the six acceptance scenarios to `tests/e2e/furniture.spec.ts`, and a piece dragged out of a stack

### Implementation

- [X] T040 [US2] Implement moving in `src/editor/pieces.ts` and `src/editor/store.ts`: a dry run per movement, one transaction on release, counted as a gesture for which assistants wait (FR-014, FR-015, FR-026)
- [X] T041 [US2] Implement turning with the handle and by a quarter in `src/editor/pieces.ts` and `src/editor/store.ts` (FR-017)
- [X] T042 [US2] Copy to the nearest free side in `src/editor/pieces.ts` and `src/editor/store.ts`, as in `research.md` section 10 (FR-007)
- [X] T043 [US2] Show the round handle in `src/ui/canvas/PieceMarks.tsx`, drag pieces and the handle in `src/ui/canvas/useGestures.ts`, and add Turn and Copy to `src/ui/selection/PieceToolbar.tsx`

**Checkpoint**: Stories 1 and 2 work, together and alone.

---

## Phase 5: User Story 3 - See what doesn't fit under a window (Priority: P1)

**Goal**: Both the piece and the opening are marked, with the reason, and nothing is ever prevented.

**Independent Test**: Set a window to 70 cm above the floor. Put a piece of 90 cm under it, then change it to 70 cm, and compare.

### Tests

- [X] T044 [P] [US3] Write tests in `tests/editor/covering.test.ts`: marks in previews of a piece, an opening and a wall, the label during a gesture, a reason that something is impossible first, and the same accepted edits with every opening covered as with none (FR-011)
- [X] T045 [P] [US3] Write `tests/e2e/covering.spec.ts` for the seven acceptance scenarios, from plans that already have the heights to compare, until T060 types them, and check that the marks don't rely on colour alone and that no dialog opens

### Implementation

- [X] T046 [US3] Draw stripes, line and sign on pieces and openings in `src/ui/canvas/Coverings.tsx`, over everything but the handles, and add them to `src/ui/canvas/Canvas.tsx` and `src/ui/theme.css` (FR-011)
- [X] T047 [US3] Show the sentence in amber during a gesture in `src/ui/canvas/GestureHints.tsx` (FR-012)
- [X] T048 [US3] Say what covers what in `src/ui/panel/Reasons.tsx`, use it in `src/ui/panel/OpeningPanel.tsx` and in a first `src/ui/panel/PiecePanel.tsx`, and add Settings to `src/ui/selection/PieceToolbar.tsx` (FR-012)
- [X] T049 [US3] Announce pieces, coverings and new reasons in `src/ui/canvas/Pieces.tsx` and `src/ui/panel/Reasons.tsx`, as in "For screen readers" in `contracts/editor.md`

**Checkpoint**: The request behind this feature is met.

---

## Phase 6: User Story 4 - Keep reshaping a furnished home (Priority: P1)

**Goal**: Drag walls as freely as before, with furniture in place.

**Independent Test**: Place a wardrobe against the right wall, drag that wall inwards and back in one gesture, and compare the plan with the start.

### Tests

- [X] T050 [P] [US4] Extend `tests/editor/dragging.test.ts`: a piece moved aside and brought back in one gesture, a partition that goes past it, a window pushed before it, a new partition through it, and the reason that names it when the pointer is far beyond
- [X] T051 [P] [US4] Add the five acceptance scenarios to `tests/e2e/reshape.spec.ts`, each undone in one step
- [X] T052 [P] [US4] Measure in `tests/e2e/speed.spec.ts` a wall, a blocked wall and a piece dragged with 50 walls, 30 openings and 60 pieces (SC-007)

### Implementation

- [X] T053 [US4] Keep pieces, their marks and the reason up to date while walls are dragged, drawn, typed or thickened in `src/editor/store.ts`, `src/ui/canvas/Canvas.tsx` and `src/ui/canvas/GestureHints.tsx` (FR-023, FR-024)
- [X] T054 [US4] Bring T052 under 50 ms where it isn't, starting with the work for walls and the drawing of pieces in `src/core/plan/` and `src/ui/canvas/Pieces.tsx`, without fewer tries. Record the times in `specs/005-furniture/validation.md`
- [X] T055 [US4] (project owner) Try `dist/archi.html` beside `design/mockup/index.html`, rules 37 to 45 of `design/README.md` except typing and the handles on the sides, and a piece that goes to the next room when its room gets too small. Then drag walls in an empty plan. Write what feels different in `specs/005-furniture/feel-review.md` and fix it before Phase 7

**Checkpoint**: 🛑 The feel is approved. Nothing is built on top before that.

The project owner chose on 2026-12-28 to build phase 8 before this trial, and approved the feel of both the same evening.

---

## Phase 7: User Story 5 - Keep furniture in the project file (Priority: P1)

**Goal**: Every piece is found again another day.

**Independent Test**: Place one piece of each kind, change every setting, save, reopen offline, and compare.

- [X] T056 [P] [US5] Add the three acceptance scenarios to `tests/e2e/files.spec.ts`, offline, with one piece of each kind, the same marks after opening, and a file and a plan that stay unchanged after a refusal (SC-008)
- [X] T057 [US5] Correct in `src/editor/store.ts` and `src/ui/top-bar/ProjectDialogs.tsx` what T056 finds: messages, selection and panel after opening, unsaved changes

**Checkpoint**: Safe to use for a real plan.

---

## Phase 8: User Story 6 - Use real sizes (Priority: P2)

**Goal**: Exact sizes and distances, by hand or typed.

**Independent Test**: Type the three sizes of a wardrobe and its distance to a wall, and check them on the plan.

### Tests

- [X] T058 [P] [US6] Write tests in `tests/editor/piece-sizes.test.ts`: each side handle, the least size, stopped by a wall, typed width, depth and distances, commas and spaces, out of range, and a wall in the way
- [X] T059 [P] [US6] Write tests in `tests/editor/piece-settings.test.ts`: each setting, the middle or the back that stays, usual sizes, the angle, an empty name, and leaving a field
- [X] T060 [P] [US6] Add the five acceptance scenarios to `tests/e2e/furniture.spec.ts`, and change heights by typing in `tests/e2e/covering.spec.ts`

### Implementation

- [X] T061 [US6] Implement stretching in `src/editor/pieces.ts` and `src/editor/store.ts`, and its handles in `src/ui/canvas/PieceMarks.tsx` and `src/ui/canvas/useGestures.ts` (FR-018)
- [X] T062 [US6] Implement typing a size and a setting in `src/editor/pieces.ts` and `src/editor/store.ts` (FR-019 to FR-021)
- [X] T063 [P] [US6] Build the size field in `src/ui/selection/PieceSizeField.tsx`, opened by a click on a size in `src/ui/canvas/useGestures.ts` (FR-019)
- [X] T064 [P] [US6] Complete `src/ui/panel/PiecePanel.tsx` with the name, usual sizes, sizes, heights and angle, and let `src/ui/panel/SettingField.tsx` show degrees (FR-020)

**Checkpoint**: Everything in the mockup works.

---

## Phase 9: User Story 7 - Let an assistant furnish (Priority: P2)

**Goal**: An assistant furnishes a room, and knows when a window is covered.

**Independent Test**: From an assistant, place a low piece under a window, then a high one, and undo both in Archi.

### Tests

- [X] T065 [P] [US7] Extend `tests/bridge/messages.test.ts`: `warnings` in both results, and a selected piece
- [X] T066 [P] [US7] Extend `tests/mcp/tools.test.ts` for `contracts/tools.md`: one accepted and one refused call for each new tool, the declarations, a refusal that names the piece, and the warnings
- [X] T067 [P] [US7] Extend `tests/editor/assistant.test.ts` and `tests/editor/changes.test.ts`: only new coverings warned about, whichever command made them, in changes and tries, "Look only", and news about pieces that were added, changed or moved aside
- [X] T068 [P] [US7] Extend `tests/editor/interrupted.test.ts` and `tests/editor/two-at-work.test.ts` for each mode of a piece while an assistant changes or deletes it
- [X] T069 [P] [US7] Add the three acceptance scenarios to `tests/e2e/assistant-changes.spec.ts`, and "this one" for a piece to `tests/e2e/assistant-selection.spec.ts`

### Implementation

- [X] T070 [US7] Add `warnings` and the selected piece to `src/bridge/messages.ts` and `src/editor/assistant.ts` (FR-029)
- [X] T071 [US7] Write the instructions, the cause of a refusal and the changed descriptions in `src/mcp/wording.ts` and `src/core/commands/`, as in `contracts/tools.md`
- [X] T072 [US7] Point out pieces in `src/editor/changes.ts` and `src/ui/canvas/Fresh.tsx`, and carry on with typing about a piece in `src/editor/carry-on.ts`

**Checkpoint**: All stories work.

---

## Phase 10: Polish and final checks

- [X] T073 Compare every zone with `design/mockup/index.html` at 1,440 and 1,000 pixels in `tests/e2e/screen.spec.ts`, and correct what differs
- [X] T074 [P] Run 10,000 random edits with `tests/core/random-edits.test.ts` and record the result in `specs/005-furniture/validation.md` (SC-006)
- [X] T075 [P] Describe furniture in `README.md`, and that projects saved before can't be opened
- [X] T076 Go through `specs/005-furniture/quickstart.md`, except the parts for people, and record it in `specs/005-furniture/validation.md`
- [ ] T077 (project owner) Ask an assistant 10 times to furnish a bedroom with a low window (SC-009), and note the results in `specs/005-furniture/validation.md`. If fewer than 9 succeed, give the nearest place in refusals
- [ ] T078 (project owner) Time a bedroom and a kitchen with people who have never used Archi, and show the marks to five (SC-001, SC-003, SC-010). Note the results in `specs/005-furniture/validation.md`
- [ ] T079 (project owner) Compare the feel with the mockup and with walls before this feature (SC-011), and note it in `specs/005-furniture/feel-review.md`

---

## Dependencies

```text
Phase 1 ──▶ Phase 2 ──▶ Phase 3 (US1) ──▶ Phase 4 (US2) ──▶ Phase 5 (US3) ──▶ Phase 6 (US4) ──🛑▶ Phase 7 (US5) ──▶ Phase 8 (US6) ──▶ Phase 9 (US7) ──▶ Phase 10
```

- After phase 3, stories 2 to 7 don't need each other's results, with two exceptions: the marks of story 7 come from story 3, and T064 completes the
  panel that T048 starts. They are in this order because they change `src/editor/pieces.ts`, `src/editor/store.ts` and the canvas.
- In phase 2: T010 → T011 → T012 → T013 → T014, then T015 to T020, then T021 → T022 → T024. T025 needs T014, and T026 needs T021.
- T055 blocks everything after it, except phase 8, which the project owner asked for first.
- T077 needs phase 9. T078 needs phase 8.

## Working in Parallel

- **Phase 2**: T004 to T009 together. T015 to T020 together, once T014 is done.
- **Phase 3**: T027 and T028 together. T032, T034 and T036 beside T029 to T031.
- **Phases 4 and 5**: their two tests together. The implementation is one after the other.
- **Phase 6**: T050 to T052 together.
- **Phase 8**: T058 to T060 together, then T063 beside T064 once T062 is done.
- **Phase 9**: T065 to T069 together.

## Strategy

The first version to try is the end of phase 3. The request behind the feature, a cabinet too high for a window, is met at the end of phase 5. Real plans
should wait for phase 7. Every phase leaves the earlier ones working.
