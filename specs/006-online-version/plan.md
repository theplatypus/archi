# Implementation Plan: Archi Online

**Branch**: `006-online-version` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-online-version/spec.md`

## Summary

The same source gives a second page, for the web. It has no chat. When the user asks to connect an assistant, it opens one connection to a **relay**, a small server that gives assistants
the tools of today and passes their requests to that page. The page checks, asks for approval and changes the plan as it already does.

An assistant finds the page with the code, once, and then uses a **key** that it passes with each call, because assistants no longer keep a session.

Everything rests on what Claude, ChatGPT and Mistral's assistant really do. So a trial comes first.

## Decisions for the Project Owner

| # | Question | Proposal | Needed for |
| --- | --- | --- | --- |
| D1 | Who hosts the page and the relay ([research](research.md#3-where-it-runs-fr-022-fr-031-fr-035-to-fr-037)) | Cloudflare Workers, free plan, with the connections kept in the European Union. The owner creates the account and signs in | The trial |
| D2 | One new package, for development only ([research](research.md#new-dependencies)) | `wrangler`, about 230 MB with what it brings. Agreed on 2026-12-29 for the trial, where it is installed outside the repository | The trial |
| D3 | The web address | The free one of Cloudflare for the trial. An address of the owner's own before the release. **Decided on 2026-12-29**: the free one for the release too, as GitHub Pages only hands out files and can't run the relay. Later an address of their own beside it, and the free one goes on working for those who have added it | The release |
| D4 | Making the source public, with its address in `NOTICE` | On GitHub, only the branch `main` and no tags. **Decided on 2026-12-29**: <https://github.com/theplatypus/archi> | The release |
| D5 | Who is named as the publisher, and what the law of their country asks for | To be checked by the owner. This plan gives no legal advice | The release |

## Technical Context

**Language/Version**: TypeScript 7.1. The relay runs in `workerd`, the program behind Cloudflare Workers

**Primary Dependencies**: Page: nothing new. Relay: the MCP server package and Zod that are already there. Development: `wrangler` (D2)

**Storage**: No plan anywhere but in the page. For each connection the relay keeps, until it ends, two hashes, the permission and the state

**Testing**: Vitest for the rules of a connection. Playwright in Chrome, Edge and WebKit with the built page and the built relay on this computer, and an MCP client in the role of the assistant. Real
assistants only by hand

**Target Platform**: Chrome, Edge and Safari on a computer. The relay on Cloudflare, or on any computer with `workerd`

**Project Type**: Web page and a small server, beside the downloaded page and its local programs

**Performance Goals**: 95 of 100 changes visible within 1 second, with 200 plans connected (SC-005, SC-006). First visitor can draw within 3 seconds (SC-002)

**Constraints**: At most 10 ms of computing for a call in the Worker, so the work is done in the Durable Object. An answer within 25 seconds, and 40 for `connect`. No contents in logs. The downloaded page unchanged

**Scale/Scope**: 1 more build, 1 server, 24 tools as today, 10 messages, 2 changed parts of the screen

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | The same editor |
| II. Shared Project Model | Pass | Pass | One plan, in the page. The relay holds none |
| III. Local MCP Integration | Pass | Pass | The local tools stay as they are, without the internet. The relay is a second way, for the online page only |
| IV. Authorization and Edit Integrity | Pass | Pass | Approval, permission, checks and undo stay in the page, in `assistant.ts`, for both ways |
| V. Project and Tool Compatibility | Pass | Pass | No code for older pages: another number leads to a reload. Files don't change |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | The downloaded Archi needs neither the internet nor the relay. Online, files stay on the user's computer |
| VII. Free by Default | Pass | Pass | No command changes |
| VIII. Uninterrupted Dragging | Pass | Pass | A change waits for the end of a gesture, as today |
| IX. One Stable Screen | Pass | Pass, with the mockup to be approved | No new zone. [contracts/editor.md](contracts/editor.md) names the zone of each control. The mockup comes before the screen |

**Result**: no violation. Only the 3D parts of I and II and the export part of VI don't apply yet.

**Checks the constitution requires**: an accepted and a refused call from an MCP client through the relay, seen in the editor and undone; saving and reopening; real pointer gestures on the online page; an offline run of the
downloaded one; comparison with the mockup. All are in [quickstart.md](quickstart.md).

## Project Structure

### Documentation (this feature)

```text
specs/006-online-version/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, what was tried, new dependency
├── data-model.md        # Connection, place, key, states
├── quickstart.md        # The trial, and how to check that the feature works
├── contracts/
│   ├── relay.md         # Between the page, the relay and the assistant
│   ├── hosting.md       # Addresses, headers, limits, logs, going online and back
│   └── editor.md        # Controls and their zones
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

### Source Code (repository root)

New files are marked `+`, changed ones `~`.

```text
src/
├── bridge/
│   ├── messages.ts      ~ Requests and answers can be used by relay.ts. The rest stays
│   └── relay.ts         + Messages between the page and the relay, their number, place of a code
├── editor/
│   ├── link.ts          ~ A connection can be interrupted and come back
│   ├── relay-link.ts    + The way to the relay: opens, comes back, gives up
│   ├── assistant.ts     ~ Shows an interruption
│   ├── downloaded.ts    + The ways of the downloaded page: programs on the user's computer
│   └── store.ts         ~ Takes its ways from outside, so that the online page has no chat
├── mcp/
│   ├── tools.ts         ~ With a key, when the way needs one
│   └── wording.ts       ~ The same, for assistants that come through the relay
├── relay/               + Knows the bridge and the tools, never the page
│   ├── room.ts          + The rules of one connection. Knows nothing of Cloudflare
│   ├── limits.ts        + How much and how often
│   └── worker.ts        + The thin layer for Workers: addresses, Durable Object, sockets
├── ui/
│   ├── panel/AssistantPanel.tsx  ~ Two steps online
│   ├── panel/assistants.ts       + The steps for each assistant
│   ├── top-bar/ProjectMenu.tsx   ~ About Archi
│   ├── About.tsx        + Version, licence, source, privacy notice
│   └── TooSmall.tsx     + What Archi is made for
├── online.ts            + Which of the two pages this is, fixed at build time
└── main.tsx             ~ Chooses the ways

vite.online.config.ts    + Page for the web
scripts/online.ts        + Its headers, and the address of its source
wrangler.jsonc           + What goes online. No secret in it
PRIVACY.md, README.md    ~ The online Archi, and hosting it elsewhere
.oxlintrc.json, playwright.config.ts, package.json  ~

tests/
├── relay/               + Rules of a connection, limits, the number of the messages
└── e2e/online*.spec.ts  + Built page and built relay
```

The build adds `dist/online/`, with the page, its headers and the relay. `archi.html`, `archi-mcp.mjs`, `archi.mcpb` and `archi-chat.mjs` stay as they are.

**Structure Decision**: One package, with one more program. `relay` → `mcp` → `core` and `bridge`. The page and the relay share only `bridge`. Oxlint checks both, and that `room.ts` and
`limits.ts` import nothing of Cloudflare.

## Order of Work

1. **The trial**, with throwaway code and a made-up plan: a small server on a public address, tried by the owner with the real Claude, ChatGPT and Mistral's assistant.
   What it has to answer, and what stops the work, is in [quickstart.md](quickstart.md#the-trial). It is taken off the web at the end.
2. **The mockup**: the two steps, the interruption, About, and the small screen. The owner approves it.
3. **Foundations**: messages, place and key, the rules of a connection, the tools with a key, all with fakes. Nothing changes on screen, and all earlier tests pass.
4. **Story 1**: the online page without assistants, with its headers, on this computer. It could go online alone.
5. **Stories 2 and 3** together: the relay, the panel, approval, coming back, limits, no traces, the privacy notice. Nobody connects a plan before the notice is right.
6. **Story 4**: the downloaded Archi is checked again without the internet, and the online page says where to get it.
7. **Story 5**: hosting it elsewhere, tried with only the README.
8. **Final checks**: SC-001 to SC-012, on this computer and then at a test address.
9. **The release**, once D3 to D5 are settled and the owner says so.

Steps 1 and 2 don't depend on each other. Each step ends with all tests passing, a commit and a light tag. Nothing goes online without the owner's yes, each time.

## Where Each Requirement Is Met

| Requirements | Step | Described in |
| --- | --- | --- |
| FR-001 to FR-006, FR-029, FR-032 to FR-034: the page | 4 | [research.md](research.md#7-the-page-online-fr-002-fr-007-fr-008-fr-020-fr-033), [hosting.md](contracts/hosting.md) |
| FR-007, FR-008: no chat, nothing on the user's computer | 4 | [research.md](research.md#7-the-page-online-fr-002-fr-007-fr-008-fr-020-fr-033) |
| FR-009 to FR-017, FR-021: connecting | 3, 5 | [relay.md](contracts/relay.md), [data-model.md](data-model.md) |
| FR-018 to FR-020, FR-022 to FR-025: the relay | 3, 5 | [relay.md](contracts/relay.md), [hosting.md](contracts/hosting.md) |
| FR-026 to FR-028: the downloaded Archi | 3, 6 | [research.md](research.md#2-what-the-relay-is-made-of-fr-018-fr-027), [editor.md](contracts/editor.md) |
| FR-030, FR-031: approval and privacy notice | 5 | [editor.md](contracts/editor.md), [hosting.md](contracts/hosting.md) |
| FR-035 to FR-037: going online, back, elsewhere | 7, 8 | [hosting.md](contracts/hosting.md) |
| FR-038: the screen | 2 | [editor.md](contracts/editor.md) |

## Risks

| Risk | Answer |
| --- | --- |
| An assistant asks for a sign-in, or loses the key | Step 1 shows it. For a sign-in, the owner decides before anything is built, as the specification says |
| Personal ChatGPT plans don't allow an own address | The panel says so and names the downloaded Archi. SC-004 needs Claude and one other |
| An assistant asks its user to confirm every change | That is its own rule. The panel says where to allow Archi's tools for good, when there is such a place |
| A sentence with a code looks like a trick to the assistant | Tried in step 1, with other words if needed |
| Computing takes more than 10 ms at Cloudflare | Solved in the trial: the Durable Object does the work, and the Worker in front takes at most 5 ms ([research](research.md#3-where-it-runs-fr-022-fr-031-fr-035-to-fr-037)) |
| Old and new parts of the relay meet for some minutes after an update | What the Worker and the Durable Object say to each other can only be extended. Anything unknown is answered with "try again shortly", and tested |
| Assistants call the host's limit a short wait | The relay counts its calls, stops shortly before, and says that assistants are back after midnight UTC and that drawing goes on. The panel says it too |
| Someone uses up a day's requests on purpose | Assistants stop until midnight UTC, drawing goes on, no bill. Then a paid plan with a limit, if it happens |
| Someone's plan is reached by a stranger | Key, approval, one use of each code, and the attempts of SC-007 before the release |
| A stranger gives a user a code for the stranger's own plan | The user's assistant then sees that plan and not the user's. Names in it are never instructions, which the tools already say |
| The relay's maker could read plans as they pass | Said in the approval and in the notice. The downloaded Archi does without it |
| A new version cuts connections | They come back within 2 minutes, or the page asks to reload |
| Two ways to assistants drift apart | One description of the tools, one place that allows and refuses, and the same browser tests for both ways |
| The law asks for more than expected | D5, before the release and not after |

## Complexity Tracking

No violation to justify.
