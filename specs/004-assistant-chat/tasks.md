---

description: "Tasks for a chat in Archi"
---

# Tasks: A Chat in Archi

**Input**: Design documents from `/specs/004-assistant-chat/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see
them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: In the order of "Order of Work" in plan.md. Stories 1 and 3 share a phase, because the chat isn't used without its limits.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"The page" is Archi. "The helper" is Archi Chat. The look comes from the approved mockup in `design/`, rules 25 to 36. Its code isn't reused,
and neither is the prototype's.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is
committed with the light tag `004-phase-N`.

---

## Phase 1: Setup, with the riskiest step first

**Purpose**: Know that a page can start the helper and that Codex works with "Sign in with ChatGPT", before anything rests on it.

- [X] T001 Try Archi Chat as an application with its link, from a page opened from disk in Chrome, with throwaway code. Results in `specs/004-assistant-chat/research.md` section 2
- [X] T002 Try "Sign in with ChatGPT" with Codex, Archi's tools and an empty settings folder. Results in `specs/004-assistant-chat/research.md` section 1
- [X] T003 (project owner) Agree to the sign-in and to the two packages, D1 and D2 in `specs/004-assistant-chat/plan.md`
- [X] T004 Run all tests on the unchanged code and record their number and the drag times of `tests/e2e/speed.spec.ts` in `specs/004-assistant-chat/validation.md`
- [ ] T005 (project owner) Try the link in Edge, and the box "always allow" in Chrome. Note the answers in `specs/004-assistant-chat/validation.md`

**Checkpoint**: Passed for Chrome. T005 doesn't block the next phases.

---

## Phase 2: Foundational

**Purpose**: The workspace in place of the window, messages, conversation and files, with a fake link. Nothing new on screen. Blocks every story.

### Tests

- [X] T006 [P] Write tests in `tests/bridge/chat.test.ts` for "Messages" in `contracts/chat.md`: each message read, unknown and oversized ones refused, and the size limits before and after the proof
- [X] T007 [P] Extend `tests/bridge/proof.test.ts` for "Proof and pairing" in `contracts/chat.md`: a proof made for the chat isn't one for the plan's connection, nor the reverse
- [X] T008 [P] Write tests in `tests/editor/chat.test.ts` with `tests/editor/fake-chat-link.ts` for "Conversation" and "Item" in `data-model.md`: every arrow of the states, messages waiting before the agent is ready, text and files given back after a failure, a new empty conversation, one assistant at a time
- [X] T009 [P] Write tests in `tests/editor/chat-files.test.ts` for "File" in `data-model.md`: each kind accepted, the others refused with their reason, and each limit
- [X] T010 [P] Extend `tests/editor/view.test.ts` and `tests/e2e/view.spec.ts`: a fitted plan is fitted again when the workspace changes size, another view keeps its zoom and its top left corner

### Implementation

- [X] T011 [P] Write the messages, the ports 47120 to 47124 and the limits in `src/bridge/chat.ts`, as in `contracts/chat.md`
- [X] T012 [P] Let `src/bridge/proof.ts` prove the key of a pairing, with `archi-chat` in place of `archi`
- [X] T013 Write the state of the conversation in `src/editor/chat.ts`, with the name of the agent as in `data-model.md` `Conversation.agent`, and `Conversation.state`, `Conversation.missing`, `Conversation.waiting` and `Conversation.draft` from there. Hold it in `src/editor/store.ts`
- [X] T014 [P] Accept and refuse files in `src/editor/chat-files.ts`: `File.name`, `File.kind` and `File.data` as in `data-model.md`, and the number and sizes under its table. Drawing pictures again needs the browser, and comes with T049
- [X] T015 Place everything in the workspace in place of the window, in `src/ui/App.tsx`, `src/ui/canvas/useGestures.ts`, `src/ui/canvas/useView.ts`, `src/ui/selection/` and `src/ui/theme.css`, without moving anything by a pixel

**Checkpoint**: All earlier tests pass unchanged.

---

## Phase 3: User Stories 1 and 3 - Ask next to the plan, and stay in control (Priority: P1) 🎯 MVP

**Goal**: A request in the chat changes the plan, and the agent can touch nothing else.

**Independent Test**: Ask for a bathroom from the starting room and undo once. Then ask the agent to list a folder, create a file and open a web page, and look for
any trace.

- [X] T016 Add the pairing and the buttons of the missing card to the chat in `design/mockup/index.html` and `design/README.md`, as in `contracts/editor.md`
- [X] T017 (project owner) Approve that change of `design/mockup/index.html`
- [X] T018 Add the two packages of `research.md`, "New dependencies", in exactly those versions to `package.json`, and look at what else `package-lock.json` brings in

### Tests

- [X] T019 [P] [US1] Write a pretend agent that speaks ACP in `tests/chat/pretend-agent.ts`: answers, calls Archi's tools, asks for permissions, hangs, crashes
- [X] T020 [P] [US3] Write tests in `tests/chat/door.test.ts` for "The door" and "Proof and pairing" in `contracts/chat.md`: websites, wrong proofs, other versions, a flood of questions, too many connections
- [X] T021 [P] [US3] Write tests in `tests/chat/limits.test.ts`, `conversation.test.ts` and `codex.test.ts` for `contracts/agent.md`: only Archi's tools, every other permission refused, unknown features off, no keys in the environment, no start when the agent can't list its features
- [X] T022 [P] [US3] Write tests in `tests/chat/ending.test.ts`: nothing runs 5 seconds after closing, or after the page, the helper or the agent is ended by force
- [X] T023 [P] [US1] Write tests in `tests/chat/sign-in.test.ts` with a pretend OpenAI: state, identity, permission for the plan, renewal, sign-out, and the file that only the user can read
- [X] T024 [P] [US1] Write `tests/e2e/chat.spec.ts` for the scenarios of story 1, and `tests/e2e/chat-control.spec.ts` for those of story 3, with the built page and the built helper

### Implementation

- [X] T025 [US3] Open the helper's door and pair in `src/chat/door.ts`, keeping `Pairing` as in `data-model.md`, and ask in a window of the system
- [X] T026 [US3] End an agent and all that it started in `src/chat/processes.ts`
- [X] T027 [US1] Let the helper use `src/mcp/door.ts` and `src/mcp/tools.ts`, without `connect`, and pass requests on in `src/chat/tools.ts`
- [X] T028 [US1] Speak ACP and refuse what isn't Archi's in `src/chat/acp.ts`
- [X] T029 [US3] Find, limit and start Codex in `src/chat/agents/codex.ts`, with a settings folder of its own whose `config.toml` is written before the first start
- [X] T030 [US1] Sign in with ChatGPT, keep, renew and delete the pass in `src/chat/agents/chatgpt-sign-in.ts`, as in "Pass of the agent's service" in `data-model.md`
- [X] T031 [US1] Try early, with throwaway code, that a conversation goes on after the pass is renewed and Codex started again. Record it in `specs/004-assistant-chat/research.md` section 1
- [X] T032 [US1] Join page, agent and plan in `src/chat/conversation.ts` and `src/chat/main.ts`, one helper at a time, ending by itself
- [X] T033 [US1] Build `dist/archi-chat.mjs` with `vite.chat.config.ts`, and forbid imports between `src/chat` and `src/editor` or `src/ui` in `.oxlintrc.json`
- [X] T034 [US1] Reach the helper from the page in `src/editor/chat-link.ts`: knock, open the link, wait 10 seconds, pair, prove
- [X] T035 [US1] Show the conversation, writing and Stop in `src/ui/chat/ChatPanel.tsx`, `Log.tsx` and `Writing.tsx`
- [X] T036 [US3] Show the pairing and the approval in `src/ui/chat/Approval.tsx`
- [X] T037 [US3] Write the 20 attempts of SC-006 in `scripts/probe.ts`
- [X] T038 (project owner) Use the chat with Codex, and note what happens in `specs/004-assistant-chat/validation.md`

**Checkpoint**: 🛑 The owner has tried it.

---

## Phase 4: User Story 2 - Choose where to talk (Priority: P1)

**Goal**: Two clear choices, and one assistant at a time.

**Independent Test**: Show the panel to someone who has never seen it, and ask what each choice does and needs.

- [X] T039 [P] [US2] Write `tests/e2e/chat-choice.spec.ts` for the scenarios of story 2, and that the page makes no request before the choice (FR-023)
- [X] T040 [US2] Offer both ways in `src/ui/panel/AssistantPanel.tsx`, with a way back, as in the mockup
- [X] T041 [US2] End the other assistant in `src/editor/assistant.ts` and `src/editor/chat.ts` when one starts, and say so

---

## Phase 5: User Story 4 - Keep room for the plan (Priority: P2)

**Goal**: A panel that never covers the plan.

**Independent Test**: Resize the chat to both limits, and drag a wall at each.

- [X] T042 [P] [US4] Write `tests/e2e/chat-room.spec.ts` for the scenarios of story 4 at 760, 900, 1,024 and 1,440 pixels, with the mouse and the keyboard
- [X] T043 [P] [US4] Measure drags with the chat open in `tests/e2e/speed.spec.ts` (SC-009)
- [X] T044 [US4] Change the width in `src/ui/chat/Edge.tsx`, with the limits of `contracts/editor.md`
- [X] T045 [US4] Make the bars compact in a narrow workspace in `src/ui/theme.css`
- [X] T046 [US4] Handle focus, keys and what a screen reader reads in `src/ui/chat/`, as in `contracts/editor.md`

---

## Phase 6: User Story 6 - Show a picture or a file (Priority: P3)

**Goal**: A sketch in place of many messages.

**Independent Test**: Add a photo of a drawn plan and ask for it, then a list of rooms as text.

- [X] T047 [P] [US6] Write `tests/e2e/chat-files.spec.ts` for the scenarios of story 6: picked, dropped, pasted, removed, refused, given back
- [X] T048 [US6] Show and add files in `src/ui/chat/Writing.tsx` and `Log.tsx`, and ignore a file dropped anywhere else in `src/ui/App.tsx`
- [X] T049 [US6] Draw pictures again, smaller and without their hidden data, in `src/editor/chat-files.ts` (`File.data` in `data-model.md`)
- [X] T050 [US6] Pass files to the agent as content, never as a place, in `src/chat/acp.ts`, and add orders in a picture and in a file to `scripts/probe.ts`
- [ ] T051 (project owner) Try ten photos of hand-drawn plans (SC-011), and note the results in `specs/004-assistant-chat/validation.md`

---

## Phase 7: User Story 5 - Get it ready once (Priority: P2)

**Goal**: One command to install, and none afterwards.

**Independent Test**: Give the README to someone with an account, with a clock, on two days.

- [X] T052 [P] [US5] Write `tests/chat/install.test.ts` and `tests/e2e/chat-setup.spec.ts`: installing, removing, each missing part and the way on from it
- [X] T053 [US5] Make, install and remove the application in `scripts/install-chat.ts` and `app/`, and add `npm run install-chat` to `package.json`
- [X] T054 [US5] Show what is missing in `src/ui/chat/Missing.tsx`
- [X] T055 [US5] Explain the chat, its limits and its removal in `README.md`
- [ ] T056 (project owner) Choose the licence (D3). Then add `LICENSE` before publishing. AGPL was chosen on 2026-12-28, and nothing has to be asked of OpenAI (D1). `LICENSE` was added the same day, as `AGPL-3.0-only`. The copyright is Nicolas Bloyet's (`NOTICE`), and the build puts all licences into the built files (`scripts/notices.ts`). Still to do before publishing: where people find the source, in `NOTICE`, and what [research.md](research.md), section 1, still lists for OpenAI's rules. The privacy notice, the disclaimer and the words of the button were done on 2026-12-29
- [ ] T057 (project owner) Time a first and a second use (SC-005), and note them in `specs/004-assistant-chat/validation.md`

---

## Phase 8: Polish and final checks

- [x] T058 Compare the screen with `design/mockup/index.html`, and correct what differs
- [x] T059 (project owner) Agree to and run `npm run probe` and the checks of SC-002 and SC-003, which use the owner's plan. The probe and both checks passed on 2026-12-28, see validation.md
- [ ] T060 (project owner) Ask five people about the two choices (SC-004)
- [ ] T061 Go through `specs/004-assistant-chat/quickstart.md`, and record it in `specs/004-assistant-chat/validation.md`. Done as far as the tests go. The steps with the real Codex wait for the project owner
- [x] T062 (project owner) Agree to delete `prototype/acp-chat`. Deleted on 2026-12-28, with the `startChat` of `App` that only it used

---

## Dependencies

```text
Phase 1 ──▶ Phase 2 ──▶ Phase 3 (US1, US3) ──▶ Phase 4 (US2) ──▶ Phase 5 (US4) ──▶ Phase 6 (US6) ──▶ Phase 7 (US5) ──▶ Phase 8
```

- US2, US4, US5 and US6 each need only phase 3. They are in this order because they change the same panel.
- T017 blocks T035 and T036. The helper (T019 to T033) doesn't wait for it.
- T031 comes right after T030: if it fails, `src/chat/conversation.ts` has to tell the agent again what was said.

## Working in Parallel

- **Phase 2**: T006 to T010 together, then T011, T012 and T014 together. T013 needs T011.
- **Phase 3**: T019 to T024 together. Then the helper (T025 to T033) beside the page (T034 to T036).
- **Later phases**: the tests of a phase beside the first implementation task.

## Strategy

The first version to try is the end of phase 3: a chat that works and is safe, started by hand. Every later phase adds one thing and leaves the earlier ones working.
Nothing is released before T056.
