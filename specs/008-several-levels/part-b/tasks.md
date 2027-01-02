---

description: "Tasks for several levels, Part B: levels within a floor"
---

# Tasks: Several Levels, Part B (Levels within a Floor)

**Input**: Design documents from `/specs/008-several-levels/part-b/`

**Prerequisites**: [plan.md](plan.md), [spec.md](../spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Decided by the owner on 2027-01-02**: [Part A](../tasks.md) isn't merged first. Both are delivered together (T101)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: As in "Order of Work" in plan.md: the format, the core of levels, one phase per user story, then the final checks. Numbers start at T101, so that they don't meet those of Part A.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

Names of documents without a folder are those in `specs/008-several-levels/part-b/`. The look and gestures come from the approved mockup in `design/`, under "Levels within a floor", rules 75 to 86. Its code isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is committed with the light tag `008b-phase-N`. Nothing is merged into main before phase 7 is done, because main
goes online by itself.

---

## Phase 1: Setup

**Purpose**: Start from a finished Part A.

- [X] T101 (project owner) Decide whether Part A is merged into main before this is built, or whether both are delivered together. Decided on 2027-01-02: together
- [X] T102 Bring this branch up to date with main, and compare the files under "Source Code" in `plan.md`, the format, the version and the number of the relay with the code. Correct the documents and these tasks where they differ
- [X] T103 Run all tests on the unchanged code, on a computer that isn't busy, and record their number and the times of `tests/e2e/speed.spec.ts` in `validation.md`

---

## Phase 2: Foundational - The plan with two empty lists

**Purpose**: Format 6, with steps, levels and the lower edge of every opening. Nobody notices. Blocks everything else.

### Tests

- [X] T104 [P] Extend `tests/core/format.test.ts` for `contracts/project-file.md`: the example and the schema, an identical home after saving and opening, `bottom` of every kind of opening, each field out of its limits, and the examples of formats 1 to 5 refused (SC-009)
- [X] T105 [P] Extend `tests/core/opening-commands.test.ts`: `aboveFloor` for every kind of opening, given and left out, a door that is put higher and back, and results of `describe-plan` that stay the same in a home without levels

### Implementation

- [X] T106 Add steps, levels and `bottom` to `src/core/plan/model.ts`, following `data-model.md` for `Step.id`, `Step.points`, `Step.closed`, `Step.from`, `Step.to`, `Level.x`, `Level.y`, `Level.height`, `Level.ceiling` and `Opening.bottom`, with free ids (`research.md` sections 1, 6 and 8). Fill in the new fields wherever `src/` or `tests/` write a plan by hand, `src/core/home/outside.ts`, `tests/core/build.ts` and `tests/core/fifty-walls.ts` included
- [X] T107 Use `bottom` in `src/core/plan/coverings.ts`, `src/core/home/too-tall.ts`, `src/core/commands/place-opening.ts`, `src/core/commands/set-opening.ts`, `src/core/commands/describe-plan.ts`, `src/editor/openings.ts` and `src/ui/panel/OpeningPanel.tsx`. Without levels it is the height above the floor, so nothing changes on screen
- [X] T108 Read and write format 6 in `src/core/format.ts`, checking the limits of `data-model.md` for the fields named in T106, with each step and level on a line of its own. Write `contracts/project-file.schema.json` and `contracts/example.archi`, and point `tests/e2e/files.spec.ts`, `tests/e2e/online.spec.ts` and `tests/e2e/covering.spec.ts` to that example (FR-041, FR-042)
- [X] T109 Give Archi version 0.6.0 in `package.json` and `package-lock.json`, and the relay number 4 in `src/bridge/relay.ts`, with the new fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json`

**Checkpoint**: Every test of the earlier features passes. Archi looks and behaves as before, and saves format 6.

---

## Phase 3: Foundational - Levels in the core

**Purpose**: Everything about levels that needs no screen. Blocks every story.

### Tests

- [X] T110 [P] Write tests in `tests/core/levels.test.ts` for "Computed" in `data-model.md`: a step from wall to wall, closed, with a free end, on another step and crossed by walls; walls that stand free in a room; areas that add up to that of the room; lower sides and differences; ceilings; and random plans whose levels fill their rooms
- [X] T111 [P] Write tests in `tests/core/keep-levels.test.ts` for `research.md` section 3 and the edge cases of the specification: levels divided and joined, a partition or step dragged far and back, a wall across a step added and deleted, a partition deleted between two heights, and a room opened and closed again (FR-032)
- [X] T112 [P] Write tests in `tests/core/step-commands.test.ts` for "New commands" and "Refusals" in `contracts/commands.md`: each command accepted and refused, the smaller side and its first height, no space below the ceiling, ends that follow a moved and a split wall, free ends after a wall or step is deleted, and a lower ceiling of the floor that names the level
- [X] T113 [P] Write tests in `tests/core/standing.test.ts`: pieces on one and two levels and outside rooms, openings with levels on one and both sides, no `bottom` and no `aboveFloor` changed by any change of a level (FR-034), a level raised past a window, an opening moved to another height, and new openings at their usual height above the level
- [X] T114 [P] Extend `tests/core/coverings.test.ts` and `tests/core/too-tall.test.ts` with all combinations of level, lower edge, furniture height and ceiling, changed in every order, and each sentence of `data-model.md` (SC-005). They are in `tests/core/standing.test.ts`, with the rest about heights
- [X] T115 [P] Extend `tests/core/layers.test.ts`: no rule imports `levels.ts`, `standing.ts` or `coverings.ts`, and nothing in `src/core/plan/` imports `src/core/home/`

### Implementation

- [X] T116 Work out lines and ends of steps, how they follow walls, and the rules of `data-model.md` in `src/core/plan/steps.ts`, with their reasons in `src/core/plan/rules.ts` (FR-030, FR-031, `research.md` sections 4 and 5)
- [X] T117 Divide rooms and give heights, areas, sides and ceilings in `src/core/plan/levels.ts`. Keep the levels of a room that hasn't changed, and do nothing in a plan without steps and heights. Keep rooms in `src/core/plan/computed.ts` when only steps or heights change (FR-022, FR-028, `research.md` section 2)
- [X] T118 Keep each height with its level in `src/core/plan/keep-levels.ts`, comparing only rooms that changed (FR-032, `research.md` section 3)
- [X] T119 Run T116 and T118 after every command in `src/core/commands/registry.ts`, and give commands the ceiling of their floor (`research.md` section 7). Attach, free and hand over ends in `src/core/commands/settle.ts`, `src/core/commands/split-wall.ts` and `src/core/commands/delete-walls.ts`
- [X] T120 [P] Give the height under a piece and beside an opening in `src/core/plan/standing.ts`, and count with it in `src/core/plan/coverings.ts`, `src/core/home/too-tall.ts`, `src/core/commands/place-opening.ts` and `src/core/commands/set-opening.ts`, following `data-model.md` for `Opening.bottom` (FR-033 to FR-035, FR-045, `research.md` section 6)
- [X] T121 Add `add-step` in `src/core/commands/add-step.ts`, following `data-model.md` for `Step.id`, `Step.points`, `Step.closed`, `Step.from`, `Step.to` and `Level.height` (FR-021, FR-024)
- [X] T122 [P] Add `move-step-line`, `move-step-point` and `delete-steps` in `src/core/commands/move-step-line.ts`, `src/core/commands/move-step-point.ts` and `src/core/commands/delete-steps.ts`, following `data-model.md` for `Step.points`, `Step.from` and `Step.to` (FR-029)
- [X] T123 [P] Add `set-level` in `src/core/commands/set-level.ts`, following `data-model.md` for `Level.height` and `Level.ceiling`, and refuse a ceiling that a level would reach in `src/core/commands/set-floor.ts` (FR-022, FR-023, FR-025)
- [X] T124 Put the five commands in `src/core/commands/registry.ts`, give what `contracts/commands.md` adds in `src/core/commands/describe-plan.ts`, clear steps and levels in `src/core/commands/start-plan.ts`, export the rest from `src/core/index.ts`, and correct the list of tools in `tests/mcp/tools.test.ts` and the fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json`. In `src/core/format.ts`, refuse a file with a step that isn't possible, two levels in the same space or a level that reaches the ceiling it follows, and test each in `tests/core/format.test.ts` (`contracts/project-file.md`)
- [X] T125 Use steps, heights and heights of doors in `tests/core/random-actions.ts`, and check after each edit that every height is where the specification wants it, no opening or piece has moved because of a level, names, areas and wall sizes are as without steps, and undo restores the home. Count accepted changes of each kind (SC-006 to SC-008)
- [X] T126 Extend `tests/core/agent.test.ts` for "Check the shared layer" in `quickstart.md`
- [X] T127 Add 10 steps to a floor of `tests/core/fifty-walls.ts`, measure the slowest drag with the core alone, and record it in `validation.md`. If levels take more than 1 ms of a usual movement, make that faster before phase 4

**Checkpoint**: Levels can be made through the registry. On screen, there are still none.

---

## Phase 4: User Story 4 - Draw a platform or a sunken part (Priority: P1) 🎯 MVP

**Goal**: Divide a room with a step, and give each side its height.

**Independent Test**: In the starting room, draw a step from one wall to another, set one side to -30 cm, drag the step, draw a closed platform elsewhere, and undo.

### Tests

- [x] T128 [P] [US4] Write tests in `tests/editor/steps.test.ts`: each row of "Drawing a step" in `contracts/editor.md`, typed lengths, snapping and Alt, lines, points and free ends that are dragged, drags that stop with their reason, and a typed distance on each side
- [x] T129 [P] [US4] Write tests in `tests/editor/level-settings.test.ts`: a height typed with commas, spaces and both minus signs, out of range, at the ceiling, leaving a field, Escape, marks that follow while typing, and only one of walls, opening, piece, step and level selected at a time
- [x] T130 [P] [US4] Write `tests/e2e/levels.spec.ts` with real pointer gestures for the six acceptance scenarios, a platform, an unfinished step, the keyboard, labels that appear after zooming in, no dialog, and a home without steps that takes no more actions than before
- [x] T131 [P] [US4] Measure in `tests/e2e/speed.spec.ts` the slowest drags and a dragged step with 50 walls, 30 openings, 60 pieces and 10 steps, in a page served by `tests/e2e/speed-page.tsx`

### Implementation

- [x] T132 [US4] Draw a step, drag its lines and points and type its distance in `src/editor/steps.ts`, with the new modes in `src/editor/modes.ts`, `src/editor/store.ts` and `src/editor/carry-on.ts`, and attraction in `src/editor/snapping.ts` (FR-021, FR-029, FR-031)
- [x] T133 [US4] Select a level and type its settings in `src/editor/levels.ts` and `src/editor/store.ts` (FR-023 to FR-025)
- [x] T134 [P] [US4] Draw steps, lower sides, shades and steps that divide nothing in `src/ui/canvas/Steps.tsx`, what is being drawn in `src/ui/canvas/StepPreview.tsx`, and the labels in `src/ui/canvas/LevelLabels.tsx`, as in rules 78, 79 and 82 of `design/README.md` (FR-026)
- [x] T135 [US4] Add them to `src/ui/canvas/Canvas.tsx`, `src/ui/canvas/useGestures.ts` and `src/ui/theme.css`, in the order of `contracts/editor.md`, each drawn again only when it changes
- [x] T136 [P] [US4] Add the tool to `src/ui/panel/BuildPanel.tsx`, the settings in `src/ui/panel/LevelPanel.tsx` and the toolbar in `src/ui/selection/StepToolbar.tsx`, and put them in `src/ui/App.tsx` (FR-025, FR-029, FR-044)
- [x] T137 [US4] Announce levels and steps as in "Keyboard and screen readers" in `contracts/editor.md`, in `src/ui/canvas/LevelLabels.tsx` and `src/ui/canvas/Steps.tsx`
- [x] T138 [US4] Bring T131 under 50 ms where it isn't, and record the times in `validation.md`
- [x] T139 [US4] (project owner) Try `dist/archi.html` beside `design/mockup/index.html`, with rules 75 to 83 of `design/README.md`. Then draw for a while in a home without steps. Write what feels different in `feel-review.md` and fix it before phase 5

**Checkpoint**: 🛑 The feel is approved. Nothing is built on top before that. This is the smallest version worth trying.

---

## Phase 5: User Story 5 - Give a whole room its own height (Priority: P2)

**Goal**: A height for a room without drawing, and doors, windows and furniture at their real heights.

**Independent Test**: In a plan with two rooms and a door between them, set one room to -15 cm, then put a chest of drawers under a window of that room.

### Tests

- [x] T140 [P] [US5] Extend `tests/editor/opening-settings.test.ts`: the height above the floor of every kind beside levels, above and below 0, typed back to 0, missing for a door in a home without levels, and an opening that is placed and dragged beside levels
- [x] T141 [P] [US5] Extend `tests/editor/level-settings.test.ts` with the height of a whole room, its own ceiling, ticked and not, and back to that of the floor
- [x] T142 [P] [US5] Add the seven acceptance scenarios to `tests/e2e/levels.spec.ts`, and marks that come and go while a height is typed to `tests/e2e/covering.spec.ts`

### Implementation

- [x] T143 [US5] Add the "Height" button to `src/ui/canvas/RoomLabel.tsx`, for rooms with one level (FR-022)
- [x] T144 [US5] Type the height above the floor from the level beside an opening in `src/editor/openings.ts`, and show it where `contracts/editor.md` says in `src/ui/panel/OpeningPanel.tsx`, following `data-model.md` for `Opening.bottom` (FR-033)
- [x] T145 [P] [US5] Draw the sign and the difference in doors and plain openings in `src/ui/canvas/Sills.tsx`, over the sizes of the walls (FR-027)
- [x] T146 [P] [US5] Add the ceiling of a level to `src/ui/panel/LevelPanel.tsx`, following `data-model.md` for `Level.ceiling` (FR-025)
- [x] T147 [P] [US5] Compare real heights in `src/editor/pieces.ts` where a piece is above or below another one (FR-035, FR-036)
- [ ] T148 [US5] (project owner) Lower a room with doors and windows, and raise a platform under a window, beside `design/mockup/index.html`. Say in `feel-review.md` whether a door that is left above the floor is clear enough from its settings

**Checkpoint**: Everything in the mockup of levels works.

---

## Phase 6: User Story 6 - Let an assistant work on any level (Priority: P2)

**Goal**: An assistant reads and changes steps and heights as the user can.

**Independent Test**: With a test assistant, read a home with a platform, lower a room on a floor that isn't shown, add a platform, get one refusal, and undo in Archi.

### Tests

- [ ] T149 [P] [US6] Extend `tests/bridge/messages.test.ts` for `contracts/tools.md`: steps in results and refusals, and a selected step or level
- [ ] T150 [P] [US6] Extend `tests/mcp/tools.test.ts` and `tests/relay/tools.test.ts`: one accepted and one refused call for each new tool, its declaration, and undo
- [ ] T151 [P] [US6] Extend `tests/editor/assistant.test.ts`, `tests/editor/changes.test.ts`, `tests/editor/interrupted.test.ts` and `tests/editor/two-at-work.test.ts`: messages and warnings about levels, "Look only", and an assistant that changes or deletes the step or level in hand
- [ ] T152 [P] [US6] Add levels to the scenarios of `tests/e2e/assistant-changes.spec.ts` and `tests/e2e/online-assistant.spec.ts`, and a step drawn in the online page to `tests/e2e/online.spec.ts` (FR-043)

### Implementation

- [ ] T153 [US6] Add steps and levels to the selection, results and refusals in `src/bridge/messages.ts`, with the new fingerprints in `tests/bridge/agreed.json` and `tests/bridge/agreed-online.json`
- [ ] T154 [US6] Answer, tell the user and highlight steps and changed levels in `src/editor/assistant.ts`, `src/editor/changes.ts` and `src/ui/canvas/Fresh.tsx` (FR-037 to FR-040)
- [ ] T155 [US6] Write the instructions, results and causes of refusals of `contracts/tools.md` in `src/mcp/wording.ts`, doors that stay above a lowered floor included

**Checkpoint**: All stories of Part B work, downloaded and online.

---

## Phase 7: Polish and final checks

- [ ] T156 Compare the Build panel, the settings of a level and of an opening, and the labels with `design/mockup/index.html` at 1,440 and 1,000 pixels in `tests/e2e/screen.spec.ts`, and correct what differs
- [ ] T157 [P] Run 10,000 random edits on several floors with steps with `tests/core/random-edits.test.ts` and `tests/core/random-floors.test.ts`, and record the result in `validation.md` (SC-006 to SC-008)
- [ ] T158 [P] Describe levels, heights of doors and format 6 in `README.md`, and that projects saved before can't be opened. Check that the privacy notice is still right
- [ ] T159 Go through `quickstart.md`, except the parts for people, and record it in `validation.md`
- [ ] T160 (project owner) Ask an assistant for each row of "Check with an assistant" in `quickstart.md`, and note the results in `validation.md`. Correct `src/mcp/wording.ts` where it takes a level for a floor or raises the wrong side
- [ ] T161 (project owner) Try levels with five people who have never used Archi (SC-004), and note the results in `validation.md`
- [ ] T162 (project owner) Compare the feel with the mockup, and a home without steps with Archi before this (SC-011), and note it in `feel-review.md`

---

## Dependencies

```text
Phase 1 ──▶ Phase 2 ──▶ Phase 3 ──▶ Phase 4 (US4) ──🛑▶ Phase 5 (US5) ──▶ Phase 6 (US6) ──▶ Phase 7
```

- Phase 2: T106 → T107 and T108 → T109.
- Phase 3: T116 → T117 → T118 → T119. T120 needs T117. T121 needs T119, and T122 and T123 can follow beside each other. T124 needs all of these and T120, then T125 and T126 → T127.
- Phase 4: T132 → T133. T134 and T136 need both. T135 needs T134, then T137 → T138 → T139, which blocks everything after it.
- Phase 5: T143 and T144 need phase 4. T145 to T147 need nothing of each other. T148 comes last.
- Phase 6 needs only phase 3, apart from highlights in T154, which need T134. It comes after story 5 because both change what is said about openings.
- Phase 6: T153 → T154 → T155.
- T160 needs phase 6. T161 and T162 need phase 5.

## Working in Parallel

- **Phase 2**: T104 beside T105, then T107 beside T108.
- **Phase 3**: T110 to T115 together, then T122 beside T123.
- **Phase 4**: T128 to T131 together, then T134 beside T136.
- **Phase 5**: T140 to T142 together, then T145 to T147.
- **Phase 6**: T149 to T152 together.
- **Phase 7**: T157 beside T158.

Measure speed (T127, T131, T138) alone, on a computer that isn't busy.

## Strategy

The first version to try is the end of phase 4: platforms and sunken parts in a home with one or more floors. Phases 2 and 3 show nothing on screen. They hold the two biggest risks, heights that go to the wrong level and speed, so both are
tested and measured there, before any screen is built on them. Every phase leaves the earlier ones working.
