---

description: "Tasks for several levels, Part A: floors of the building"
---

# Tasks: Several Levels, Part A (Floors of the Building)

**Input**: Design documents from `/specs/008-several-levels/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**⏸ Waits for**: [window openings](../007-window-openings/spec.md), merged into main. Only T001 can be done before.

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: As in "Order of Work" in plan.md: the home with one floor, the core of floors, one phase per user story, then the final checks. Stories 4 and 5, and the part of story 6 about levels, belong to Part B and
aren't here.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

*Floor*, *line up* and *other floors* are those of the specification. The look and gestures come from the approved mockup in `design/`, under "Floors of the building". Its code isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is committed with the light tag `008-phase-N`. Nothing is merged into main before phase 8 is done, because main
goes online by itself.

---

## Phase 1: Setup

**Purpose**: Start from a finished window openings, with one mockup that shows both.

- [X] T001 (project owner) Merge window openings of `specs/007-window-openings/`, or decide to start without it. Decided on 2027-01-01: start on its branch, before it is merged
- [X] T002 Put the branch of this feature on top of that of window openings, with the documents of `specs/008-several-levels/` and the changes to `design/`. Join both versions of `design/mockup/index.html` and `design/README.md`, keep every rule, and give the rules for floors the numbers after those for windows, references such as "(62)" in rule 43 included
- [X] T003 Correct the two differences named in `specs/008-several-levels/plan.md` in `design/mockup/index.html`: walls that stand free inside a room aren't copied, and an opening in a wall without a room beside it isn't marked for the ceiling. Then try windows and floors in it again, at 1,440, 1,000 and 760 pixels
- [X] T004 Compare the files listed under "Source Code" in `specs/008-several-levels/plan.md`, the format, the version and the number of the relay with the merged code, and correct the documents and these tasks where they differ. If window openings wasn't merged, take format 4, Archi 0.4.0 and number 2, and take the fields of windows out of `specs/008-several-levels/contracts/example.archi` and `specs/008-several-levels/contracts/project-file.schema.json`
- [X] T005 Run all tests on the unchanged code, on a computer that isn't busy, and record their number and the times of `tests/e2e/speed.spec.ts` in `specs/008-several-levels/validation.md`

---

## Phase 2: Foundational - A home with one floor

**Purpose**: The project is a home, and nobody notices. Blocks everything else. No new behaviour on screen in this phase.

### Tests

- [X] T006 [P] Write tests in `tests/core/home.test.ts` for "Computed" in `data-model.md`: place in the order, usual and given names, heights above and below the ground (SC-002), area of the home, comparison of two homes, and the floors that a step is about when one is new, gone or different
- [X] T007 [P] Extend `tests/core/session.test.ts` for `contracts/session.md`: a new session without a home, steps with homes, `on(floor)` with its plan and answers, a dry run that leaves every other floor the same object, a refusal in the middle of changes to two floors, and a change that leaves the home identical
- [X] T008 [P] Write tests in `tests/core/floor-input.test.ts` for "Changed commands" and "Refusals" in `contracts/commands.md`: `floor` in the schema of every command about a plan, left out with one floor, refused with the list of floors when there are several, a floor that isn't there, and the floor in results and refusals
- [X] T009 [P] Extend `tests/core/format.test.ts` for `contracts/project-file.md`: the example and the schema of this feature, identical home after saving and opening, two floors with one id, a `ground` that isn't there, no floor, 21 floors, heights out of range and an impossible plan on one floor refused as damaged, and the examples of formats 1 to 4 refused

### Implementation

- [X] T010 Define the home and its floors in `src/core/home/home.ts`, following `data-model.md` for `Home.floors`, `Home.ground`, `Floor.id`, `Floor.name`, `Floor.ceiling`, `Floor.thickness` and `Floor.plan`, with the starting home, free ids of floors and everything T006 tests (FR-001, FR-008 to FR-010, `research.md` sections 1 and 11). Add a helper that makes a home of plans to `tests/core/build.ts`
- [X] T011 Let commands be about the home or about a plan in `src/core/commands/command.ts`. In `src/core/commands/registry.ts`, add `floor` to the schema of those about a plan, take it out of the input, run them on the plan of that floor, and give the floor in results and refusals (FR-037, FR-039, `research.md` section 2)
- [X] T012 Keep homes in `src/core/session/history.ts`, and hold the home and give `on(floor)` in `src/core/session/session.ts` (FR-018, `research.md` sections 4 and 5)
- [X] T013 Give all floors, where they lie, areas and the kinds once in `src/core/commands/describe-plan.ts`, with the optional `floor`. Leave `tooTall` for T026 (FR-038)
- [X] T014 Read and write format 5 in `src/core/format.ts`, checking the limits of `data-model.md` for `Floor.id`, `Floor.name`, `Floor.ceiling`, `Floor.thickness`, `Home.floors` and `Home.ground`, with each element still on a line of its own (FR-041, FR-042). Point `tests/e2e/files.spec.ts`, `tests/e2e/online.spec.ts` and `tests/e2e/covering.spec.ts` to the example of this feature
- [X] T015 Export what the editor needs from `src/core/index.ts`
- [X] T016 Hold the home, the shown floor and the saved home in `src/editor/store.ts`, with `plan` as that of the shown floor, and save and open homes (FR-007, FR-041)
- [X] T017 Take the view of one floor in place of the session in `src/editor/modes.ts`, `src/editor/drawing.ts`, `src/editor/openings.ts`, `src/editor/pieces.ts` and `src/editor/carry-on.ts`. Only the type changes
- [X] T018 Use the home in `src/editor/assistant.ts`, with changes and news about the shown floor as before. Results by floor come in phase 7
- [X] T019 Start sessions from a home in all tests in `tests/core/`, `tests/editor/`, `tests/mcp/`, `tests/relay/` and `tests/chat/`, and in `tests/e2e/speed-page.tsx`, without changing what they expect
- [X] T020 Give Archi version 0.5.0 in `package.json` and `package-lock.json`, and the relay number 3 in `src/bridge/relay.ts`, with the new fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json`

**Checkpoint**: Every test of the earlier features passes. Archi looks and behaves as before, and saves format 5.

---

## Phase 3: Foundational - Several floors in the core

**Purpose**: Everything about floors that needs no screen. Blocks every story.

### Tests

- [ ] T021 [P] Write tests in `tests/core/floor-commands.test.ts` for "New commands" and "Refusals" in `contracts/commands.md`: both ends of the list, both kinds of walls, `newFloor` used later in the same transaction, limits, an empty name, each floor deleted in turn with the ground floor that follows, locks back after undo, the only floor, a 21st one, and no walls to copy
- [ ] T022 [P] Write tests in `tests/core/outside.test.ts` for `data-model.md`: walls copied with place, thickness and kind, unlocked, without partitions, openings, names and furniture; two separate outlines; a closed room that stands inside another one; an attached corner that becomes free; faces that line up, over a part, with another thickness, within 0.5 mm and beyond, in the opposite direction; and distances, slanted walls included
- [ ] T023 [P] Write tests in `tests/core/too-tall.test.ts`: a top below, at and above the ceiling for a piece and each kind of opening, on the floor and higher, a piece outside every room, an opening in a wall without a room, each sentence, and warnings that are new after any change, a lower ceiling included (SC-005 for a flat ceiling)
- [ ] T024 [P] Write a test in `tests/core/layers.test.ts` that no file in `src/core/plan/` imports `src/core/home/`, and that no rule and no command that changes something imports lining up, `too-tall.ts` or `coverings.ts`

### Implementation

- [ ] T025 [P] Work out outside faces, copied walls, where faces line up and how far apart they are in `src/core/home/outside.ts` (FR-004, FR-046, `research.md` sections 6 and 7)
- [ ] T026 [P] Work out what is too tall, its sentences and the new warnings of a change in `src/core/home/too-tall.ts`, and give `tooTall` in `src/core/commands/describe-plan.ts` (FR-045, `research.md` section 9)
- [ ] T027 Add the reasons about floors to `src/core/commands/command.ts`, or to `src/core/plan/rules.ts` if they can stay with the others
- [ ] T028 [P] Add `add-floor` in `src/core/commands/add-floor.ts`, following `data-model.md` for `Floor.id`, `Floor.name`, `Floor.ceiling`, `Floor.thickness` and the limit of `Home.floors` (FR-002 to FR-004, FR-009)
- [ ] T029 [P] Add `set-floor` in `src/core/commands/set-floor.ts`, following `data-model.md` for `Floor.name`, `Floor.ceiling` and `Floor.thickness` (FR-008, FR-009)
- [ ] T030 [P] Add `delete-floor` in `src/core/commands/delete-floor.ts`, following "Changes to floors" in `data-model.md` for `Home.floors` and `Home.ground` (FR-011)
- [ ] T031 Put the three commands in the list in `src/core/commands/registry.ts`, describe one floor in `src/core/commands/start-plan.ts` (FR-019), export the rest from `src/core/index.ts`, and correct the list of tools in `tests/mcp/tools.test.ts` and the fingerprint in `tests/bridge/agreed-online.json`
- [ ] T032 Use several floors in `tests/core/random-actions.ts`: add, change and delete them, edit any of them, and check after each edit that every plan follows the rules, no other floor has changed, no lock appeared and undo restores the home. Count accepted changes of each kind, so that the test can't pass on refusals alone (SC-007, SC-008)
- [ ] T033 Extend `tests/core/agent.test.ts` for "Check the shared layer" in `quickstart.md`

**Checkpoint**: A house with several floors can be made through the registry. On screen, there is still one.

---

## Phase 4: User Story 1 - Add the other floors of my home (Priority: P1) 🎯 MVP

**Goal**: Add a floor above or below, and go from one to the other.

**Independent Test**: Draw a ground floor with partitions, a door and furniture. Add a floor above with the same outside walls and a blank one below, switch between the three, save, reopen, and undo everything. Renaming, which the specification
also tries here, comes with story 3.

### Tests

- [ ] T034 [P] [US1] Write tests in `tests/editor/floors.test.ts` for "Showing another floor" in `data-model.md`: same zoom and place, no step, selection cleared, typing kept or dropped, a chain of walls that ends, undo and redo on another floor and of a floor that is added, opening a project, unsaved changes on a floor that isn't shown, and starting again on one floor
- [ ] T035 [P] [US1] Write `tests/e2e/floors.spec.ts` with real pointer gestures for the six acceptance scenarios, two clicks at most to show a floor (FR-005), a home with one floor that takes no more actions than before (FR-020), a long name, the keyboard in the list, and no dialog
- [ ] T036 [P] [US1] Add a home of three floors with locks, furniture and every kind of opening to `tests/e2e/files.spec.ts`, offline, saved and opened identical (SC-009)

### Implementation

- [ ] T037 [US1] Show a floor, add one and choose the one to show when another is gone or a step is about another in `src/editor/floors.ts` and `src/editor/store.ts` (FR-002, FR-003, FR-005, FR-006, FR-018)
- [ ] T038 [US1] Fit a blank floor to the one next to it in `src/editor/view.ts` and `src/editor/store.ts`
- [ ] T039 [US1] Build the button and the list in `src/ui/top-bar/FloorList.tsx`, with areas, adding, the reason when there are no walls to copy, and Settings left out until T054 (FR-003, FR-005, FR-017, `research.md` section 13)
- [ ] T040 [US1] Put the list after the menu of the project, and the floor in the names of undo and redo, in `src/ui/top-bar/TopBar.tsx`. Style both and shrink the bar at 740 and 640 pixels in `src/ui/theme.css`, as in `contracts/editor.md`
- [ ] T041 [US1] Announce the floor that is shown, as in "Keyboard and screen readers" in `contracts/editor.md`, in `src/ui/top-bar/FloorList.tsx`

**Checkpoint**: A house with several floors can be drawn and saved. This is the smallest version worth trying.

---

## Phase 5: User Story 2 - Line up a floor with the one below (Priority: P1)

**Goal**: See the floor below faded, put walls exactly above others, and see where outside walls differ.

**Independent Test**: On the upper floor, draw a partition that snaps to two walls of the ground floor, try to select a ground floor wall, then hide the ground floor.

### Tests

- [ ] T042 [P] [US2] Write tests in `tests/editor/other-floors.test.ts`: what is seen from each floor, as in the table of `data-model.md`; walls and ends attracted middle on middle, face on face and to corners; the own floor first at the same distance and when joining; nothing attached and no reference kept; Snap off, Alt and hidden floors; and each wall of the table during a gesture
- [ ] T043 [P] [US2] Add the six acceptance scenarios to `tests/e2e/floors.spec.ts`, with the distance from outside face to outside face, walls of another thickness, a smaller floor that lines up over a part, and labels that don't cover names of rooms
- [ ] T044 [P] [US2] Measure in `tests/e2e/speed.spec.ts` a wall dragged and another floor shown, with 5 floors of 50 walls, 30 openings and 60 pieces, made in `tests/core/fifty-walls.ts` and served by `tests/e2e/speed-page.tsx` (SC-003)

### Implementation

- [ ] T045 [US2] Give what is seen of other floors, and the places that attract, in `src/editor/floors.ts`, and hide or show them in `src/editor/store.ts` (FR-013, FR-014, FR-046)
- [ ] T046 [US2] Attract walls, corners and ends to these places in `src/editor/snapping.ts`, and pass them on in `src/editor/modes.ts`, `src/editor/drawing.ts`, `src/editor/carry-on.ts` and `src/editor/store.ts` (FR-016, `research.md` section 8)
- [ ] T047 [US2] Draw the faded floor, the outside walls that are apart with their labels, and the distances in `src/ui/canvas/OtherFloors.tsx`, each drawn again only when it changes. Add it to `src/ui/canvas/Canvas.tsx` and `src/ui/theme.css`, in the order of `contracts/editor.md`, without reacting to the pointer (FR-015, FR-046)
- [ ] T048 [US2] Add the switch to `src/ui/top-bar/FloorList.tsx`, and say the distance with the selected wall in `src/ui/canvas/OtherFloors.tsx`
- [ ] T049 [US2] Bring T044 under 50 ms and 200 ms where it isn't, starting with `src/ui/canvas/OtherFloors.tsx`, and record the times in `specs/008-several-levels/validation.md`
- [ ] T050 [US2] (project owner) Try `dist/archi.html` beside `design/mockup/index.html`, with the rules for floors in `design/README.md` except settings and deleting. Then draw for a while in a home with one floor. Write what feels different in `specs/008-several-levels/feel-review.md` and fix it before phase 6

**Checkpoint**: 🛑 The feel is approved. Nothing is built on top before that.

---

## Phase 6: User Story 3 - Set heights, rename and delete floors (Priority: P2)

**Goal**: Real heights and names, floors that can go, and marks on what is too tall.

**Independent Test**: In a project with three floors, change a ceiling height, rename a floor, delete the middle one, and undo each change.

### Tests

- [ ] T051 [P] [US3] Write tests in `tests/editor/floor-settings.test.ts`: each setting, an empty name, commas and spaces, out of range, leaving a field, Escape, marks that follow while typing, the settings that go to the next floor, deleting each floor, and the offer to undo that goes after 8 seconds or with the next step
- [ ] T052 [P] [US3] Add the four acceptance scenarios to `tests/e2e/floors.spec.ts`, and what is too tall for the ceiling to `tests/e2e/covering.spec.ts`: marks, the label during a gesture, both reasons at once, and the same accepted edits as without (FR-045)

### Implementation

- [ ] T053 [US3] Type a setting of the floor, as a mode with its own preview, and delete a floor in `src/editor/floors.ts`, `src/editor/store.ts` and `src/editor/carry-on.ts` (FR-008, FR-009, FR-011)
- [ ] T054 [US3] Build the settings in `src/ui/panel/FloorPanel.tsx`, add them to `src/ui/App.tsx`, and open them from `src/ui/top-bar/FloorList.tsx` (FR-010, FR-044)
- [ ] T055 [US3] Offer to undo in the message after deleting, in `src/editor/changes.ts`, `src/editor/store.ts`, `src/ui/canvas/News.tsx` and `src/ui/theme.css` (FR-012)
- [ ] T056 [P] [US3] Mark what is too tall in `src/ui/canvas/Coverings.tsx`, one mark for what is both (FR-045)
- [ ] T057 [P] [US3] Say why during a gesture in `src/editor/covering.ts`, after what covers an opening, and in the settings in `src/ui/panel/Reasons.tsx` (FR-045)

**Checkpoint**: Everything in the mockup of floors works.

---

## Phase 7: User Story 6 - Let an assistant work on any floor (Priority: P2)

**Goal**: An assistant reads the whole home and changes any floor, while the user stays where they are. Levels come with Part B.

**Independent Test**: With a test assistant, read a home with three floors, change a floor that isn't shown, delete a floor, get one refusal, and undo in Archi.

### Tests

- [ ] T058 [P] [US6] Extend `tests/bridge/messages.test.ts` for `contracts/tools.md`: results and warnings by floor, the shown floor, and a request to read one floor
- [ ] T059 [P] [US6] Extend `tests/mcp/tools.test.ts` and `tests/relay/tools.test.ts`: one accepted and one refused call for each new tool, a changed tool with and without `floor`, the declarations, and a refusal that names the floor
- [ ] T060 [P] [US6] Extend `tests/editor/assistant.test.ts` and `tests/editor/changes.test.ts`: the same id on two floors, changes to several floors at once, warnings of each floor, "Look only", undo of a change on another floor, news that names floors that aren't shown, and a home that is too large to be sent
- [ ] T061 [P] [US6] Extend `tests/editor/interrupted.test.ts` and `tests/editor/two-at-work.test.ts`: typing and aiming while an assistant changes another floor, changes this one, or deletes the one that is shown
- [ ] T062 [P] [US6] Add the four acceptance scenarios, without levels, to `tests/e2e/assistant-changes.spec.ts` and `tests/e2e/online-assistant.spec.ts`, and floors drawn in the online page to `tests/e2e/online.spec.ts` (FR-043)

### Implementation

- [ ] T063 [US6] Change results, warnings, the shown floor and the request to read in `src/bridge/messages.ts`, with the new fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json`
- [ ] T064 [US6] Answer by floor, keep what was created and removed by floor, and leave the user on their floor in `src/editor/assistant.ts` and `src/editor/store.ts` (FR-038, FR-039, FR-040)
- [ ] T065 [US6] Name the floors in messages and highlight only what is on the shown one in `src/editor/changes.ts` and `src/editor/assistant.ts` (FR-039)
- [ ] T066 [US6] Pass the floor on when reading in `src/mcp/tools.ts`, and write the instructions, results and causes of refusals in `src/mcp/wording.ts`, as in `contracts/tools.md`

**Checkpoint**: All stories of Part A work, downloaded and online.

---

## Phase 8: Polish and final checks

- [ ] T067 Compare the top bar, the list and the settings with `design/mockup/index.html` at 1,440 and 1,000 pixels in `tests/e2e/screen.spec.ts`, check that the bar fits at 760 pixels with the chat open, and correct what differs
- [ ] T068 [P] Run 10,000 random edits with `tests/core/random-edits.test.ts` and record the result in `specs/008-several-levels/validation.md` (SC-007, SC-008)
- [ ] T069 [P] Describe floors and format 5 in `README.md`, and that projects saved before can't be opened
- [ ] T070 Go through `specs/008-several-levels/quickstart.md`, except the parts for people, and record it in `specs/008-several-levels/validation.md`
- [ ] T071 (project owner) Ask an assistant 10 times for an upper floor with two bedrooms and a corridor (SC-010), and note the results in `specs/008-several-levels/validation.md`. If fewer than 9 succeed, correct the instructions in `src/mcp/wording.ts` and try again
- [ ] T072 (project owner) Try floors with five people who have never used Archi (SC-001, SC-012), and note the results in `specs/008-several-levels/validation.md`
- [ ] T073 (project owner) Compare the feel with the mockup, and a home with one floor with Archi before this feature (SC-011), and note it in `specs/008-several-levels/feel-review.md`

---

## Dependencies

```text
⏸ 007 merged ──▶ Phase 1 ──▶ Phase 2 ──▶ Phase 3 ──▶ Phase 4 (US1) ──▶ Phase 5 (US2) ──🛑▶ Phase 6 (US3) ──▶ Phase 7 (US6) ──▶ Phase 8
```

- After phase 4, stories 2, 3 and 6 don't need each other's results, with one exception: the warnings of story 6 are shown by the marks of story 3. They are in this order because they change `src/editor/store.ts` and `src/editor/floors.ts`.
- Phase 1: T001 → T002 → T003, then T004 → T005.
- Phase 2: T010 → T011 → T012, then T013 and T014, then T015 → T016 → T017 → T018 → T019 → T020. The code doesn't compile as a whole between T011 and T019, so the tests of other files only run again at the end.
- Phase 3: T025 and T026 need nothing of each other. T027 → T028 to T030 → T031 → T032 and T033. T028 needs T025.
- Phase 4: T037 → T038 and T039 → T040 → T041.
- Phase 5: T045 → T046 and T047 → T048 → T049 → T050, which blocks everything after it.
- Phase 6: T053 → T054 → T055. T056 and T057 need only phase 3.
- Phase 7: T063 → T064 → T065 → T066.
- T071 needs phase 7. T072 and T073 need phase 6.

## Working in Parallel

- **Phase 2**: T006 to T009 together. The implementation is one after the other.
- **Phase 3**: T021 to T024 together, then T025 beside T026, then T028 to T030.
- **Phase 4**: T034 to T036 together.
- **Phase 5**: T042 to T044 together, then T046 beside T047.
- **Phase 6**: T051 beside T052, then T056 and T057 beside T053 to T055.
- **Phase 7**: T058 to T062 together.
- **Phase 8**: T068 beside T069.

## Strategy

The first version to try is the end of phase 4. Lining up, in phase 5, is what makes a second floor useful, so the project owner tries it there. Phase 2 is the largest change in the code and shows nothing on screen: it is finished
and committed alone, so that a later fault can't hide in it. Every phase leaves the earlier ones working.
