---

description: "Tasks for Archi Online"
---

# Tasks: Archi Online

**Input**: Design documents from `/specs/006-online-version/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Included, because the constitution and the quickstart require them. Within a phase, write the tests first and see
them fail. When a new test passes at once, break the code on purpose to see that it can fail.

**Organization**: In the order of "Order of Work" in plan.md. Stories 2 and 3 share a phase, because nobody connects a plan before the
approval and the privacy notice are right.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **(project owner)**: Needs a person, not an agent

"The page" is the online Archi. The look comes from the approved mockup in `design/`, rules 46 to 53. Neither its code nor the trial's is reused.

**End of every phase**: `npm run check`, `npm test` and `npm run test:e2e` pass, the finished tasks are ticked, and the work is
committed with the light tag `006-phase-N`. **Nothing goes online without the owner's yes, each time.**

---

## Phase 1: Setup, with the riskiest step first

**Purpose**: Know that real assistants work with a relay, and what the screen looks like, before anything rests on it.

- [X] T001 Try a throwaway server with real assistants, and take it off the web. Results in `specs/006-online-version/quickstart.md` and `research.md`
- [X] T002 Get the computing under the limit of the free plan. Results in `specs/006-online-version/research.md` section 3
- [X] T003 Draw the online screens in `design/mockup/index.html` and describe them in `design/README.md`
- [X] T004 (project owner) Approve them

**Checkpoint**: Passed on 2026-12-29.

---

## Phase 2: Foundational

**Purpose**: What the page, the relay and the assistant say to each other, and the rules of one connection, with stand-ins. Nothing changes on screen,
and nothing of Cloudflare is needed. Blocks story 2.

### Tests

- [X] T005 [P] Write tests in `tests/bridge/relay.test.ts` for "For the page" and "Number" in `contracts/relay.md`: each message read, unknown and oversized ones refused, another number told apart, place and key, and a fingerprint of the messages and commands that has to change together with the number
- [X] T006 [P] Write tests in `tests/relay/room.test.ts` for "Connection, in the relay" in `data-model.md`: every arrow of the states, one use of a code, wrong keys and passes, coming back, a late answer, the relay forgetting its memory, and nothing kept after the end
- [X] T007 [P] Write tests in `tests/relay/limits.test.ts` for "Limits" in `data-model.md`: at the limit, beyond it, after the time, and one visitor beside another
- [X] T008 [P] Write tests in `tests/relay/tools.test.ts` with a real MCP client for "For assistants" in `contracts/relay.md`: the same tools as today with a key, and each answer of its second table. `tests/mcp/tools.test.ts` stays as it is

### Implementation

- [X] T009 Write the messages, their number, the place and the key in `src/bridge/relay.ts`, with the requests and answers of `src/bridge/messages.ts`
- [X] T010 [P] Write the limits in `src/relay/limits.ts`, with the numbers under "Limits" in `data-model.md`
- [X] T011 Write the rules of one connection in `src/relay/room.ts`: `Connection.state`, `Connection.pass`, `Connection.key`, `Connection.permission`, `Connection.name`, `Connection.unusedUntil` and `Connection.awayUntil` as in `data-model.md`
- [X] T012 Let `src/mcp/tools.ts` and `src/mcp/wording.ts` ask for a key when the way needs one, as in `contracts/relay.md`, without changing a word for the local tools
- [X] T013 Forbid imports between `src/relay` and the page, the chat or the core's insides in `.oxlintrc.json`, and anything of Cloudflare in `room.ts` and `limits.ts`

**Checkpoint**: All earlier tests pass unchanged.

---

## Phase 3: User Story 1 - Draw a home at a web address (Priority: P1) 🎯 MVP

**Goal**: The same Archi in a browser, without an installation, an account or an assistant.

**Independent Test**: Open the built page from a web server on this computer, draw, save, turn the server off and go on.

### Tests

- [X] T014 [P] [US1] Run the browser tests of the editor on the online page too, in `playwright.config.ts`
- [X] T015 [P] [US1] Write `tests/e2e/online.spec.ts` for the scenarios of story 1: headers, a frame of another site, no request after loading (SC-009), no internet, the project's files in both pages (SC-011), a small screen with and without unsaved changes
- [X] T016 [P] [US1] Write `tests/relay/build.test.ts`: nothing of the chat, of Codex or of a program on the user's computer in the online file (FR-007, FR-008), and `archi.html` as before

### Implementation

- [X] T017 [US1] Let `src/editor/store.ts` take its ways to assistants from outside, and choose them in `src/main.tsx` when building
- [X] T018 [US1] Build `dist/online/` with its headers in `vite.online.config.ts` and `package.json`, as in "Headers of the page" in `contracts/hosting.md`
- [X] T019 [US1] Add "About Archi" in `src/ui/About.tsx` and `src/ui/top-bar/ProjectMenu.tsx`, with the version and the source of that version (FR-032)
- [X] T020 [US1] Say what Archi is made for in `src/ui/TooSmall.tsx`, never over a plan with unsaved changes

**Checkpoint**: The page could go online alone. Until the next phase, its Assistant button isn't there.

---

## Phase 4: User Stories 2 and 3 - Connect an assistant, and know what happens to the plan (Priority: P1, P2)

**Goal**: An assistant works on the plan through the relay, and the user knows where the plan goes.

**Independent Test**: With an MCP client that only knows the address, follow the panel, ask for a room and undo it. Then look for traces in the relay.

### Tests

- [X] T021 [P] [US2] Write tests in `tests/editor/relay-link.test.ts` with a fake relay: coming back after 0, 1, 2, 4 and 8 seconds and then every 10, giving up after 2 minutes, no change made twice, a full relay, another number, an answer that is too large
- [X] T022 [P] [US2] Write `tests/e2e/online-assistant.spec.ts` with the built page, the built relay and an MCP client: connect, read, change, refuse, "Look only", undo, a lost way, the relay started again, the relay off (SC-010)
- [X] T023 [P] [US3] Write `tests/e2e/online-traces.spec.ts`: no connection before "Show the code", and no mark of plans, names, requests or codes in what the relay kept or wrote (SC-008)
- [X] T024 [P] [US2] Write `tests/relay/intruders.test.ts`: 100,000 attempts with guessed, old, used and foreign codes and keys, and from other websites (SC-007)
- [X] T025 [P] [US2] Write `tests/relay/worker.test.ts`: addresses, `Origin`, headers about a person never passed on, a call from the Worker of the version before, the count of the day

### Implementation

- [X] T026 (project owner) Agree to add `wrangler` to `package.json`, D2 in `plan.md`
- [X] T027 [US2] Join the rules, the tools and Cloudflare in `src/relay/worker.ts` and `wrangler.jsonc`: the Worker only finds the place, the Durable Object does the work, as in `research.md` section 3
- [X] T028 [US2] Stop shortly before the end of the host's day, and tell assistants and the page when it goes on, in `src/relay/worker.ts`
- [X] T029 [US2] Reach the relay from the page in `src/editor/relay-link.ts`, and show an interruption in `src/editor/link.ts` and `src/editor/assistant.ts`. Set zod to `jitless` in `src/main.tsx`, because the headers forbid what it tries otherwise: `trouble` and `isInterrupted` as in "Connection, in the page" in `data-model.md`
- [X] T030 [US2] Show the two steps, the trouble and the interruption in `src/ui/panel/AssistantPanel.tsx`, `src/ui/panel/assistants.ts` and `src/ui/top-bar/AssistantButton.tsx`, as in `contracts/editor.md`
- [X] T031 [US3] Say in the approval, in `src/ui/panel/AssistantPanel.tsx`, where the plan goes
- [X] T032 [US3] Write the online part of `PRIVACY.md` and serve it at `/privacy`, with its links in `src/ui/About.tsx` and `src/ui/TooSmall.tsx`, after checking how long the host can restore deleted state
- [x] T033 (project owner) Check the steps for Claude, ChatGPT and Mistral in `src/ui/panel/assistants.ts` against their settings

**Checkpoint**: 🛑 The owner has tried it on their computer.

---

## Phase 5: User Story 4 - Keep everything on one's own computer (Priority: P2)

**Goal**: The downloaded Archi works as before, and the online one says so.

**Independent Test**: Turn off the internet, connect a test assistant with the local tools, and change the plan.

- [X] T034 [P] [US4] Check in `tests/e2e/assistant-setup.spec.ts` that the downloaded page never looks for the relay, and run all its tests without the internet (SC-012)
- [X] T035 [US4] Say in `README.md` how to get the downloaded Archi, and lead to it from "Rather without a server?" in `src/ui/panel/AssistantPanel.tsx`

---

## Phase 6: User Story 5 - Get the source, or host it oneself (Priority: P3)

**Goal**: Page and relay on any computer, without Cloudflare.

**Independent Test**: Follow only the README on another folder of this computer.

- [X] T036 [US5] Write in `README.md` how to host page and relay with `workerd`, and which duties come with it
- [X] T037 [US5] Follow it with a clean copy, and note what happens in `specs/006-online-version/validation.md`

---

## Phase 7: Final checks

- [x] T038 [P] Measure 200 plans with one request a minute each, and 50 walls, in `tests/relay/load.test.ts` (SC-005, SC-006), and correct the limits in `data-model.md`
- [x] T039 [P] Compare the built page with the mockup, with the keyboard and a screen reader, in Chrome, Edge and WebKit
- [x] T040 Review the whole change for security, and record SC-001 to SC-012 in `specs/006-online-version/validation.md`
- [x] T041 (project owner) Agree to a test address, then do "Check by hand" in `quickstart.md` there

---

## Phase 8: Release

- [ ] T042 (project owner) Settle the web address, the public source and the publisher, D3 to D5 in `plan.md`
- [x] T043 Put the address of the source in `NOTICE` and as `repository` in `package.json`, which gives the links in `src/ui/About.tsx` and `src/ui/TooSmall.tsx`. Add "Archi for my own computer" there
- [ ] T044 (project owner) Let people try it, "Check with people" in `quickstart.md`
- [x] T045 (project owner) Say yes to going online. Then "Going online" and "Back" in `contracts/hosting.md`

---

## Dependencies

```text
Phase 1 ──▶ Phase 2 ──▶ Phase 4 (US2, US3) ──▶ Phase 5 (US4) ──▶ Phase 6 (US5) ──▶ Phase 7 ──▶ Phase 8
        └─▶ Phase 3 (US1) ──┘
```

- Phase 3 doesn't need phase 2. Phase 4 needs both.
- T026 blocks T022, T023, T025 and T027. T033 blocks T041.

## Working in Parallel

- **Phase 2**: T005 to T008 together. T010 beside T009, then T011 and T012, which need T009.
- **Phase 3**: T014 to T016 together. T019 and T020 after T017.
- **Phase 4**: the tests together. Then the relay (T027, T028) beside the page (T029 to T031).

## Strategy

The first version to try is the end of phase 3: a page that draws. The first one worth showing is the end of phase 4. Nothing is released before T045.
