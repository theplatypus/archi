---

description: "Tasks for drawing and reshaping a floor plan"
---

# Tasks: Draw and Reshape a Floor Plan

**Input**: Design documents from `/specs/001-draw-and-reshape/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a story, write the tests
first and see them fail.

**Organization**: One phase per user story. The order follows "Order of Work" in plan.md: skeleton, shared core,
stories 1 to 3, a try by the project owner, then the rest.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

The look and gestures come from the approved mockup in `design/`. Its code isn't reused.

---

## Phase 1: Setup

**Purpose**: One HTML file that opens with a double click, and the only open point of the plan settled.

- [X] T001 Create `package.json` (Node 24, npm, the versions in `research.md` sections 8 to 12, and the scripts in `quickstart.md`) and `.gitignore` (`node_modules`, `dist`, test results, `.DS_Store`)
- [X] T002 Create `tsconfig.json` in strict mode and `src/core/tsconfig.json` without browser types, both run by `npm run check`
- [X] T003 [P] Create `.oxlintrc.json` with type-aware rules, and refuse imports from `src/editor/` and `src/ui/` that go around `src/core/index.ts`
- [X] T004 Create `vite.config.ts`, `index.html` and `src/main.tsx` so that `npm run build` writes one file, `dist/archi.html`, with no request to any other file or address
- [X] T005 [P] Create `playwright.config.ts` for Chrome and Edge on the built file, plus one WebKit project for browsers without file access
- [X] T006 Put a temporary Save button in `src/main.tsx` that opens the browser's save window and writes a text file
- [X] T007 (project owner) Open `dist/archi.html` with a double click in Chrome and in Edge and use the temporary button. Record the result in `research.md` section 10. If the window doesn't open, add the `npm start` fallback to `package.json` and `quickstart.md`. Then remove `src/SaveTrial.tsx` and its use in `src/main.tsx`

**Checkpoint**: Archi builds to one file, and saving from it is known to work or the fallback is in place.

---

## Phase 2: Foundational

**Purpose**: The shared core (plan, registry, session) and the empty screen. Blocks every story.

### Core

- [X] T008 Define the plan, its ids and the three starting shapes in `src/core/plan/model.ts`, following `data-model.md` for `Corner.id`, `Corner.attachedTo`, `Wall.id`, `Wall.kind`, `Wall.thickness`, `Wall.reference`, `Wall.locked` and `Named room.name` (FR-001, FR-002)
- [X] T009 [P] Write point and direction helpers in `src/core/plan/vector.ts`
- [X] T010 [P] Write tests in `tests/core/plan.test.ts` for wall outlines, rooms, sizes, areas and every rule in `data-model.md`: the reference room (1,000 / 1,060 and 800 / 860 cm, 80.0 m²), an L-shape, a partition, slanted walls, open walls, and the overlap cases of `research.md` section 4
- [X] T011 Compute wall outlines and joints in `src/core/plan/outlines.ts`
- [X] T012 Compute rooms, sizes of each face, areas and label positions in `src/core/plan/rooms.ts` (FR-026)
- [X] T013 Check whether a plan is possible, and give the reason and the wall, in `src/core/plan/rules.ts` (FR-012, FR-018)
- [X] T014 [P] Write tests in `tests/core/session.test.ts` for everything in `contracts/session.md`: all or nothing, dry run, one undo per transaction, revision, session id, origin, outdated and refused answers, unchanged plan
- [X] T015 Define commands, refusals, the list and the generated JSON Schemas in `src/core/commands/registry.ts`, following `contracts/commands.md`
- [X] T016 Apply what follows every command (attached corners, connecting walls of zero length, the rules) in `src/core/commands/settle.ts`
- [X] T017 [P] Add `describe-plan` in `src/core/commands/describe-plan.ts` (FR-019, FR-026)
- [X] T018 [P] Add `start-plan` in `src/core/commands/start-plan.ts` (FR-001, FR-002)
- [X] T019 Add `move-wall` for walls that meet at an angle in `src/core/commands/move-wall.ts` (FR-007, FR-009)
- [X] T020 Keep the steps to undo and redo in `src/core/session/history.ts` (FR-028)
- [X] T021 Run transactions and dry runs, with revision and origin, in `src/core/session/session.ts`
- [X] T022 Export the session, the registry, the computed items and the types from `src/core/index.ts`
- [X] T023 Write random edits in `tests/core/random-edits.test.ts` that go through the session and check that the plan stays possible, that no lock appears by itself and that undo restores the exact plan. Each later command is added to it (SC-003, SC-006)

### Screen

- [X] T024 Hold the selection, view, panel and mode in `src/editor/store.ts`, and connect them to the session
- [X] T025 Lay out the fixed zones in `src/ui/App.tsx` and `src/ui/theme.css` with the mockup's colours and sizes. Show only the controls that already work (FR-037)
- [X] T026 Draw the grid, floors, walls, room names and areas, and the scale in `src/ui/canvas/Canvas.tsx`
- [X] T027 Add zoom at the pointer, moving the view, the slider and Fit in `src/ui/view-bar/ViewBar.tsx` and `src/ui/canvas/useView.ts` (FR-030)

**Checkpoint**: Archi opens on the 80.0 m² room, and the core passes its tests with no screen.

---

## Phase 3: User Story 1 - Shape a home by dragging walls (Priority: P1) 🎯 MVP

**Goal**: Turn the starting rectangle into any outline by dragging walls and corners.

**Independent Test**: Make an irregular outline with drags only, then undo back to the rectangle.

### Tests

- [X] T028 [P] [US1] Write tests in `tests/core/move.test.ts` for `move-wall` and `move-corner`: directions kept, inside sizes of untouched outline walls kept, attached corners, refused positions
- [X] T029 [P] [US1] Write tests in `tests/editor/dragging.test.ts` for the last accepted position, recovery, Escape, interruption, snapping and Alt
- [X] T030 [P] [US1] Write `tests/e2e/drag.spec.ts` with real pointer gestures for the six acceptance scenarios, and check that no dialog opens (SC-004)

### Implementation

- [X] T031 [US1] Add `move-corner` in `src/core/commands/move-corner.ts` (FR-008, FR-009)
- [X] T032 [P] [US1] Find alignments with other corners, and their guides, in `src/editor/snapping.ts` (FR-014, FR-016)
- [X] T033 [US1] Implement the Idle and Dragging modes in `src/editor/modes.ts`: a dry run per movement, search by halves when refused, one transaction on release (FR-013, FR-028)
- [X] T034 [US1] Add selection, wall dragging and corner handles in `src/ui/canvas/Walls.tsx` and `src/ui/canvas/Handles.tsx`
- [X] T035 [P] [US1] Show the inside and outside sizes in `src/ui/canvas/Sizes.tsx`, up to date during a drag (FR-019, FR-023)
- [X] T036 [P] [US1] Show the angle, the guides and the reason by the pointer in `src/ui/canvas/GestureHints.tsx` (FR-008, FR-013, FR-014)
- [X] T037 [US1] Add Undo, Redo, Snap and the total area in `src/ui/top-bar/TopBar.tsx`, and the undo, redo and Escape keys in `src/editor/shortcuts.ts` (FR-015, FR-026, FR-028, FR-029, FR-031)
- [X] T038 [US1] Measure dragging on a plan of 50 walls in `tests/e2e/speed.spec.ts`: each movement shown within 50 ms (SC-005)

**Checkpoint**: Story 1 works alone. This is the smallest version worth trying.

---

## Phase 4: User Story 2 - Get the sizes exactly right (Priority: P1)

**Goal**: Click any size and type the real value.

**Independent Test**: Type the four sizes of a real room, then compare the plan with the measurements.

### Tests

- [X] T039 [P] [US2] Write tests in `tests/core/set-size.test.ts` for inside and outside sizes, each side, angles kept or not, partitions, slanted walls and impossible lengths
- [X] T040 [P] [US2] Write `tests/e2e/sizes.spec.ts` for the six acceptance scenarios, including "1 250,5" and Escape

### Implementation

- [X] T041 [US2] Add `set-size` in `src/core/commands/set-size.ts` (FR-021)
- [X] T042 [US2] Add the Typing a size mode to `src/editor/modes.ts`, with a dry run at each change (FR-022)
- [X] T043 [US2] Build the size field in `src/ui/selection/SizeField.tsx`: length to the millimetre, side that moves, Keep the angles, reason (FR-021, FR-022, FR-023)
- [X] T044 [US2] Make sizes clickable and highlight those of the selected wall in `src/ui/canvas/Sizes.tsx` (FR-019)
- [X] T045 [US2] Add the Sizes button in `src/ui/top-bar/TopBar.tsx` (FR-020)

**Checkpoint**: Stories 1 and 2 work, together and alone.

---

## Phase 5: User Story 3 - Split a wall to make a recess (Priority: P1)

**Goal**: Cut a wall in two and drag one half to make a recess or an L-shape.

**Independent Test**: Make an L-shape from the rectangle with one split and one drag.

### Tests

- [X] T046 [P] [US3] Write tests in `tests/core/split.test.ts`: attached partitions stay on the right half, both halves unlocked, connecting walls appear and disappear, recesses from 8 to 300 cm accepted
- [X] T047 [P] [US3] Write `tests/e2e/split.spec.ts` for the four acceptance scenarios

### Implementation

- [X] T048 [P] [US3] Add `split-wall` in `src/core/commands/split-wall.ts` (FR-010)
- [X] T049 [US3] Add connecting walls between walls in line to `src/core/commands/move-wall.ts` (FR-011)
- [X] T050 [US3] Add the Splitting mode to `src/editor/modes.ts`
- [X] T051 [US3] Build the wall toolbar with Split in `src/ui/selection/WallToolbar.tsx`, and show the cut point and both lengths in `src/ui/canvas/SplitPreview.tsx` (FR-010)
- [X] T052 [US3] (project owner) Try dragging, sizes and splitting in `dist/archi.html` beside `design/mockup/index.html`, points 1 to 8 of "Behaviour to keep" in `design/README.md` except the padlock. Write what feels different in `specs/001-draw-and-reshape/feel-review.md` and fix it before Phase 6

**Checkpoint**: 🛑 The feel is approved. Nothing is built on top before that.

---

## Phase 6: User Story 4 - Keep my work (Priority: P1)

**Goal**: Save the project as a file and open it again, offline.

**Independent Test**: Draw, save, close, disconnect, open and compare.

### Tests

- [X] T053 [P] [US4] Write tests in `tests/core/format.test.ts`: identical plan after saving and opening, saved files valid against `contracts/project-file.schema.json`, `contracts/example.archi` opens, and one test per refusal in `contracts/project-file.md`
- [X] T054 [P] [US4] Write `tests/e2e/files.spec.ts` with a real file handle in the browser's private storage: save, save again, save as, open, failed write, unsaved warning, all without a network. Cover the download in WebKit (SC-007)

### Implementation

- [X] T055 [P] [US4] Read and write the project file in `src/core/format.ts`, checking `data-model.md` limits for `Corner.id`, `Corner.attachedTo`, `Wall.id`, `Wall.kind`, `Wall.thickness`, `Wall.reference`, `Wall.locked` and `Named room.name` (FR-033, FR-034)
- [X] T056 [P] [US4] Save and open with file access, or with a download and the file chooser where it is missing, in `src/editor/files.ts` (FR-032, FR-036)
- [X] T057 [US4] Track the file and the unsaved mark in `src/editor/store.ts`, and start a new session when a project is opened or created (FR-035)
- [X] T058 [US4] Build the project menu, the name and the unsaved mark in `src/ui/top-bar/ProjectMenu.tsx`, and the messages and the unsaved warning in `src/ui/top-bar/ProjectDialogs.tsx` (FR-032, FR-034, FR-035)
- [X] T059 [US4] Add the save, save as and open keys to `src/editor/shortcuts.ts`, and the browser's warning when closing with unsaved changes to `src/main.tsx` (FR-031, FR-035)

**Checkpoint**: Real work can be kept.

---

## Phase 7: User Story 5 - Divide the home into rooms (Priority: P2)

**Goal**: Draw partitions, see each room's area and name the rooms.

**Independent Test**: Divide the rectangle into three named rooms and check their areas.

### Tests

- [X] T060 [P] [US5] Write tests in `tests/core/rooms.test.ts`: `add-wall` along a host that stays whole, partitions that follow their host, and names that stay with their room after a large move, a split, a merge, an opening and a closing (`research.md` section 5)
- [X] T061 [P] [US5] Write `tests/e2e/rooms.spec.ts` for the five acceptance scenarios

### Implementation

- [X] T062 [US5] Add `add-wall` with its three kinds of ends, and ids chosen by the caller, in `src/core/commands/add-wall.ts` (FR-003, FR-005, FR-006)
- [X] T063 [US5] Match rooms before and after each edit in `src/core/plan/names.ts`, and use it for every command in `src/core/commands/registry.ts` (FR-027)
- [X] T064 [P] [US5] Add `name-room` in `src/core/commands/name-room.ts`, following `data-model.md` for `Named room.name` (FR-027)
- [X] T065 [US5] Add the Drawing mode in `src/editor/drawing.ts` for a single wall between two points, and Naming a room to `src/editor/modes.ts` (FR-003, FR-005)
- [X] T066 [US5] Add Build to `src/ui/rail/Rail.tsx` and the Partition tool to `src/ui/panel/BuildPanel.tsx`
- [X] T067 [US5] Show the wall being drawn in `src/ui/canvas/DrawingPreview.tsx` and edit room names in `src/ui/canvas/RoomLabel.tsx` (FR-004, FR-027)

**Checkpoint**: A real home with named rooms can be drawn and kept.

---

## Phase 8: User Story 6 - Draw from a blank plan (Priority: P2)

**Goal**: Draw wall after wall from a sketch, clicking or typing lengths.

**Independent Test**: From a blank plan, draw a closed room of 400 × 300 cm along the middle of its walls.

**Needs**: Story 5 for `add-wall` and the Drawing mode.

### Tests

- [X] T068 [P] [US6] Write tests in `tests/core/attach-end.test.ts` for joining a free end to a corner and along a wall, and for refused joins
- [X] T069 [P] [US6] Write `tests/e2e/draw.spec.ts` for the six acceptance scenarios

### Implementation

- [X] T070 [P] [US6] Add `attach-end` in `src/core/commands/attach-end.ts` (FR-008)
- [X] T071 [US6] Add right and 45° angles, corners and walls to `src/editor/snapping.ts` (FR-014)
- [X] T072 [US6] Extend the Drawing mode in `src/editor/drawing.ts` with chains, typed lengths, closing a room, undo and Escape (FR-003, FR-005, FR-029)
- [X] T073 [US6] Attach free ends when dragging in `src/editor/modes.ts` (FR-008)
- [X] T074 [US6] Show the length, the angle and the refusal while drawing in `src/ui/canvas/DrawingPreview.tsx` (FR-004)
- [X] T075 [US6] Add the Wall tool and Rectangle, L-shape and Blank to `src/ui/panel/BuildPanel.tsx`, and hide the panel while drawing in small windows (FR-002, FR-003)

**Checkpoint**: Any outline can be drawn from nothing.

---

## Phase 9: User Story 7 - Adjust a single wall (Priority: P3)

**Goal**: Change a wall's thickness, lock it or delete it.

**Independent Test**: Change one thickness, lock another wall, try to move it, unlock it, delete a partition.

### Tests

- [X] T076 [P] [US7] Write tests in `tests/core/wall-settings.test.ts`: the face that stays in place, every command against a locked wall, walls that slide along a locked wall, deleting a host and an outer wall
- [X] T077 [P] [US7] Write `tests/e2e/wall-settings.spec.ts` for the four acceptance scenarios

### Implementation

- [X] T078 [P] [US7] Add `set-thickness` in `src/core/commands/set-thickness.ts`, following `data-model.md` for `Wall.thickness` and `Wall.reference` (FR-024)
- [X] T079 [P] [US7] Add `set-locked` in `src/core/commands/set-locked.ts`, following `data-model.md` for `Wall.locked` (FR-017)
- [X] T080 [P] [US7] Add `delete-walls` in `src/core/commands/delete-walls.ts` (FR-025)
- [X] T081 [US7] Add Settings, Lock and Delete to `src/ui/selection/WallToolbar.tsx`, and the Delete key to `src/editor/shortcuts.ts` (FR-017, FR-025, FR-031)
- [X] T082 [US7] Build the thickness field in `src/ui/panel/WallPanel.tsx` (FR-024)
- [X] T083 [US7] Show padlocks, and highlight the one that prevents an edit, in `src/ui/canvas/Locks.tsx` (FR-018)

**Checkpoint**: All stories work.

---

## Phase 10: Polish and final checks

- [X] T084 [P] Write `tests/core/agent.test.ts`: every point of "Check the shared layer" in `quickstart.md`, using only what the registry describes
- [X] T085 [P] Run 10,000 random edits with all commands in `tests/core/random-edits.test.ts` (SC-003, SC-006)
- [X] T086 [P] Check in `tests/e2e/screen.spec.ts` that no zone moves when the selection changes, that a window of 760 pixels is usable, and that every control works with the keyboard and has a name for screen readers (FR-029, FR-037)
- [X] T087 [P] Write `README.md`: what Archi is, how to build it, open it and test it
- [X] T088 Follow all of `quickstart.md` by hand on `dist/archi.html`, offline, and record the results in `specs/001-draw-and-reshape/validation.md`
- [X] T089 (project owner) Compare with the mockup, all 11 points of `design/README.md`, and note the answer in `specs/001-draw-and-reshape/validation.md` (SC-008)
- [ ] T090 (project owner) Time two people new to Archi on SC-001 and SC-002 and note the results in `specs/001-draw-and-reshape/validation.md`

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2 → US3 → 🛑 feel approved
                                              ├→ US4 ───────┐
                                              ├→ US5 → US6 ─┼→ Polish
                                              └→ US7 ───────┘
```

- **US1** needs only the foundation. **US2** and **US3** need its selection and modes, not each other.
- After the owner's try, **US4**, **US5** and **US7** don't need each other. **US6** needs US5.
- Within a story: tests, then the core command, then the editor mode, then the screen.
- `src/editor/modes.ts`, `src/editor/store.ts`, `src/editor/shortcuts.ts` and `src/ui/top-bar/TopBar.tsx` are
  shared by several stories. Tasks that touch the same file never run at the same time.

## Parallel Examples

| When | Together |
| --- | --- |
| Foundation | `describe-plan` and `start-plan`, once the registry exists |
| US1 | The three test files, then snapping, sizes and gesture hints |
| US4 | The project file and the file access |
| US7 | The three commands |
| After the owner's try | US4 and US7 in separate branches, with US5 then US6 in a third |

## Implementation Strategy

1. **Smallest version**: Setup, Foundational and US1. It answers the main question: does dragging feel right?
2. **Feel approved**: add US2 and US3, then stop for the project owner's try.
3. **Usable at home**: add US4 and US5.
4. **Complete**: add US6, US7 and the final checks.

Stop at any checkpoint to try the story alone. Every task ends with `npm run check` and `npm test` passing, apart
from the tests written for a task still to come.
