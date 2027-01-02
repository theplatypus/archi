---

description: "Tasks for the 3D view"
---

# Tasks: 3D View

**Input**: Design documents from `/specs/009-3d-view/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Starts from**: several levels (`specs/008-several-levels/`) finished and online since 2027-01-02, commit `62a9f91` of main, merged into this branch as `f981b34` before any 3D code was written. An unfinished state of it, `4b103ed`, was merged first.

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: As in "Order of Work" in plan.md: the base without a screen, one phase per user story, then the final checks.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

*Plan*, *viewpoint* and *current floor* are those of the specification, and *part* that of `data-model.md`. The look and gestures come from the approved mockup in `design/`, under "The 3D view". Its code isn't reused.
`Scene`, `Outside`, `Inside`, `State`, `Pull` and `Settings` below name the tables of `data-model.md`: "Scene", "Outside", "Inside", "Added to the state of the editor", "Gesture: pulling a piece" and "User settings".

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is committed with the light tag `009-phase-N`. Nothing is merged into main before the last phase is done, because main
goes online by itself.

---

## Phase 1: Setup

**Purpose**: Start from finished floors and levels, with one approved mockup that shows everything, and know early that 3D can be tested on GitHub.

- [x] T001 (project owner) Decide when to merge several levels of `specs/008-several-levels/`. Decided on 2027-01-02: in its current state
- [x] T002 Merge several levels into the branch of this feature, with the documents of `specs/009-3d-view/` and the changes to `design/`
- [x] T003 Join both versions of `design/mockup/index.html` and `design/README.md`. Keep every rule, give those for 3D the numbers 87 to 99, after those for levels, and correct every reference to them, those in `specs/009-3d-view/contracts/editor.md` included
- [x] T004 Show levels within a floor in the 3D view of `design/mockup/index.html`, as in "Rules" under `Scene` in `data-model.md` and "Walls and openings" in `contracts/shapes.md`: a platform, a sunken part, furniture on both, walls that go down, a level with a ceiling of its own, and walking over a step. Add the rule to `design/README.md` (FR-032, FR-036)
- [x] T005 (project owner) Approve levels in the 3D view of `design/mockup/index.html`. The date goes into `design/README.md`

**🛑 Gate**: No 3D code is written before T005, as the constitution requires (IX).

- [x] T006 Compare the files under "Source Code" in `specs/009-3d-view/plan.md`, the format, the version, and the names `liesAt`, `tooTallIn`, `coveringsIn`, `levelsIn`, `partsOfStep`, `underPiece`, `ceilingAbove`, `shownPlan` and `shownCeiling` with the merged code, and correct the documents and these tasks where they differ
- [ ] T007 Run all tests on the unchanged code, on a computer that isn't busy, and record their number, the times of `tests/e2e/speed.spec.ts` and the sizes of both pages in `specs/009-3d-view/validation.md`. Keep the descriptions of all tools, to compare them in T034
- [x] T008 Write a test in `tests/e2e/solid.spec.ts` that draws one triangle with WebGL 2 and reads a pixel, without Three.js
- [ ] T009 (project owner) Allow this branch to be pushed as a draft pull request, so that `.github/workflows/online.yml` runs T008 on GitHub. Nothing goes online from it
- [ ] T010 If T008 fails there, start Chrome and Edge with `--enable-unsafe-swiftshader` in `playwright.config.ts`. Write in "Testing what is drawn" in `research.md` what works. If nothing does, mark the tests that look at the picture so that they only run on the owner's computer
- [x] T011 Add `three` and `@types/three`, both exactly 0.188.0, to `package.json` and `package-lock.json`, with Archi version 0.7.0

**Checkpoint**: The mockup is approved, and it is known where tests with a picture can run.

---

## Phase 2: Foundational - The home as shapes

**Purpose**: Everything about 3D that needs no screen, and the one file that draws. Blocks every story.

### Tests

- [x] T012 [P] Write tests in `tests/editor/solid/shapes.test.ts`: blocks, slanted outlines, outlines with holes, turned faces that all look outwards, edges, and the box around a part
- [x] T013 [P] Write tests in `tests/editor/solid/walls.test.ts`: stretches between openings, an opening from the floor, above it, and up to or above the ceiling, several in one wall, joints at a slant and of three walls, walls that stand free, hinges and side of every door, and each type of window as in "Walls and openings" in `contracts/shapes.md` (FR-004 to FR-006)
- [x] T014 [P] Write tests in `tests/editor/solid/levels.test.ts`: a platform, a sunken part, a platform with a hole, a side only where heights differ, walls down to the lowest level and up to the highest ceiling beside them, a door with a `bottom`, and nothing new for a home without levels (FR-036)
- [x] T015 [P] Write tests in `tests/editor/solid/viewpoint.test.ts`: from the home to the screen and back, every limit of `Outside`, Fit with the bottom of the plan nearest, the middle beside the middle of the canvas, a workspace that changes size, turning in both directions, and a nearest distance that grows with that of the viewpoint (FR-012 to FR-014, FR-033)
- [x] T016 [P] Write tests in `tests/editor/solid/scene.test.ts`: the parts of `Scene`, which are the same objects after a change elsewhere, and which are new after one to the wall, a neighbour, an opening, a level or the ceiling
- [x] T017 [P] Write a test in `tests/editor/solid/layers.test.ts` that `src/editor/solid/` imports neither the store nor anything of `src/ui/` or `three`, that only `src/ui/solid/renderer.ts` imports `three` and imports nothing about homes, that no colour is written outside `src/editor/solid/colours.ts`, and that no file of the 3D view changes a home except through a command (FR-018)

### Implementation

- [x] T018 [P] Make blocks and faces into triangles and lines in `src/editor/solid/shapes.ts`, with their colours and the box around them
- [x] T019 [P] List the colours of the approved mockup in `src/editor/solid/colours.ts`, as in "Colours" in `contracts/shapes.md` (FR-011)
- [x] T020 Build walls with their holes, joints, feet, doors and windows in `src/editor/solid/walls.ts`, following "Rules" under `Scene` in `data-model.md` (FR-004 to FR-006, `research.md` section 4)
- [x] T021 Build floors of rooms at the height of their levels, and the sides of steps, in `src/editor/solid/levels.ts` (FR-036)
- [x] T022 [P] Work out the viewpoint from outside in `src/editor/solid/viewpoint.ts`, following `data-model.md` for `Outside.turn`, `Outside.tilt`, `Outside.about`, `Outside.scale` and `Outside.fitted`, to and from the screen (FR-012 to FR-014)
- [x] T023 Put the parts of one floor together and keep those that didn't change in `src/editor/solid/scene.ts` (`research.md` section 3). Pieces are plain boxes until T038
- [x] T024 Draw parts with Three.js in `src/ui/solid/renderer.ts`, as in "How it is used" in `research.md` section 1: one mesh or set of lines for each part and kind, light put into the colours, see-through parts last and without depth, parts that are taken away disposed of, and nothing made before the first call
- [x] T025 Compare the scene with the project in 1,000 random homes in `tests/editor/solid/random-homes.test.ts`: every wall, opening, piece and level within 1 mm in place, size and height (SC-003), using `tests/core/random-actions.ts`
- [ ] T026 Extend `tests/e2e/build.spec.ts` and `tests/e2e/online.spec.ts`: the licence of Three.js once in each page, each page under 400 kB when compressed with gzip, and a canvas that draws without internet and under the content policy. Raise the limit for the length of notices if needed (FR-030). **Partly done**: the limit of 400 kB is checked, and a home is drawn in `tests/e2e/solid.spec.ts` on a page only for tests. The licence, and the canvas without internet and under the policy, can only be checked once Archi itself uses the renderer, so they go with T042

**Checkpoint**: Any home can be worked out in 3D and drawn by a test. On screen, nothing has changed.

---

## Phase 3: User Story 1 - See my home in 3D (Priority: P1) 🎯 MVP

**Goal**: Switch to 3D, turn around the furnished home, and go back.

**Independent Test**: Open a furnished plan with each kind of opening, switch to 3D, turn, move and zoom, compare heights and places with the plan, and go back to 2D.

### Tests

- [ ] T027 [P] [US1] Write tests in `tests/editor/solid/furniture.test.ts`: each of the 39 kinds stays in its box and touches all six sides, at its smallest, usual and largest size, no details that overlap at 10 × 10 × 1 cm, a front that differs from the back where the plan shows one, and a turned piece on a level (FR-007)
- [ ] T028 [P] [US1] Write tests in `tests/editor/solid/looking.test.ts` for walls in the way: outer walls and partitions from all sides, rooms inside others, a margin without flicker, and feet and openings that stay (FR-008, `research.md` section 5)
- [ ] T029 [P] [US1] Write tests in `tests/editor/switching.test.ts` for "Changes between views" in `data-model.md`: same selection, floor, zoom and place in both, no step and no unsaved change, unfinished drawing, placing and typing ended or kept, another project, starting again, and undo on another floor (FR-001 to FR-003, FR-015)
- [ ] T030 [P] [US1] Write tests in `tests/editor/preferences.test.ts` for `Settings`: kept and read again, something damaged or unknown, and storage that is refused or full (FR-034)
- [ ] T031 [US1] Extend `tests/e2e/solid.spec.ts` with real pointer gestures for the seven acceptance scenarios: every row of "Pointer, outside" and "Keyboard" in `contracts/editor.md` except arrows, zoom and Fit in the view bar, both directions of turning after reloading, points of the picture for floor, wall, glass and ground, an empty floor, a browser started with `--disable-3d-apis`, graphics that are lost, the chat that opens, and no dialog except Settings
- [ ] T032 [P] [US1] Add saving and opening after looking at 3D to `tests/e2e/files.spec.ts`, offline, with an identical file (FR-029)
- [ ] T033 [P] [US1] Measure in `tests/e2e/speed.spec.ts` the time until 3D appears with 50 walls, 30 openings, 60 pieces and 10 steps, and the time between images while turning, in `tests/e2e/speed-page.tsx` (SC-005)
- [ ] T034 [P] [US1] Compare the descriptions of all tools with those of T007 in `tests/mcp/tools.test.ts`

### Implementation

- [ ] T035 [P] [US1] Build cabinets, appliances and everything of kitchens in `src/editor/solid/furniture.ts`, as in "Furniture" in `contracts/shapes.md` (FR-007)
- [ ] T036 [US1] Add furniture for living, dining and working to `src/editor/solid/furniture.ts`
- [ ] T037 [US1] Add furniture for bedrooms and bathrooms, and "Other", to `src/editor/solid/furniture.ts`
- [ ] T038 [US1] Put the shapes of pieces into `src/editor/solid/scene.ts`, standing on `underPiece`, in place of the boxes of T023
- [ ] T039 [US1] Tell which walls are in the way in `src/editor/solid/looking.ts` (FR-008)
- [ ] T040 [US1] Keep which view is shown and the viewpoint from outside in `src/editor/store.ts`, following `data-model.md` for `State.shows` and `State.outside`, and end or keep what is unfinished in `src/editor/carry-on.ts` (FR-001 to FR-003)
- [ ] T041 [P] [US1] Read and write what the user prefers in `src/editor/preferences.ts`, following `data-model.md` for `Settings.turning` (FR-034, `research.md` section 9)
- [ ] T042 [US1] Show the 3D view in place of the plan in `src/ui/solid/SolidView.tsx` and `src/ui/App.tsx`: the canvas, the tilt out of the plan, walls that fade, less motion when the user prefers it, images only when something changes, and the size of the workspace beside the chat
- [ ] T043 [US1] Say so and go back to the plan when 3D isn't possible or is lost, with a new canvas at the next click, in `src/ui/solid/SolidView.tsx` and `src/ui/solid/renderer.ts` (FR-031, `research.md` section 10)
- [ ] T044 [US1] Turn, tilt, move and zoom with the mouse, the trackpad and the keyboard in `src/ui/solid/useSolidGestures.ts` and `src/editor/shortcuts.ts` (FR-013, FR-033)
- [ ] T045 [US1] Show names of rooms, and the sentence and the way back on an empty floor, in `src/ui/solid/SolidMarks.tsx`
- [ ] T046 [US1] Make 2D and 3D work in `src/ui/view-bar/ViewBar.tsx`, with zoom and Fit for the view that is shown, leave the scale out in `src/ui/view-bar/Scale.tsx`, and grey out Sizes in `src/ui/top-bar/TopBar.tsx` (FR-032)
- [ ] T047 [US1] Build the dialog in `src/ui/top-bar/Settings.tsx` and open it from `src/ui/top-bar/ProjectMenu.tsx` (FR-033)
- [ ] T048 [US1] Style the view, its marks and the dialog in `src/ui/theme.css`, and announce the view with its keys as in "Screen readers" in `contracts/editor.md`
- [ ] T049 [US1] Bring T033 under 1 s, and turning to 30 images per second in 95% of the time, where it isn't, and record the times in `specs/009-3d-view/validation.md`
- [ ] T050 [US1] (project owner) Try `dist/archi.html` beside `design/mockup/index.html`, rows 1 to 5 and 16 to 19 of `quickstart.md`. Write what feels different in `specs/009-3d-view/feel-review.md` and fix it before phase 4

**Checkpoint**: 🛑 The feel is approved. One floor can be seen in 3D. This is the smallest version worth trying.

---

## Phase 4: User Story 2 - Change something and see it in 3D (Priority: P2)

**Goal**: Click something in 3D, change it in its settings, and see it follow.

**Independent Test**: In 3D, select a wall, a window and a piece in turn, change a height of the last two in their settings, undo both, and go back to 2D with the last one still selected.

### Tests

- [ ] T051 [P] [US2] Extend `tests/editor/solid/looking.test.ts`: what is under the pointer, near before far, through a hole, through a faded wall but not through its openings, and the same answer with and without the boxes around parts (FR-016)
- [ ] T052 [P] [US2] Extend `tests/editor/switching.test.ts`: every tool and action that leads back to the plan, a room name, and a step or level that stays selected (FR-019, FR-036)
- [ ] T053 [US2] Add the six acceptance scenarios to `tests/e2e/solid.spec.ts`: settings of a wall, an opening, a piece, a level and the floor that follow while typing, a refused value, a drag on each of them that only turns the view and adds no step, one undo, marks for what is covered or too tall with their sign, and toolbars without size fields and handles (FR-009, FR-017, FR-018)

### Implementation

- [ ] T054 [US2] Find what is under the pointer in `src/editor/solid/looking.ts` (`research.md` section 6)
- [ ] T055 [US2] Select by a click, apart from a drag, in `src/ui/solid/useSolidGestures.ts` (FR-016)
- [ ] T056 [US2] Colour what is selected, covering or too tall in `src/editor/solid/scene.ts`, and draw its sign and reason in `src/ui/solid/SolidMarks.tsx` (FR-009)
- [ ] T057 [US2] Show the plan first for tools and actions that need it in `src/editor/store.ts` (FR-019)
- [ ] T058 [US2] Find the place of the toolbars in both views in `src/ui/selection/place.ts`, and leave out size fields and the toolbar of a step in 3D in `src/ui/selection/WallToolbar.tsx`, `src/ui/selection/OpeningToolbar.tsx`, `src/ui/selection/PieceToolbar.tsx` and `src/ui/selection/StepToolbar.tsx` (FR-017, FR-024)

**Checkpoint**: Everything that can be typed on the plan can be typed in 3D, and is seen at once.

---

## Phase 5: User Story 3 - Move furniture in 3D (Priority: P2)

**Goal**: Pull a piece along its width, its depth, or up.

**Independent Test**: In 3D, move a sofa to another wall, a wall cabinet along its wall and then up, and a wardrobe in front of a window, each with its arrows. Cancel one drag, undo the others, and check on the plan that only the chosen direction
changed.

### Tests

- [ ] T059 [P] [US3] Write tests in `tests/editor/pulling.test.ts` for every rule of `Pull`, without a screen: whole centimetres, lining up, Snap off and Alt, the nearest possible place and its reason, through a wall into another room but never out of the home, a turned piece, onto another level, heights that stop and attract, a piece that is already too tall, a pointer that can't reach the line, one step, no step without a change, Escape, and an assistant that waits (FR-020 to FR-023, FR-035)
- [ ] T060 [US3] Add random pulls to `tests/editor/pulling.test.ts`: only the place on the line changes, and `move-piece` accepts the same place on the plan (SC-010)
- [ ] T061 [US3] Write `tests/e2e/solid-furniture.spec.ts` with real pointer gestures for the seven acceptance scenarios, arrows that keep their size, lie over walls and never over each other or the toolbar, one that points at the viewpoint, a viewpoint that stays, no dialog, and a file saved and opened after a pull
- [ ] T062 [P] [US3] Measure each movement of a pulled piece in `tests/e2e/speed.spec.ts`, also held where there is no place for it (SC-005)

### Implementation

- [ ] T063 [US3] Share `linesAcross` and `nearestLine` in `src/editor/piece-snapping.ts`, without changing what they give
- [ ] T064 [US3] Write the gesture in `src/editor/pulling.ts`, following `data-model.md` for `Pull.axis`, `Pull.by`, `Pull.guides`, `Pull.level` and `Pull.reason` (`research.md` section 7)
- [ ] T065 [US3] Add it to the modes in `src/editor/store.ts` and `src/editor/carry-on.ts`, as a gesture that assistants wait for
- [ ] T066 [P] [US3] Turn the pointer into a distance along an axis, and give each arrow its direction and length, in `src/editor/solid/viewpoint.ts`, with the distances of "Pointer, outside" in `contracts/editor.md` (FR-020, FR-023)
- [ ] T067 [US3] Draw the arrows in `src/ui/solid/Arrows.tsx`, and take them first in `src/ui/solid/useSolidGestures.ts` (FR-020)
- [ ] T068 [US3] Show guides, the distance or the height, and the reason in `src/ui/solid/SolidMarks.tsx`, and hide the toolbar during a pull in `src/ui/selection/PieceToolbar.tsx` (FR-022)
- [ ] T069 [US3] Bring T062 under 50 ms where it isn't, and record the times in `specs/009-3d-view/validation.md`
- [ ] T070 [US3] (project owner) Try `dist/archi.html` beside `design/mockup/index.html`, rows 6 to 12 of `quickstart.md`. Write what feels different in `specs/009-3d-view/feel-review.md` and fix it before phase 6

**Checkpoint**: 🛑 The feel of pulling is approved. Nothing is built on top before that.

---

## Phase 6: User Story 4 - See a home with several floors (Priority: P2)

**Goal**: See the current floor standing on those below it.

**Independent Test**: In a house with three floors of different ceiling heights, choose each floor in turn in 3D and compare what is shown and how high it lies.

### Tests

- [ ] T071 [P] [US4] Extend `tests/editor/solid/scene.test.ts` and `tests/editor/solid/random-homes.test.ts` with several floors: which are shown from each, how high they lie, slabs, the ground, a sunken part that reaches into the floor below, and a floor below that stays one unchanged part while another is edited (FR-010)
- [ ] T072 [US4] Add the four acceptance scenarios to `tests/e2e/solid.spec.ts`, with Fit on all shown floors, a basement that nothing hides, floors below that can't be clicked, and points of the floor seen from far away that show no patches
- [ ] T073 [P] [US4] Measure turning, changing and pulling with 5 floors of 50 walls, 30 openings and 60 pieces in `tests/e2e/speed.spec.ts` (SC-006)

### Implementation

- [ ] T074 [US4] Add the floors below, each as one part in grey, their slabs and the ground to `src/editor/solid/scene.ts` (FR-010). Built with T023 already: check it against the mockup, with T071 and T075
- [ ] T075 [US4] Use all shown floors for Fit, the limits and the nearest distance in `src/editor/solid/viewpoint.ts` (FR-012, FR-014)
- [ ] T076 [US4] Bring T073 within the limits where it isn't: first fewer edges on the floors below in `src/editor/solid/scene.ts`, then normal resolution while turning in `src/ui/solid/SolidView.tsx`. Record the times in `specs/009-3d-view/validation.md`
- [ ] T077 [US4] (project owner) Run the speed tests on an ordinary laptop that is some years old, on battery, and note the times in `specs/009-3d-view/validation.md` (SC-006)

**Checkpoint**: A whole house can be seen, and is smooth on an ordinary laptop.

---

## Phase 7: User Story 5 - Watch an assistant work in 3D (Priority: P3)

**Goal**: See what an assistant changes, without leaving 3D.

**Independent Test**: With the 3D view open, let a test assistant add a piece and delete a wall, get one refusal, and undo in Archi.

### Tests

- [ ] T078 [P] [US5] Add the two acceptance scenarios to `tests/e2e/assistant-changes.spec.ts` and `tests/e2e/online-assistant.spec.ts`: an outline as long as on the plan, a viewpoint and a view that stay, a refusal, a change that waits for the end of a pull, and one on another floor (FR-028)

### Implementation

- [ ] T079 [US5] Outline what an assistant changed in `src/ui/solid/SolidMarks.tsx` and `src/editor/solid/scene.ts`, from the same state as `src/ui/canvas/Fresh.tsx`

**Checkpoint**: Both views show the work of an assistant.

---

## Phase 8: User Story 6 - Stand in a room (Priority: P3)

**Goal**: Go into a room, look around and walk through the doors.

**Independent Test**: In a flat with two rooms and a door, go into one room, look around, walk into the other one, try to walk through a wall, and leave.

Can be put off: phase 9 then comes first, and this is merged later by itself.

### Tests

- [ ] T080 [P] [US6] Write tests in `tests/editor/solid/walking.test.ts`: walls, corners and windows that stop, sliding along a wall, doors and openings that let through, narrow ones included, furniture and steps that don't stop, eyes that follow the level and stay under a low ceiling, and never through a wall after 1,000 random walks (FR-026, FR-027)
- [ ] T081 [P] [US6] Extend `tests/editor/switching.test.ts` for `State.inside`: choosing, going out with the same viewpoint as before, and everything that ends it in "Changes between views" in `data-model.md`
- [ ] T082 [US6] Write `tests/e2e/solid-inside.spec.ts` with real pointer gestures for the four acceptance scenarios, every row of "Pointer, inside" and of the keyboard, both directions of turning, a selected piece without arrows, and the announcements

### Implementation

- [ ] T083 [US6] Work out where a person can be and how high their eyes are in `src/editor/solid/walking.ts`, following `data-model.md` for `Inside.at` (FR-026, FR-027)
- [ ] T084 [US6] Add the viewpoint from inside to `src/editor/solid/viewpoint.ts`, following `data-model.md` for `Inside.turn` and `Inside.tilt`
- [ ] T085 [US6] Add ceilings, and no walls that fade, inside, in `src/editor/solid/scene.ts` (FR-026). Ceilings are parts of the scene since T023: what is left is when they are shown
- [ ] T086 [US6] Choose a place, go in and out, and end it when it must, in `src/editor/store.ts`, `src/editor/carry-on.ts` and `src/editor/shortcuts.ts`, following `data-model.md` for `State.inside` (FR-025)
- [ ] T087 [US6] Look around and walk in `src/ui/solid/useSolidGestures.ts`
- [ ] T088 [US6] Add Go inside and Go out to `src/ui/view-bar/ViewBar.tsx`, the sentences while choosing to `src/ui/solid/SolidMarks.tsx`, and announce both

**Checkpoint**: All stories work.

---

## Phase 9: Polish and final checks

- [x] T089 Merge the finished several levels into this branch, correct what it changed under the 3D view, and run everything again. Done early, on 2027-01-02, during phase 1. The names of T006 were compared again and haven't changed
- [ ] T090 Compare the view bar, the toolbars in 3D, the dialog and the smallest windows with `design/mockup/index.html` at 1,440, 1,000 and 760 pixels in `tests/e2e/screen.spec.ts`, and correct what differs (FR-032)
- [ ] T091 [P] Run 1,000 random edits, undos and switches in `tests/editor/solid/random-homes.test.ts`: after each, the kept scene is the same as a fresh one, and switching alone changed nothing. Count the changes of each kind, so that the test can't pass on refusals alone (SC-007). The random homes of T025 already compare the last kept scene with a fresh one
- [ ] T092 [P] Measure the time until a first visitor can draw in `tests/e2e/speed-online.spec.ts`, and that nothing of 3D is made before the first click (SC-009)
- [ ] T093 [P] Describe the 3D view, what it needs from the browser and the setting in `README.md`, and check in `PRIVACY.md` that what is kept in the browser is still described rightly
- [ ] T094 Go through `specs/009-3d-view/quickstart.md`, except the parts for people, with the internet disconnected where it says so, and record it in `specs/009-3d-view/validation.md` (SC-008)
- [ ] T095 (project owner) Go through "Check with an assistant" in `specs/009-3d-view/quickstart.md`, and note the results in `specs/009-3d-view/validation.md`
- [ ] T096 (project owner) Try it with five people who have never used Archi (SC-001, SC-002, SC-004, SC-011), and note the results in `specs/009-3d-view/validation.md`
- [ ] T097 (project owner) Compare the feel with the mockup (SC-012), note it in `specs/009-3d-view/feel-review.md`, and decide on merging

---

## Dependencies

```text
Phase 1 ─► Phase 2 ─► Story 1 ─┬─► Story 2 ─► Story 3 ─┐
                               ├─► Story 4 ────────────┼─► Phase 9
                               ├─► Story 5 ────────────┤
                               └─► Story 6 ────────────┘
```

- **T005** blocks all code.
- **Story 1** needs everything of phase 2. All other stories need story 1, because they happen in its view.
- **Story 3** needs story 2: a piece has to be selected before it has arrows.
- **Stories 4, 5 and 6** only need story 1. T078 also tries a change during a pull, and T082 a selected piece, which need stories 3 and 2. Their phases keep this order.
- **T035 to T037** write the same file, one after the other. So do all tasks in `tests/e2e/solid.spec.ts`: T008, T031, T053, T072.
- Within a story: tests, then `src/editor/solid/`, then the store, then `src/ui/`.

## Working in Parallel

- **Phase 2**: T012 to T017 together. Then T018, T019 and T022 together. T020 and T021 after T018.
- **Story 1**: T027 to T030 and T032 to T034 together. Then furniture (T035 to T037) beside walls in the way (T039) and the setting (T041).
- **Story 2**: T051 and T052 together.
- **Story 3**: T059 and T062 together, then T060 in the file of T059. T066 beside T063 to T065.
- **Story 4**: T071 and T073 together.
- **Story 6**: T080 and T081 together.
- **Phase 9**: T091 to T093 together.

Measure speed alone, on a computer that isn't busy.

## Strategy

**Smallest version worth trying**: phases 1 to 3. One floor in 3D, furnished, with levels, and the setting for turning.

**Then**: changing and pulling (phases 4 and 5), whole houses (6), assistants (7), standing in a room (8). Each phase ends with something that can be tried in `dist/archi.html`.

**Merge**: once, after phase 9. If story 6 is put off, phase 9 comes before it, without the rows about going inside.
