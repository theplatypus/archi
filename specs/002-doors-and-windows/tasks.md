---

description: "Tasks for doors and windows"
---

# Tasks: Doors and Windows

**Input**: Design documents from `/specs/002-doors-and-windows/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests
first and see them fail.

**Organization**: One phase per user story, in the order of "Order of Work" in plan.md: shared core, stories 1 to 3, a
try by the project owner, then the rest.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"Opening" means a door, a window or a plain opening. The look and gestures come from the approved mockup in
`design/`, rules 12 to 18. Its code isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work
is committed with the light tag `002-phase-N`. The first feature already uses the tags `phase-N`.

---

## Phase 1: Setup

**Purpose**: A known starting point, to see later that walls feel and perform as before.

- [X] T001 Run all tests on the unchanged code and record the number of tests and the drag times of `tests/e2e/speed.spec.ts` in `specs/002-doors-and-windows/validation.md`

---

## Phase 2: Foundational

**Purpose**: Openings in the shared core and in the file, with no screen. Blocks every story.

### Tests

- [X] T002 [P] Write tests in `tests/core/openings.test.ts` for the computed items and the rules of `data-model.md`: free parts beside corners, partitions on one side and on both, thick and slanted walls, free ends, neighbours, nearest place, and one test per rule
- [X] T003 [P] Write tests in `tests/core/following.test.ts` for "Following walls" in `data-model.md`: place kept in the home, a wall that turns, pushed by a corner, by a partition, by a thickness and by another opening, a partition that goes past, nothing moved without need, no rounding left after going back and forth, and a connecting wall that holds an opening
- [X] T004 [P] Write tests in `tests/core/opening-commands.test.ts` for everything in `contracts/commands.md`: usual sizes, hinges by the nearest neighbour, inputs that don't fit the kind, exactly there or refused, `keeps`, usual widths when a door changes type, locked walls, splitting beside and inside an opening, deleting a wall with openings, and what `describe-plan` lists
- [X] T005 [P] Extend `tests/core/format.test.ts` for `contracts/project-file.md`: the example and the schema of this feature, identical plan after saving and opening, an opening outside its wall, over another one, on a missing wall or with fields of another kind refused as damaged, and the example of the first feature refused as format 1

### Implementation

- [X] T006 Add openings to the plan in `src/core/plan/model.ts`, following `data-model.md` for `Opening.id`, `Opening.wall`, `Opening.at`, `Opening.kind`, `Opening.width`, `Opening.height`, `Opening.aboveFloor`, `Opening.type`, `Opening.hinges` and `Opening.opensTo`, with the usual sizes, the limits, free ids and the comparison of two plans (FR-002, FR-009). Add a helper that puts an opening in a plan to `tests/core/build.ts`
- [X] T007 Compute the free parts of a wall from its faces, the neighbours of an opening and the nearest place for a width in `src/core/plan/openings.ts` (FR-008, FR-010, `research.md` sections 2 and 7)
- [X] T008 Check openings after walls in `src/core/plan/rules.ts`, with a reason for each kind, and name the opening in refusals in `src/core/commands/command.ts` (FR-008, FR-025)
- [X] T009 Carry openings along and push them aside in `src/core/plan/openings.ts`, and do it after every command that changes walls or corners in `src/core/commands/registry.ts`. Keep connecting walls that hold an opening in `src/core/commands/settle.ts` (FR-022, FR-023, FR-024, `research.md` sections 3 and 4)
- [X] T010 [P] Add `place-opening` in `src/core/commands/place-opening.ts`, checking its inputs against `data-model.md` for `Opening.at`, `Opening.kind`, `Opening.width`, `Opening.height`, `Opening.aboveFloor`, `Opening.type`, `Opening.hinges` and `Opening.opensTo` (FR-001, FR-002, FR-004)
- [X] T011 [P] Add `move-opening` in `src/core/commands/move-opening.ts`, following `data-model.md` for `Opening.wall`, `Opening.at` and `Opening.opensTo` (FR-011, FR-012)
- [X] T012 [P] Add `set-opening` in `src/core/commands/set-opening.ts`, following `data-model.md` for `Opening.width`, `Opening.height`, `Opening.aboveFloor`, `Opening.type`, `Opening.hinges` and `Opening.opensTo` (FR-014, FR-018, FR-019, FR-020)
- [X] T013 [P] Add `delete-openings` in `src/core/commands/delete-openings.ts` (FR-007)
- [X] T014 [P] Share openings between the halves and refuse a cut inside one in `src/core/commands/split-wall.ts`, and delete the openings of deleted walls in `src/core/commands/delete-walls.ts` (FR-026, FR-027)
- [X] T015 [P] List openings, their distances to their neighbours and the free stretches of each wall in `src/core/commands/describe-plan.ts` (FR-030)
- [X] T016 Put the four commands in the list and openings in `created` and `removed` in `src/core/commands/registry.ts`, and export what the editor needs from `src/core/index.ts` (FR-028, FR-030)
- [X] T017 Read and write format 2 in `src/core/format.ts`, checking `data-model.md` limits for every field of `Opening`, and point `tests/e2e/files.spec.ts` to the example of this feature (FR-031, FR-032, FR-033)
- [X] T018 Add the four commands to `tests/core/random-actions.ts`, start some plans with openings, and check after each edit that openings follow FR-008 and FR-009 and that none disappears unless it, its wall or its plan was removed. Count accepted placements, moves and pushes, so that the test can't pass on refusals alone (SC-003, SC-004)

**Checkpoint**: An agent can put doors and windows in a home through the registry. On screen, Archi looks and behaves as
before.

---

## Phase 3: User Story 1 - Place doors and windows (Priority: P1) 🎯 MVP

**Goal**: Pick a door, a window or a plain opening, point at a wall and click.

**Independent Test**: Place one of each in the starting room, delete one, and undo back to the start.

### Tests

- [X] T019 [P] [US1] Write tests in `tests/editor/placing.test.ts`: whole centimetres, attraction to the middle, Snap off and Alt, side and hinges, no wall, no space, a locked wall, Escape, and selection after the click
- [X] T020 [P] [US1] Write `tests/e2e/openings.spec.ts` with real pointer gestures for the seven acceptance scenarios, and check that no dialog opens (SC-003)

### Implementation

- [X] T021 [US1] Find where an opening lands, and its guide, in `src/editor/snapping.ts` (FR-013)
- [X] T022 [US1] Implement the Placing mode in `src/editor/openings.ts`, with the distances in pixels of `contracts/editor.md` (FR-003, FR-004, FR-006)
- [X] T023 [US1] Hold one selected opening beside the selected walls in `src/editor/store.ts`, take and leave the tool, place, select and delete (FR-005, FR-007, FR-029, FR-035), and delete it with the keyboard in `src/editor/shortcuts.ts`
- [X] T024 [P] [US1] Draw a single door with its swing, a window and a plain opening over the walls in `src/ui/canvas/Openings.tsx` (FR-021)
- [X] T025 [P] [US1] Show the width and the distances of the selected or placed opening in `src/ui/canvas/OpeningMarks.tsx`, also when Sizes is off, and leave out the size they replace in `src/ui/canvas/Sizes.tsx` (FR-003)
- [X] T026 [US1] Add the openings and their sizes to `src/ui/canvas/Canvas.tsx`, follow the pointer with the tool and select an opening with a click in `src/ui/canvas/useGestures.ts`, and show the labels of `contracts/editor.md` and the guide in `src/ui/canvas/GestureHints.tsx` (FR-006, FR-013)
- [X] T027 [P] [US1] Add Door, Window and Opening with their icons to `src/ui/panel/BuildPanel.tsx` and `src/ui/Icon.tsx`, and hide the panel while placing in small windows (FR-034)
- [X] T028 [US1] Build the opening toolbar with Delete in `src/ui/selection/OpeningToolbar.tsx`, placed as in `contracts/editor.md`, and add it to `src/ui/App.tsx` (FR-007, FR-034)

**Checkpoint**: Doors and windows can be placed and deleted. This is the smallest version worth trying.

---

## Phase 4: User Story 2 - Move and resize by dragging (Priority: P1)

**Goal**: Slide an opening, move it to another wall, and change its width with a handle.

**Independent Test**: Slide a door, widen it, move it to another wall, and undo three times.

### Tests

- [X] T029 [P] [US2] Write tests in `tests/editor/sliding.test.ts`: past a neighbour, stops at a corner, the middle, another wall with and without space, the opening side after changing wall, both handles, the least and greatest width, Escape and interruption, and nothing changed by a click
- [X] T030 [P] [US2] Add the six acceptance scenarios to `tests/e2e/openings.spec.ts`

### Implementation

- [X] T031 [US2] Implement the Sliding mode in `src/editor/openings.ts` and `src/editor/store.ts`: a dry run per movement, one transaction on release (FR-011, FR-012, FR-013, FR-029)
- [X] T032 [US2] Implement the Widening mode in `src/editor/openings.ts` and `src/editor/store.ts` (FR-014)
- [X] T033 [US2] Show a handle on each edge in `src/ui/canvas/OpeningMarks.tsx`, and drag openings and handles in `src/ui/canvas/useGestures.ts` (FR-011, FR-014)

**Checkpoint**: Stories 1 and 2 work, together and alone.

---

## Phase 5: User Story 3 - Keep reshaping the home (Priority: P1)

**Goal**: Drag walls, corners and partitions as freely as before, with openings in place.

**Independent Test**: Drag the right wall into a window and back in one gesture, and compare with the start.

### Tests

- [X] T034 [P] [US3] Extend `tests/editor/dragging.test.ts`: a window pushed and brought back in one gesture, the reason that names it when the pointer is far beyond, a partition that goes past it, and a new partition that ends on it
- [X] T035 [P] [US3] Write `tests/e2e/reshape.spec.ts` for the seven acceptance scenarios, each undone in one step

### Implementation

- [X] T036 [US3] Give the reason of the refused try nearest to where a drag stops in `src/editor/modes.ts`, and go through each existing test that checks a reason in `tests/editor/` and `tests/e2e/` (FR-025, `research.md` section 5)
- [X] T037 [US3] Keep openings, their sizes and the reason up to date on screen while walls are dragged, drawn, typed or thickened in `src/ui/canvas/Canvas.tsx`, `src/ui/canvas/GestureHints.tsx` and `src/editor/store.ts` (FR-024, FR-025)
- [X] T038 [US3] (project owner) Try placing, sliding and reshaping in `dist/archi.html` beside `design/mockup/index.html`, rules 12 to 14 and 16 of `design/README.md` except typing. Then drag walls without openings. Write what feels different in `specs/002-doors-and-windows/feel-review.md` and fix it before Phase 6

**Checkpoint**: 🛑 The feel is approved. Nothing is built on top before that.

---

## Phase 6: User Story 4 - Keep openings in the project file (Priority: P1)

**Goal**: Find every door and window again another day.

**Independent Test**: Save one opening of each kind, reopen offline and compare.

**Needs**: Format 2 from Phase 2.

### Tests

- [ ] T039 [US4] Add the three acceptance scenarios to `tests/e2e/files.spec.ts`, without a network: each kind of opening and type of door saved and reopened, an impossible opening refused, and the example of the first feature refused with its message while the current plan and the file stay as they are (SC-006)

### Implementation

- [ ] T040 [US4] Check the unsaved mark, Open, New and the download in WebKit with openings in `src/editor/store.ts` and `src/editor/files.ts`, drop the selected opening when another project opens, and fix what the tests find (FR-031, FR-032, FR-033)

**Checkpoint**: Plans with openings can be kept.

---

## Phase 7: User Story 5 - Get openings exactly right (Priority: P2)

**Goal**: Type the width of an opening or its distance to a neighbour.

**Done before Phase 6**, because the project owner missed it when trying Phase 5 (T038).

**Independent Test**: Type the width of a window and its distance to a corner, and check both on the plan.

### Tests

- [X] T041 [P] [US5] Write tests in `tests/editor/opening-sizes.test.ts`: each side, both distances, "1 250,5", nothing typed, out of range, no space and how much there is, Enter and Escape
- [X] T042 [P] [US5] Add the four acceptance scenarios to `tests/e2e/openings.spec.ts`

### Implementation

- [X] T043 [US5] Implement the Typing an opening size mode in `src/editor/openings.ts` and `src/editor/store.ts`, with a dry run at each change (FR-015, FR-016, FR-017)
- [X] T044 [US5] Share the frame of the field of `src/ui/selection/SizeField.tsx` with a new `src/ui/selection/OpeningSizeField.tsx`: sides for a width, none for a distance, no "Keep the angles" (FR-015, FR-016, FR-017)
- [X] T045 [US5] Make the sizes of the selected opening clickable in `src/ui/canvas/OpeningMarks.tsx` and `src/ui/canvas/useGestures.ts` (FR-015, FR-016)

**Checkpoint**: Openings match the measured home.

---

## Phase 8: User Story 6 - Choose the right door or window (Priority: P2)

**Goal**: Change door types, hinges and sides, and every size in the settings.

**Independent Test**: Turn one door into each type, flip its hinges and side, and change all sizes of a window.

### Tests

- [ ] T046 [P] [US6] Write tests in `tests/editor/opening-settings.test.ts`: types and usual widths, a changed width kept, both flips, hinges found again after Double, each setting typed, refused and undone
- [ ] T047 [P] [US6] Add the six acceptance scenarios to `tests/e2e/openings.spec.ts`

### Implementation

- [ ] T048 [US6] Implement types, flips and the Typing an opening setting mode in `src/editor/openings.ts` and `src/editor/store.ts`, and let the settings panel show what is selected, wall or opening (FR-018, FR-019, FR-020)
- [ ] T049 [P] [US6] Build the settings in `src/ui/panel/OpeningPanel.tsx`: type of a door, width, height, height above the floor of a window, and the reason, and add it to `src/ui/App.tsx` (FR-018, FR-020, FR-034)
- [ ] T050 [P] [US6] Add Settings and the two buttons of a door to `src/ui/selection/OpeningToolbar.tsx`, named as in `contracts/editor.md` for each type and with arrows that follow the direction of the wall (FR-018, FR-034)
- [ ] T051 [P] [US6] Draw double and sliding doors in `src/ui/canvas/Openings.tsx` (FR-021)

**Checkpoint**: The plan shows the real doors and windows of a home.

---

## Phase 9: User Story 7 - Split, lock and delete walls with openings (Priority: P2)

**Goal**: The wall tools stay predictable on walls with openings.

**Independent Test**: Split a wall between two windows, lock one half, slide its window, and delete the other half.

### Tests

- [ ] T052 [P] [US7] Extend `tests/editor/splitting.test.ts` and `tests/editor/wall-settings.test.ts`: no cut on an opening or attracted into one, openings changed in a locked wall, and a wall deleted with its openings and undone
- [ ] T053 [P] [US7] Add the four acceptance scenarios to `tests/e2e/wall-settings.spec.ts`

### Implementation

- [ ] T054 [US7] Offer no cut on an opening in `src/editor/modes.ts` and `src/ui/canvas/useGestures.ts`, and say why in `src/ui/canvas/GestureHints.tsx` (FR-026)
- [ ] T055 [P] [US7] Show the padlock at the free place nearest to the middle of the wall in `src/ui/canvas/Locks.tsx`, and check that every control of an opening works in a locked wall (FR-001, FR-028)

**Checkpoint**: All stories work.

---

## Phase 10: Polish and final checks

- [ ] T056 [P] Extend `tests/core/agent.test.ts` with every point of "Check the shared layer" in `quickstart.md`, using only what the registry describes (FR-030)
- [ ] T057 [P] Put 30 openings in the plan of `tests/e2e/speed-page.tsx`, and measure walls and an opening being dragged in `tests/e2e/speed.spec.ts`. Compare with T001 (SC-005)
- [ ] T058 [P] Run 10,000 random edits that mix walls and openings in `tests/core/long-session.test.ts`, and several longer runs with other seeds. Record the results in `specs/002-doors-and-windows/validation.md` (SC-004)
- [ ] T059 [P] Check in `tests/e2e/screen.spec.ts` that no zone moves when an opening is selected, placed or edited, that nothing covers its controls in a window of 760 pixels, and that every control works with the keyboard and has a name for screen readers (FR-034)
- [ ] T060 [P] Update `README.md`: doors and windows, the new contracts, and projects of the earlier format
- [ ] T061 Follow all of `quickstart.md` on `dist/archi.html`, offline, and record the results in `specs/002-doors-and-windows/validation.md` (SC-002, SC-003, SC-006)
- [ ] T062 (project owner) Compare with the mockup, rules 12 to 18 of `design/README.md`, drag walls without openings, and note the answer in `specs/002-doors-and-windows/validation.md` (SC-007)
- [ ] T063 (project owner) Time someone new to Archi on SC-001 and note the result in `specs/002-doors-and-windows/validation.md`

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2 → US3 → 🛑 feel approved
                                              ├→ US4 ─┐
                                              ├→ US5 ─┤
                                              ├→ US6 ─┼→ Polish
                                              └→ US7 ─┘
```

- **Foundational** holds all the rules, so the stories only add gestures and screen.
- **US1** needs only the foundation. **US2** needs its selection and marks. **US3** needs US1 to have something to push.
- After the owner's try, **US4** to **US7** don't need each other. They run in this order because several share files.
- In Phase 2: T006, then T007, T008, T009, then T010 to T015, then T016 to T018. T008 and T009 both need T007.
- `src/editor/openings.ts`, `src/editor/store.ts`, `src/ui/canvas/useGestures.ts`, `src/ui/canvas/OpeningMarks.tsx` and
  `tests/e2e/openings.spec.ts` are shared by several stories. Tasks that touch the same file never run at the same time.

## Parallel Examples

| When | Together |
| --- | --- |
| Foundation | The four test files, then the four new commands with `split-wall`, `delete-walls` and `describe-plan` |
| US1 | Both test files, then the signs, the sizes and the Build panel |
| US2, US3, US5, US7 | Their two test files |
| US6 | Both test files, then the panel, the toolbar and the signs |
| Final checks | Agent, speed, long runs, screen and README. Run the speed test alone, so that the others don't slow it down |

## Implementation Strategy

1. **Smallest version**: Setup, Foundational and US1. Doors and windows can be placed, and are already saved.
2. **Feel approved**: add US2 and US3, then stop for the project owner's try.
3. **Useful at home**: add US4 and US5.
4. **Complete**: add US6, US7 and the final checks.

Stop at any checkpoint to try the story alone. Every task ends with `npm run check` and `npm test` passing, apart
from the tests written for a task still to come.
