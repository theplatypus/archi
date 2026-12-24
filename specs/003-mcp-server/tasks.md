---

description: "Tasks for the MCP server"
---

# Tasks: MCP Server

**Input**: Design documents from `/specs/003-mcp-server/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see
them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: One phase per user story, in the order of "Order of Work" in plan.md: the riskiest step, shared foundations,
stories 1 to 3, a try by the project owner, then the rest.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"The tools" are the local program that the assistant starts. "The page" is Archi. The look comes from the approved mockup in
`design/`, rules 19 to 24. Its code isn't reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is
committed with the light tag `003-phase-N`.

---

## Phase 1: Setup, with the riskiest step first

**Purpose**: Know that an assistant starts the tools and that the owner's browsers reach the tools, before anything rests on it.

- [X] T001 Run all tests on the unchanged code and record the number of tests and the drag times of `tests/e2e/speed.spec.ts` in `specs/003-mcp-server/validation.md`
- [X] T002 (project owner) Agree to the download of the five packages under "New dependencies" in `specs/003-mcp-server/research.md`
- [X] T003 Add exactly those packages and versions to `package.json`, set the version to 0.2.0, and look at what else `package-lock.json` brings in
- [X] T004 [P] Forbid imports between `src/mcp` and `src/editor` or `src/ui`, both ways, and imports of the browser, Node, React or the rest of Archi in `src/bridge`, in `.oxlintrc.json`
- [X] T005 Open the door of the tools in `src/mcp/door.ts`: `127.0.0.1` only, first free port, empty answers to web requests, as in "The tools' door" of `contracts/bridge.md`. Start it in `src/mcp/main.ts` with an MCP side whose only tool, `connect`, says for now which port and Node version it runs on. Stop when the assistant closes its side
- [X] T006 Build the tools into the single file `dist/archi-mcp.mjs`, for Node 20, with `vite.tools.config.ts`, and pack it with its description into `dist/archi.mcpb` with `scripts/pack-tools.ts`. Do both in `npm run build`, without changing `dist/archi.html` (`research.md` section 10)
- [X] T007 Test the built tools in `tests/mcp/start.test.ts` with a real MCP client: they start, list `connect`, answer on their port, and end with the client. Check in `tests/e2e/build.spec.ts` that `dist/archi.html` holds nothing of the new packages
- [X] T008 Write `tests/manual/reach.html`, a page for one check: opened from disk, it knocks and connects as in `contracts/bridge.md`, and shows the browser, the time and any refusal
- [X] T009 (project owner) Add the tools to ChatGPT, instead of Claude Desktop where they can't install extensions, and ask it to connect to Archi. Then open `tests/manual/reach.html` in Chrome, Edge and Safari, and in Firefox if it is there. Note the answers, and the words of any question from a browser, in `specs/003-mcp-server/validation.md`

**Checkpoint**: 🛑 If the assistant or a browser refuses, `research.md` sections 2 and 10 are reviewed before going on.

---

## Phase 2: Foundational

**Purpose**: Messages, proof, an agent's undo and the handling of requests, with no screen. Blocks every story.

### Tests

- [X] T010 [P] Write tests in `tests/bridge/proof.test.ts` for "Proof" in `contracts/bridge.md`: codes, right proof, and each of a wrong code, role, random number and port refused
- [X] T011 [P] Write tests in `tests/bridge/messages.test.ts` for "Messages" in `contracts/bridge.md`: each message read, unknown or oversized ones refused, names and labels cut and cleaned. Fail when the commands or messages change without a new version (`research.md` section 11)
- [X] T012 [P] Extend `tests/core/session.test.ts` for `contracts/session.md`: an agent undoes its own latest step, and is refused on a step of the user or of another agent, on an empty history and with an outdated version. The user's undo and redo as before
- [X] T013 [P] Write tests in `tests/editor/assistant.test.ts` with a fake link, for "Change" in `data-model.md`: nothing answered before approval, the order of the checks, read, change, try, undo, version, a project opened in between, and locks apart from other commands

### Implementation

- [X] T014 [P] Make codes, random numbers and proofs in `src/bridge/proof.ts` with the cryptography that browsers and Node share, following `data-model.md` for `Connection.code` (FR-003)
- [X] T015 [P] Define the ports, version and message schemas in `src/bridge/messages.ts`, following `data-model.md` for `Connection.name`, `Connection.permission`, `Change.commands`, `Change.label` and `Change.version` (FR-004)
- [X] T016 [P] Let an agent ask for undo in `src/core/session/session.ts` and `src/core/session/history.ts`, and export it from `src/core/index.ts` (FR-013)
- [X] T017 Hold the connection and run requests in `src/editor/assistant.ts`, following `data-model.md` for `Connection.state`, `Connection.permission`, `Change.version` and `Change.origin`. Requests go through the session of `src/editor/store.ts` and nothing else. Leave waiting for gestures to US4 (FR-001, FR-010 to FR-012, FR-014 to FR-017, FR-019)

**Checkpoint**: A fake link can read, change, try and undo in an editor without a screen. Archi looks and behaves as before.

---

## Phase 3: User Story 1 - Connect an assistant to the open plan (Priority: P1) 🎯 MVP

**Goal**: Approve an assistant, ask it about the plan, and disconnect it.

**Independent Test**: With a plan open, connect an assistant, ask how many rooms there are, disconnect it, and ask again.

### Tests

- [X] T018 [P] [US1] Write tests in `tests/mcp/door.test.ts` with pages played by the test: right and wrong code, wrong proof, other version, foreign `Origin` and `Host`, messages before approval, 1 MB and 20 connections, a second page that replaces the first, and refusal by the user
- [X] T019 [P] [US1] Write tests in `tests/mcp/tools.test.ts` with a real MCP client: `connect` answered by approval, refusal, 50 seconds without an answer (with a fake clock) and a wrong code, `describe-plan` before, during and after, and the texts of "Results" in `contracts/tools.md`
- [X] T020 [US1] Write `tests/e2e/assistant.ts`, which starts the built tools with a real client and opens the built page from disk, and the six acceptance scenarios in `tests/e2e/assistant.spec.ts`. Include no attempt to connect before the panel is open, a page that pretends to be Archi, and closing either side. Run them one after the other, because there are only ten ports

### Implementation

- [X] T021 [US1] Look for the tools, prove and exchange messages in `src/editor/link.ts`, as in "Order" of `contracts/bridge.md`. Start only when the panel opens and stop when it closes (FR-002, FR-004, FR-006)
- [X] T022 [US1] Accept, check and replace pages in `src/mcp/door.ts` (FR-001 to FR-004)
- [X] T023 [US1] Add `connect` and `describe-plan` to `src/mcp/tools.ts`, and the instructions and errors to `src/mcp/wording.ts`, as in `contracts/tools.md` (FR-007, FR-011)
- [X] T024 [US1] Show the assistant as a panel in `src/editor/store.ts`: opening makes a code, closing ends an attempt, and it takes the place of any other panel, following `data-model.md` for `Connection.state` and `Connection.code` (FR-001, FR-002)
- [X] T025 [P] [US1] Build the four states of `src/ui/panel/AssistantPanel.tsx` as in `contracts/editor.md`, with **Copy**, the choice of permission, what will be read, and keyboard focus (FR-002, FR-005, FR-007, FR-018)
- [X] T026 [P] [US1] Build `src/ui/top-bar/AssistantButton.tsx`, always the same width, with its icons in `src/ui/Icon.tsx`, and "Connect an assistant" in `src/ui/top-bar/ProjectMenu.tsx` (FR-005, FR-025)
- [X] T027 [US1] Put both in `src/ui/App.tsx` and `src/ui/top-bar/TopBar.tsx`, with their look in `src/ui/theme.css`, connect the link in `src/editor/store.ts`, and delete `tests/manual/reach.html`

**Checkpoint**: An assistant answers questions about the open plan.

---

## Phase 4: User Story 2 - Ask for a change and see it happen (Priority: P1)

**Goal**: Every command as a tool, several at once, trying, and clear refusals.

**Independent Test**: From the starting room, ask for two named rooms with a door between them, then undo.

### Tests

- [X] T028 [P] [US2] Extend `tests/mcp/tools.test.ts`: one tool per command of the registry with its title, description, inputs and hints, also for a command added by the test; `change-plan` and `try-change`; every error of `contracts/tools.md`
- [X] T029 [P] [US2] Extend `tests/e2e/assistant-changes.spec.ts` with the six acceptance scenarios, and for each write tool one accepted call, seen on screen and undone, and one refused call that changes nothing

### Implementation

- [X] T030 [US2] Make the tools from the registry in `src/mcp/tools.ts`, with `version` added to those that change the plan, and with hints from their capability (FR-008, FR-017)
- [X] T031 [US2] Add `change-plan` and `try-change` to `src/mcp/tools.ts`, following `data-model.md` for `Change.commands`, `Change.label` and `Change.version` (FR-009, FR-010)
- [X] T032 [US2] Word refusals in `src/mcp/wording.ts` with the command, the reason, the element and what was expected (FR-012)
- [X] T033 [US2] Check in `src/editor/store.ts` that a change by an assistant keeps the view, the panel and what is still there of the selection, also after `start-plan` (FR-021)

**Checkpoint**: An assistant builds rooms, and one undo takes each change back.

---

## Phase 5: User Story 3 - Stay in control (Priority: P1)

**Goal**: See what the assistant did, name it in undo, and limit it.

**Independent Test**: Make a change, let the assistant make two, undo all three, and connect again with looking only.

### Tests

- [X] T034 [P] [US3] Write tests in `tests/editor/changes.test.ts` for "News" in `data-model.md`: new, moved and stretched walls, new, resized and carried openings, replaced by a newer one, gone after 4 seconds and after undo
- [X] T035 [P] [US3] Extend `tests/mcp/tools.test.ts` and `tests/editor/assistant.test.ts`: `undo-change` accepted and refused, permission changed while connected, trying with "Look only"
- [X] T036 [P] [US3] Write `tests/e2e/assistant-control.spec.ts` with the six acceptance scenarios and with a name and a label that contain markup

### Implementation

- [X] T037 [US3] Find what a step has changed in `src/editor/changes.ts`, and keep the news for 4 seconds in `src/editor/store.ts` (FR-022)
- [X] T038 [P] [US3] Draw the highlight in `src/ui/canvas/Fresh.tsx` and the message in `src/ui/canvas/News.tsx`, as in `contracts/editor.md`, also when the other side disconnects, and add them to `src/ui/App.tsx` and `src/ui/theme.css` (FR-022)
- [X] T039 [P] [US3] Name the step and the assistant in undo and redo in `src/ui/top-bar/TopBar.tsx` (FR-023)
- [X] T040 [US3] Add `undo-change` to `src/mcp/tools.ts` (FR-013)
- [X] T041 [US3] Switch the permission while connected in `src/editor/assistant.ts` and `src/ui/panel/AssistantPanel.tsx`, following `data-model.md` for `Connection.permission` (FR-018, FR-019, FR-020)
- [ ] T042 [US3] (project owner) Try stories 1 to 3 with a real assistant, steps 1 to 9 and 13 of `quickstart.md`, beside the mockup, and one question about a plan of 50 walls and 30 openings (`specs/003-mcp-server/fifty-walls.archi`), and note the answer in `specs/003-mcp-server/validation.md`

**Checkpoint**: 🛑 The project owner approves how it feels before stories 4 to 6.

---

## Phase 6: User Story 4 - Work at the same time (Priority: P2)

**Goal**: The assistant never disturbs what the user is doing.

**Independent Test**: Hold a wall with the mouse while the assistant sends a change, then let go.

### Tests

- [ ] T043 [P] [US4] Extend `tests/editor/assistant.test.ts` with a fake clock: each gesture of `data-model.md` that makes a change wait, order of several, applied after the gesture, outdated when the gesture changed the plan, dropped after 10 seconds or when disconnected, and reading or trying meanwhile
- [ ] T044 [P] [US4] Write tests in `tests/editor/interrupted.test.ts` for every row of "Typing while a change arrives" in `data-model.md`, with what is measured still there and gone
- [ ] T045 [P] [US4] Extend `tests/e2e/assistant.spec.ts` with the four acceptance scenarios, using a real pointer and keyboard

### Implementation

- [ ] T046 [US4] Make changes wait for gestures in `src/editor/assistant.ts` (FR-024)
- [ ] T047 [US4] Keep fields and tools when the plan changes, in `src/editor/modes.ts`, `src/editor/openings.ts` and `src/editor/drawing.ts`, instead of dropping them in `src/editor/store.ts`. Undo and redo by the user go on as today (FR-024)
- [ ] T048 [US4] Keep the text, the cursor and the focus of the fields in `src/ui/selection/SizeField.tsx`, `src/ui/selection/OpeningSizeField.tsx`, `src/ui/panel/SettingField.tsx` and `src/ui/canvas/RoomLabel.tsx` (FR-024)

**Checkpoint**: Both can work without waiting for each other.

---

## Phase 7: User Story 5 - Talk about "this wall" (Priority: P2)

**Goal**: The assistant knows what is selected.

**Independent Test**: Select a partition, ask the assistant which one it is and to put a door in it.

### Tests

- [ ] T049 [P] [US5] Extend `tests/editor/assistant.test.ts`: walls, an opening and nothing selected, and the selection after each kind of change
- [ ] T050 [P] [US5] Extend `tests/e2e/assistant.spec.ts` with the three acceptance scenarios

### Implementation

- [ ] T051 [US5] Give the selection with the plan in `src/editor/assistant.ts` and explain it in `src/mcp/wording.ts` (FR-011, FR-021)
- [ ] T052 [US5] Show the advice about "this one" in `src/ui/panel/AssistantPanel.tsx`

**Checkpoint**: Pointing replaces describing.

---

## Phase 8: User Story 6 - Set it up without technical knowledge (Priority: P2)

**Goal**: Anyone with an assistant can add Archi's tools.

**Independent Test**: Give the README to someone who has an assistant and Archi, and time them until the first answer.

### Tests

- [ ] T053 [P] [US6] Write tests in `tests/mcp/package.test.ts`: `dist/archi.mcpb` holds the same program and a description that follows the published manifest, with every tool named, and the program also runs from another folder
- [ ] T054 [P] [US6] Extend `tests/e2e/assistant.spec.ts`: two tools at once with one connected, then the other, all ten ports taken, and another version on either side with both messages

### Implementation

- [ ] T055 [US6] Complete the description for Claude Desktop in `scripts/pack-tools.ts`, with the tools taken from the registry and an icon (FR-026)
- [ ] T056 [P] [US6] Write "Use Archi with an assistant" in `README.md`: ChatGPT first, then Claude Desktop, Claude Code and any other, what the assistant can read and where it may go, and how to remove it (FR-007, FR-026)
- [ ] T057 [US6] Write "First time?" and the messages for another version and for no answer from the tools in `src/ui/panel/AssistantPanel.tsx` and `src/mcp/wording.ts` (FR-026, FR-027)

**Checkpoint**: All stories work.

---

## Phase 9: Polish and final checks

- [ ] T058 [P] Run 10,000 random changes by a user and an assistant in turn in `tests/editor/two-at-work.test.ts`, some of them outdated or during a gesture. Check that nothing is lost, that nothing is applied to a plan its author hadn't seen, that each undo gives the exact plan, and that no lock appears unasked (SC-004, SC-005)
- [ ] T059 [P] Measure in `tests/e2e/speed.spec.ts` a change until it is on screen, and a drag while an assistant tries changes, with 50 walls and 30 openings. Compare with T001 (SC-003, SC-008)
- [ ] T060 [P] Try to connect without approval in `tests/e2e/intruders.spec.ts`: a website, a page without an origin, a program on a port of the tools, one that passes messages on, a code used twice, and a code after the panel has closed (SC-006)
- [ ] T061 [P] Check in `tests/e2e/screen.spec.ts` that no zone moves in any state of the assistant, that everything fits in a window of 760 pixels, works with the keyboard and has a name for screen readers, and that the highlight doesn't move for people who prefer less movement (FR-025)
- [ ] T062 [P] Bring `README.md`, the contracts of this feature and the notes "comes with the MCP feature" in `specs/001-draw-and-reshape/contracts/session.md` and `specs/001-draw-and-reshape/contracts/commands.md` in line with what was built
- [ ] T063 Follow `quickstart.md` on the built files, offline, and record the results in `specs/003-mcp-server/validation.md` (SC-007)
- [ ] T064 (project owner) Decide whether ten conversations may run on their AI account. If so, run the sentence of SC-002 ten times from the starting room, count the good plans, improve the descriptions if fewer than nine, and record it in `specs/003-mcp-server/validation.md`
- [ ] T065 (project owner) Follow "Check by hand" of `quickstart.md` with a real assistant, also in Safari, and note the answer in `specs/003-mcp-server/validation.md`
- [ ] T066 (project owner) Time someone without technical knowledge on SC-001 and note the result in `specs/003-mcp-server/validation.md`

---

## Dependencies & Execution Order

```text
Setup → 🛑 reached → Foundational → US1 → US2 → US3 → 🛑 feel approved
                                                           ├→ US4 ─┐
                                                           ├→ US5 ─┼→ Polish
                                                           └→ US6 ─┘
```

- **Setup** stops twice for the project owner: before the download (T002) and after the first contact (T009).
- **US1** needs the foundation. **US2** needs its connection. **US3** needs changes to show, name and undo.
- After the owner's try, **US4** to **US6** don't need each other. They run in this order because several share files.
- In Phase 1: T001 to T003, then T004 and T005, then T006, T007 and T008. In Phase 2: T014 to T016 together, then T017.
- `src/editor/assistant.ts`, `src/editor/store.ts`, `src/mcp/tools.ts`, `src/ui/panel/AssistantPanel.tsx`, `src/ui/App.tsx`, `src/ui/theme.css` and
  `tests/e2e/assistant.spec.ts` are shared by several tasks. Tasks that touch the same file never run at the same time.

## Parallel Examples

| When | Together |
| --- | --- |
| Foundation | The four test files, then proof, messages and undo |
| US1 | The tests of the door and of the tools, then the panel and the button |
| US2, US4, US5, US6 | Their test files |
| US3 | Its three test tasks, then the highlight and undo by name |
| Final checks | Random changes, intruders, screen and documents. Run the speed test alone |

## Implementation Strategy

1. **First contact**: Setup. Almost nothing is lost if a browser or the assistant refuses.
2. **Smallest version**: add Foundational and US1. An assistant can answer questions about the plan.
3. **Feel approved**: add US2 and US3, then stop for the project owner's try.
4. **Complete**: add US4, US5, US6 and the final checks.

Stop at any checkpoint to try the story alone. Every task ends with `npm run check` and `npm test` passing, apart from the
tests written for a task still to come.
