# Implementation Plan: A Chat in Archi

**Branch**: `004-assistant-chat` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-assistant-chat/spec.md`

## Summary

The user writes in a panel beside the plan, and the Codex that is on their computer answers and changes the plan.

The page can't start a program, so a small application, **Archi Chat**, does. The page opens it with a link, both prove that they know each
other, and it starts Codex with Archi's tools and nothing else. For the plan, this is one more assistant: it connects, asks for approval and
changes things exactly as the assistant feature already allows. That part doesn't change.

What the page adds is the conversation, the panel, and a workspace that makes room for it.

## Decisions for the Project Owner

**Settled on 2026-12-27**: Archi will be open source, and this plan is for the Archi that people download, install and set up themselves. An online version comes later, with
[a specification of its own](#later-an-online-version). So Archi Chat is built on the user's computer, and no signature is paid for now.

| # | Still open | Recommended | Until then |
| --- | --- | --- | --- |
| D1 | How Codex uses the user's ChatGPT plan ([research](research.md#1-may-archi-use-the-users-chatgpt-plan-fr-013)) | "Sign in with ChatGPT" for Archi, which is free for the user and made for open-source local apps. Ask OpenAI to confirm, because a paid online version may follow | Tried in step 1. Development uses Codex's own sign-in, on the owner's computer only. **Nothing is released** |
| D2 | The two new packages ([research](research.md#new-dependencies)) | Yes | None is installed in the product |
| D3 | The licence. Without one, nobody may reuse the code | MIT if anyone may host a paid Archi. AGPL if they then have to publish their changes | Nothing is published |

### Changes that the specification needs

Not made yet. Each needs the owner's approval.

| Where | Today | Proposed |
| --- | --- | --- |
| FR-010 | Archi keeps no passwords or keys | Archi Chat may keep the pass that the AI service gives it after the user has signed in there. Never a password. Only if D1 is answered as recommended |
| SC-005, and story 5 | A first change in under 10 minutes without technical knowledge | Under 20 minutes for someone who can follow a README and paste a command. On another day still under 1 minute, without a terminal |
| FR-026 | Text files of 10 MB each | 200,000 characters for all text files of a message, which is what an agent can read |

## Technical Context

**Language/Version**: TypeScript 7.1. The helper runs on the Node 24 that the user has installed to build Archi

**Primary Dependencies**: Page: nothing new. Helper: `@agentclientprotocol/sdk` 2.16 and `@agentclientprotocol/codex-acp` 2.18, with the `ws`, Zod and MCP server
that are already there. **None is installed before the owner agrees** (D2)

**Storage**: No change to projects. The browser keeps the key of the pairing, and the helper its side of it

**Testing**: Vitest, Playwright in Chrome and Edge with a pretend agent, Oxlint. Codex itself only by hand and with `npm run probe`

**Target Platform**: Chrome and Edge on a Mac. Windows when someone can try it there. The page alone works wherever it does today

**Project Type**: Web page in one file, and a small application that is built and installed on the user's computer

**Performance Goals**: A small change within 15 seconds and a room within 40 (SC-002; the prototype took 9 and 20). Drags within 50 ms with the chat open (SC-009). The chat
is ready for writing at once, whatever the agent does

**Constraints**: One file for Archi, unchanged without the chat (FR-023). This computer only, except the agent's own service. Nothing left running after 5 seconds. Nothing of the
conversation saved

**Scale/Scope**: 1 panel, 1 application, 1 agent, 15 messages

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | The drawing doesn't change, only the room it has |
| II. Shared Project Model | Pass | Pass | One plan, in the page. The helper holds none |
| III. Local MCP Integration | Pass | Pass | The same tools, none added or changed. The other way to connect stays, without the helper |
| IV. Authorization and Edit Integrity | Pass | Pass | The chat has no way of its own to the plan. Approval, permission, checks and undo are those of any assistant |
| V. Project and Tool Compatibility | Pass | Pass | Same version on both sides, or no chat. The project format doesn't change |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | Archi stays one file that needs neither the helper, an account nor the internet. Only the chat does |
| VII. Free by Default | Pass | Pass | The tools lock only when asked. The trials with pictures made no lock |
| VIII. Uninterrupted Dragging | Pass | Pass | Changes wait for the end of a gesture, as today. Nothing in the chat opens a dialog over the plan |
| IX. One Stable Screen | Pass | Pass | The new zone is in the mockup, approved on 2026-12-27. [contracts/editor.md](contracts/editor.md) names the zone of every control |

**Result**: no violation. Only the 3D parts of I and II and the export part of VI don't apply yet.

**Open against the specification, not the constitution**: the three changes above, and FR-013 until D1 is answered. FR-024 is met: installing
once may need a terminal, and using the chat afterwards doesn't.

**Checks the constitution requires**: changes through the chat seen in the editor and undone, one refused; saving and reopening; drags with a real pointer beside the chat; an offline run without
the helper; comparison with the mockup. All are in [quickstart.md](quickstart.md).

## Project Structure

### Documentation (this feature)

```text
specs/004-assistant-chat/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, trials, alternatives, new dependencies
├── data-model.md        # Conversation, items, files, pairing
├── quickstart.md        # How to check that the feature works
├── contracts/
│   ├── chat.md          # Between the page and the helper
│   ├── agent.md         # What an agent gets, and what it doesn't
│   └── editor.md        # Controls and their zones
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

### Source Code (repository root)

New files are marked `+`, changed ones `~`.

```text
src/
├── bridge/
│   ├── chat.ts          + Messages between the page and the helper, ports
│   └── proof.ts         ~ Also for a pairing
├── editor/
│   ├── chat.ts          + State of the conversation, what waits, what is given back
│   ├── chat-link.ts     + The way to the helper: link, knocking, pairing. Replaced by a fake in tests
│   ├── chat-files.ts    + What may be added, and making it ready
│   └── store.ts         ~ Holds the conversation. The view knows the size of the workspace
├── chat/                + The helper. Knows the bridge and the tools, never the editor or the screen
│   ├── main.ts          + One at a time, ends by itself
│   ├── door.ts          + Port, proof, pairing
│   ├── conversation.ts  + One page, one agent, one connection to the plan
│   ├── tools.ts         + Archi's tools, which pass requests on
│   ├── acp.ts           + Speaks to the agent, refuses what isn't Archi's
│   ├── processes.ts     + Ends an agent and all that it has started
│   └── agents/codex.ts  + The only file that knows Codex
├── mcp/door.ts, tools.ts  ~ Used by the helper too. `connect` can be left out
└── ui/
    ├── App.tsx          ~ Workspace and chat side by side
    ├── chat/            + ChatPanel, Edge, Log, Approval, Missing, Writing
    ├── panel/AssistantPanel.tsx  ~ The choice, always
    ├── canvas/useGestures.ts, useView.ts  ~ Workspace in place of window
    └── theme.css        ~

LICENSE                  + D3
app/                     + What Archi Chat needs besides the helper: its link and its icon
scripts/install-chat.ts  + Puts the application together on this computer, or removes it
scripts/probe.ts         + The attempts of SC-006, with the real Codex
vite.chat.config.ts      + package.json, .oxlintrc.json ~

tests/
├── bridge/, editor/     + Messages, conversation, files, link
├── chat/                + Door, limits, ending, with a pretend agent
└── e2e/chat*.spec.ts    + Built page, built helper, pretend agent. speed.spec.ts ~ with the chat open
```

The build adds `dist/archi-chat.mjs`. `npm run install-chat` makes the application from it. `archi.html` stays one file.

**Structure Decision**: One package, now with three programs. Dependencies stay one-way: `chat` → `mcp` → `core` and `bridge`. The page and the helper share only `bridge`, which
Oxlint checks. The prototype is read, not imported. It is deleted at the end, with the owner's agreement.

## Order of Work

1. **The riskiest first**, before anything rests on it, with throwaway code:
   - Archi Chat as an application with its link, started from a page opened from disk, in Chrome and Edge. What the browser asks, and whether it remembers.
   - "Sign in with ChatGPT" with Codex, Archi's tools and an empty settings folder.
   - The owner answers D1 to D3 and approves the changes of the specification with these results. **If neither route is allowed, the feature stops here.**
2. **Foundations**: the workspace in place of the window, without any visible change; messages, conversation and files with a fake link; the pretend agent.
3. **Stories 1 and 3** together: a request, its answer, its change; approval, Stop, and all the limits. The chat isn't used without them. The owner tries it here with Codex.
4. **Story 2**: the choice, and one assistant at a time.
5. **Story 4**: the panel's width, narrow workspaces, keys, screen readers.
6. **Story 6**: pictures and files, then the trial with real photos.
7. **Story 5**: `npm run install-chat`, each missing part, signing in, README, licence.
8. **Final checks**: SC-001 to SC-011, `npm run probe`, quickstart.

Each step ends with all tests passing, a commit and a light tag.

## Risks

| Risk | Answer |
| --- | --- |
| OpenAI doesn't allow it, or changes its mind | D1 before any release. Only `agents/codex.ts` knows how Codex signs in |
| "Sign in with ChatGPT" is a preview, and hasn't been tried | Step 1. Route A stays for development |
| Installing is too hard for people who don't use a terminal | Accepted for this version. They can still connect their assistant's app. A signed application to download can come later without a change in the helper |
| The user updates or removes Node, and Archi Chat doesn't start | It says so, and to run `npm run install-chat` again |
| A new Codex brings a tool that Archi doesn't know | Everything not on Archi's list is off, and the helper refuses the rest. `npm run probe` for each new version |
| The Codex inside the ChatGPT app moves | One list of places, and a message that says what to do |
| Browsers begin to ask before a page from disk reaches this computer | Same risk and same message as in the assistant feature |
| Another page from disk reads the key of the pairing | It only gets Archi's tools for its own plan. Said in the README |
| Placing everything in the workspace breaks earlier screens | A step of its own, with the 375 browser tests and no visible change |
| Something goes on running after a crash | Tests that end each program by force |
| Real photos are harder than the drawings of the trial | Step 6 measures them. SC-011 is the lowest priority, and the chat doesn't depend on it |

## Later: an Online Version

Not part of this plan. Written down so that nothing here gets in its way:

- A free online Archi, to which people connect their own assistant through MCP. Either with the tools of today, which would have to accept the address of the
  site, or through a server that passes requests on, with nothing to install.
- A paid chat inside it, with an AI service that Archi pays for.

What helps later: the page knows its chat only through `chat-link.ts`, and the approval and the checks stay in the page. What stays as it is: the downloaded Archi needs no
account and no server (principle VI).

## Complexity Tracking

No violation to justify.
