---

description: "Tasks for window openings"
---

# Tasks: Window Openings

**Input**: Design documents from `/specs/007-window-openings/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see
them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: The mockup first, then the shared core, then one phase per user story, as in "Order of Work" in plan.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"Way of opening", "inside" and "leaf" are those of the specification. The mockup is throwaway code: its look counts, and its code isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is committed with the
light tag `007-phase-N`. Tags aren't pushed. The branch is only merged after phase 7, because `main` goes online by itself.

---

## Phase 1: Mockup and setup

**Purpose**: Agree on the look before anything is built, and know where the tests and the speed stand.

- [X] T001 Run all tests on the unchanged code, on a computer that isn't busy, and record their number and the drag times of `tests/e2e/speed.spec.ts` in a new `specs/007-window-openings/validation.md`
- [X] T002 Draw the five signs and "Also tilts" in `design/mockup/index.html`, from the proposals of section 4 of `research.md`, also while placing and dragging. A window opens to the inside of its wall, or to the pointer's side (FR-002, FR-003, FR-012 to FR-014)
- [X] T003 Add the way of opening and "Also tilts" to the settings of a window, the hinge and side buttons to its toolbar, and move its sizes and toolbar out of the way of its leaves, in `design/mockup/index.html`, as in `contracts/editor.md` (FR-005, FR-006, FR-015)
- [X] T004 In the example of `design/mockup/index.html` that the yellow button opens, show each way of opening, a French window, a window that opens outside, and furniture under two of the windows
- [X] T005 Describe windows in `design/README.md`, as rules from 54 on that no other rule contradicts, with the status "to be approved"
- [X] T006 (project owner) Try the mockup, settle the signs and the names, and approve it. Then note the date in `design/README.md`, and correct `contracts/editor.md` and section 4 of `research.md` where they differ from what was approved

**Checkpoint** 🛑: No screen is built before T006. Phase 2 doesn't touch the screen and can begin after T001.

---

## Phase 2: Foundational

**Purpose**: How a window opens, in the shared core and in the file. Blocks every story.

### Tests

- [ ] T007 [P] Extend `tests/core/openings.test.ts` for the inside of a wall in "Side" of `data-model.md`: each wall of the starting room and of the same room with its walls drawn the other way, a wall between two rooms, a wall without a room, a wall with a room beside one part only, and slanted walls (SC-004)
- [ ] T008 [P] Extend `tests/core/opening-commands.test.ts` for `contracts/commands.md`: the defaults of a new window and its hinges by the nearest neighbour, each type, sizes and place kept when the type changes, fields kept for later, each row of the table "Side" of `data-model.md` with and without a given side, and each refusal with its message. Doors behave as before
- [ ] T009 [P] Extend `tests/core/format.test.ts` for `contracts/project-file.md`: the example and the schema of this feature, identical plan after saving and opening, a window without one of its fields or with another value and a door that tilts refused as damaged, and the examples of the three earlier formats refused with their number

### Implementation

- [ ] T010 Add to `Window` in `src/core/plan/model.ts` the fields of `data-model.md`: `Window.type`, `Window.hinges`, `Window.opensTo` and `Window.alsoTilts`, with the function that says which type uses which field. Give windows of `tests/core/build.ts` the values of a new window
- [ ] T011 Move the search for the side of a room from `src/editor/openings.ts` to `src/core/plan/openings.ts`, as the inside of a wall at a place, and use it from there in the editor without changing what it does (`research.md` section 2)
- [ ] T012 Add the types of a window and `alsoTilts` to `src/core/commands/command.ts`, and their defaults, the side and the refusals to `src/core/commands/place-opening.ts`, following `data-model.md` for `Window.type`, `Window.hinges`, `Window.opensTo` and `Window.alsoTilts` (FR-001 to FR-004, FR-019)
- [ ] T013 [P] Change them in `src/core/commands/set-opening.ts`, following `data-model.md` for `Window.type`, `Window.hinges`, `Window.opensTo` and `Window.alsoTilts`. The usual width of a type stays for doors only (FR-007, FR-008)
- [ ] T014 [P] Keep a window opening to the inside or to the outside on another wall in `src/core/commands/move-opening.ts`, following "Side" and `Window.opensTo` in `data-model.md` (FR-009)
- [ ] T015 Read and write format 4 in `src/core/format.ts`, checking `Window.type`, `Window.hinges`, `Window.opensTo` and `Window.alsoTilts` as in `data-model.md`. Export what the editor needs from `src/core/index.ts` (FR-020, FR-021)
- [ ] T016 Use the example of this feature instead of that of furniture in `tests/e2e/files.spec.ts`, `tests/e2e/covering.spec.ts` and `tests/e2e/online.spec.ts`, and add the example of furniture to the files that are refused. Correct the messages that name format 3
- [ ] T017 Give Archi version 0.4.0 in `package.json`, `package-lock.json` and `design/mockup/index.html`, raise the number to 2 in `src/bridge/relay.ts`, and write the new fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json` (`research.md` section 9)
- [ ] T018 Correct the windows that other tests expect or write, found with `npm run check` and `npm test`, among them those in `tests/chat/pretend-agent.ts`, `tests/editor/placing.test.ts` and `tests/editor/sliding.test.ts`. Change only the new fields, so that a real regression still shows
- [ ] T019 Place, change and move windows of every type in `tests/core/random-actions.ts`. In `tests/core/random-edits.test.ts`, check after each edit that no window opens differently unless the edit asked for it or moved it to another wall (FR-010, FR-011, SC-006)
- [ ] T020 Extend `tests/core/agent.test.ts` for "Check the shared layer" in `quickstart.md`

**Checkpoint**: Windows can be configured through the registry, and are saved. On screen, they still look as before.

---

## Phase 3: User Story 1 - See how a window opens (Priority: P1) 🎯 MVP

**Goal**: A window shows its leaves and what they sweep, and opens into the room from the start.

**Independent Test**: In the starting room, place a window in an outside wall. It shows two leaves that open into the room. Save, reopen, and see
the same.

**Needs**: T006 and phase 2.

### Tests

- [ ] T021 [P] [US1] Extend `tests/editor/placing.test.ts`: the inside whatever side the pointer is on, the pointer's side without a single inside, and the change when the pointer crosses such a wall
- [ ] T022 [P] [US1] Extend `tests/editor/sliding.test.ts`: along its wall, to another wall with and without a single inside, a window that opens outside, and back to the first wall in the same drag
- [ ] T023 [P] [US1] Add the four acceptance scenarios to `tests/e2e/openings.spec.ts` with real pointer gestures: the sign during placing, dragging and widening, one undo for each, no dialog, and neither toolbar, size field nor sizes over the leaves on walls in the four directions
- [ ] T024 [P] [US1] Save, reopen and compare a window of each type in `tests/e2e/files.spec.ts`, offline (SC-005)

### Implementation

- [ ] T025 [US1] Give a window the pointer's side where there is no single inside, while placing and sliding, in `src/editor/openings.ts` (FR-003, FR-009)
- [ ] T026 [US1] Say how far any opening comes out of its wall, and put the sizes of a window where it doesn't open, in `src/editor/openings.ts`, with the table of types of `data-model.md` (`research.md` section 5)
- [ ] T027 [US1] Draw the five signs and "Also tilts" as approved in `src/ui/canvas/Openings.tsx` and `src/ui/theme.css`. Only the opening in the wall can be held (FR-012 to FR-014)
- [ ] T028 [US1] Put the toolbar and the size field past the leaves in `src/ui/selection/place.ts`, and check the labels and guides of `src/ui/canvas/GestureHints.tsx` and `src/ui/canvas/Coverings.tsx` with sizes on the other side (FR-015)
- [ ] T029 [US1] Correct the tests that expect the sizes of a window in the room, among them those in `tests/editor/opening-sizes.test.ts`, `tests/e2e/openings.spec.ts` and `tests/e2e/screen.spec.ts`

**Checkpoint**: Every new window shows how it opens. This is the smallest version worth trying.

---

## Phase 4: User Story 2 - Choose how a window opens (Priority: P1)

**Goal**: Change the way of opening, the hinges, the side and "Also tilts" on screen.

**Independent Test**: Give one window each way of opening in turn, then change its hinges and its side, and undo until it is as it was.

### Tests

- [ ] T030 [P] [US2] Extend `tests/editor/opening-settings.test.ts`: each type, both flips, "Also tilts", fields found again after Fixed, one undo step for each, nothing for a flip that the type doesn't use, and doors as before
- [ ] T031 [P] [US2] Add the seven acceptance scenarios to `tests/e2e/openings.spec.ts`: which buttons are offered for each type, their names, the keyboard, and at most two clicks (SC-002)

### Implementation

- [ ] T032 [US2] Change the type, hinges, side and "Also tilts" of the selected window in `src/editor/store.ts`, with the actions that doors have (FR-016, FR-017)
- [ ] T033 [P] [US2] Add the way of opening and "Also tilts" to `src/ui/panel/OpeningPanel.tsx`, with their look in `src/ui/theme.css` (FR-005, FR-022)
- [ ] T034 [P] [US2] Offer the hinge, direction and side buttons that the type uses in `src/ui/selection/OpeningToolbar.tsx`, with the names of `contracts/editor.md` (FR-006)

**Checkpoint**: The request behind the feature is met.

---

## Phase 5: User Story 3 - Make a French window (Priority: P2)

**Goal**: A window with two leaves down to the floor.

**Independent Test**: Turn a new window into one of 140 × 215 cm on the floor, with two leaves that open into the room.

- [ ] T035 [P] [US3] Add the first acceptance scenario to `tests/e2e/openings.spec.ts`, typed in the settings, and compare its sign with that of a double door of the same width (FR-008, FR-013)
- [ ] T036 [P] [US3] Add the second one to `tests/e2e/covering.spec.ts`, and check in `tests/core/coverings.test.ts` that the way a window opens changes no mark (FR-011)
- [ ] T037 [US3] Correct what these tests find in `src/ui/canvas/Openings.tsx` and `src/ui/canvas/Coverings.tsx`. If they find nothing, say so in `specs/007-window-openings/validation.md`

**Checkpoint**: French windows can be drawn and told from doors.

---

## Phase 6: User Story 4 - Ask an assistant (Priority: P2)

**Goal**: An assistant reads and changes how windows open.

**Independent Test**: From an assistant, read how each window opens, change one, have one change refused, and undo the first in Archi.

### Tests

- [ ] T038 [P] [US4] Extend `tests/mcp/tools.test.ts` for `contracts/tools.md`: the four fields in what is read, one accepted and one refused call for each of the three tools, and "Look only"
- [ ] T039 [P] [US4] Extend `tests/editor/changes.test.ts` and `tests/editor/interrupted.test.ts`: news about a window that only opens differently, and typing or dragging a window while an assistant changes it
- [ ] T040 [P] [US4] Add the three acceptance scenarios to `tests/e2e/assistant-changes.spec.ts`, and a change of a window through the relay to `tests/e2e/online-assistant.spec.ts`

### Implementation

- [ ] T041 [US4] Describe windows for assistants in `src/core/commands/describe-plan.ts`, `src/core/commands/place-opening.ts`, `src/core/commands/set-opening.ts` and `src/core/commands/move-opening.ts`, as in `contracts/tools.md` (FR-018)
- [ ] T042 [US4] Write the fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json` again, because they include the descriptions. The number stays 2, which hasn't been online yet

**Checkpoint**: All stories work.

---

## Phase 7: Polish and final checks

- [ ] T043 Compare windows, their settings and their toolbar with `design/mockup/index.html` at 1,440 and 1,000 pixels in `tests/e2e/screen.spec.ts`, and correct what differs
- [ ] T044 [P] Put windows of every type in the homes of `tests/core/fifty-walls.ts`, run `tests/e2e/speed.spec.ts` and `tests/e2e/speed-online.spec.ts`, and compare with T001 in `specs/007-window-openings/validation.md` (SC-007)
- [ ] T045 [P] Run 10,000 random edits with `tests/core/random-edits.test.ts` and record the result in `specs/007-window-openings/validation.md` (SC-006)
- [ ] T046 [P] Describe windows and format 4 in `README.md`: what they can do, that earlier projects can't be opened, and the links to this specification and its project file
- [ ] T047 Go through `specs/007-window-openings/quickstart.md`, except the parts for people, and record it in `specs/007-window-openings/validation.md`
- [ ] T048 (project owner) Ask an assistant 10 times to change the windows of one room (SC-008), and note the results in `specs/007-window-openings/validation.md`. If fewer than 9 succeed, name the room that a window opens into in `src/core/commands/describe-plan.ts` and complete `src/mcp/wording.ts`
- [ ] T049 (project owner) Time one window with someone new to Archi, and show a plan with the five kinds to five people (SC-001, SC-003). Note the results in `specs/007-window-openings/validation.md`
- [ ] T050 (project owner) Compare the signs and the buttons with the mockup (SC-009), and decide on the merge, which puts format 4 online

---

## Dependencies

```text
T001 ──▶ Phase 2 ───────────────┐
T002 to T005 ──▶ T006 🛑 ───────┴──▶ Phase 3 (US1) ──▶ Phase 4 (US2) ──▶ Phase 5 (US3) ──▶ Phase 6 (US4) ──▶ Phase 7
```

- In phase 1, T002 to T004 change the same file, one after the other.
- In phase 2: T010 → T011 → T012, then T013 and T014, then T015 → T016 → T017 → T018, then T019 and T020. The tests don't compile between T010 and T018, so phase 2 is one commit.
- Story 2 needs the signs of story 1. Story 3 needs the settings of story 2 only for its end-to-end test.
- Story 4 only needs phase 2 for T038, T041 and T042. Its other tests look at the screen, so they need story 1.
- T048 needs phase 6. T049 needs phase 4. T050 is last.

## Working in Parallel

- **Phases 1 and 2**: the core, while the project owner looks at the mockup.
- **Phase 2**: T007 to T009 together. T013 beside T014.
- **Phase 3**: T021 to T024 together, but T023 and T024 are in files that T029 and T016 also change. The implementation is one after the other.
- **Phase 4**: T030 beside T031, then T033 beside T034 once T032 is done.
- **Phase 5**: T035 beside T036.
- **Phase 6**: T038 to T040 together.
- **Phase 7**: T045 beside T046. T044 needs the computer for itself.

## Strategy

The first version to try is the end of phase 3: every window shows how it opens. The request behind the feature is met at the end of phase 4. Every phase leaves the earlier
ones working, but nothing is merged before phase 7, so that projects change format only once.
