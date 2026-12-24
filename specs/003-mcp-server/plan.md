# Implementation Plan: MCP Server

**Branch**: `003-mcp-server` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-mcp-server/spec.md`

## Summary

An assistant on the user's computer reads and changes the plan that is open in Archi, with the user's approval and under
the user's eyes.

The page keeps the only plan and the only history. The assistant starts a small program, **the tools**, which speaks MCP on one
side and waits for the Archi page on the other. The page connects to it, both prove that they know a code that the user has
carried from one to the other, and the user approves. From then on, the tools pass requests to the page, which checks the
permission and runs them on the same session as the screen.

The tools are generated from the command registry. In the core, only undo learns to answer an agent.

## Technical Context

**Language/Version**: TypeScript 7.1. The tools run on Node 20 or later, and are developed with Node 24

**Primary Dependencies**: Page: unchanged, nothing new. Tools: `@modelcontextprotocol/server` 2.6 and `ws` 8.23, with the Zod that is
already there. Tests: `@modelcontextprotocol/client` 2.6. Build: `fflate` 0.8. All are listed with their reasons in
[research.md](research.md#new-dependencies), and **none is installed before the project owner agrees**

**Storage**: Nothing new. The project format stays at version 2

**Testing**: Vitest with fast-check, Playwright in Chrome and Edge with a real MCP client, Oxlint

**Target Platform**: Chrome and Edge on a computer, with an assistant that runs local MCP servers. Safari and Firefox are checked by hand

**Project Type**: Web page in one file, and a local program in one file

**Performance Goals**: A change is on screen within 500 ms with 50 walls and 30 openings (SC-003). Dragging stays within 50 ms while an
assistant works (SC-008). In the trials, connecting took under 40 ms and reading such a plan 19 ms

**Constraints**: This computer only. No internet, no account. Nothing is tried before the user opens the panel. No new zone on screen

**Scale/Scope**: 20 tools, of which 16 generated. 8 messages, 1 panel, 1 button

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | Nothing changes in the drawing, except a highlight in Archi's own colours |
| II. Shared Project Model | Pass | Pass | One plan, in the page. The tools hold no copy. Millimetres, as stated in every description |
| III. Local MCP Integration | **Delivered here** | Pass | Local program, no internet. Tools can be discovered and document inputs, results and effects. Archi works without them |
| IV. Authorization and Edit Integrity | Pass | Pass | Same commands, session and undo. The page checks approval and permission for every request. A refused change changes nothing |
| V. Project and Tool Compatibility | Pass | Pass | Same version on both sides, or no connection. No compatibility code. The project format doesn't change |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | Still one file for Archi. The connection stays on `127.0.0.1` |
| VII. Free by Default | Pass | Pass | Only the lock command locks, as a step of its own. The assistant is told to use it only when asked |
| VIII. Uninterrupted Dragging | Pass | Pass | A change waits for the end of a gesture, and never opens a dialog |
| IX. One Stable Screen | Pass | Pass | Mockup updated and approved first. [contracts/editor.md](contracts/editor.md) names the zone of every control. The button never changes width |

**Result**: no violation. Only the 3D parts of I and II and the export part of VI don't apply yet.

**Checks the constitution requires**: for every write tool, an accepted and a refused call from an MCP client, the change in the editor and
its undo; saving and reopening; an offline run with a local MCP call; comparison with the mockup. All are in
[quickstart.md](quickstart.md), and all but the comparison are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/003-mcp-server/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, measurements, alternatives, new dependencies
├── data-model.md        # Connection, version, change, what waits and what is highlighted
├── quickstart.md        # How to check that the feature works
├── contracts/
│   ├── tools.md         # What the assistant sees
│   ├── bridge.md        # Messages and proof between the page and the tools
│   ├── session.md       # What changes in the session
│   └── editor.md        # Controls and their zones
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

### Source Code (repository root)

New files are marked `+`, changed ones `~`.

```text
src/
├── bridge/              + Shared by the page and the tools. No browser, no Node
│   ├── messages.ts      + Schemas of the messages, ports, version
│   └── proof.ts         + Code, random numbers, proof
├── core/
│   ├── session/session.ts, history.ts   ~ Undo asked for by an agent
│   └── index.ts         ~
├── editor/
│   ├── assistant.ts     + State of the connection, permission, waiting, running requests
│   ├── link.ts          + The way to the tools: knocking and the WebSocket. Replaced by a fake in tests, like files
│   ├── changes.ts       + What a step has changed, for the highlight
│   ├── carry-on.ts      + What the user is typing or aiming at, on the new plan
│   ├── modes.ts, openings.ts, drawing.ts  ~ Typing and tools go on when the plan changes
│   └── store.ts         ~ Assistant panel, news, following the session without closing fields
├── mcp/                 + The tools. Knows the core and the bridge, never the editor or the screen
│   ├── main.ts          + Starts both sides
│   ├── tools.ts         + Tools from the registry, and the four others
│   ├── door.ts          + Port, web requests, WebSocket, proof
│   └── wording.ts       + Instructions, errors
└── ui/
    ├── top-bar/AssistantButton.tsx  +
    ├── top-bar/TopBar.tsx, ProjectMenu.tsx  ~ Named undo and redo, menu entry
    ├── panel/AssistantPanel.tsx     +
    ├── canvas/News.tsx, Fresh.tsx   + Message and highlight
    └── App.tsx, Icon.tsx, theme.css ~

scripts/pack-tools.ts    + Description for Claude Desktop, and the .mcpb
design/icon.svg, icon.png  + Its icon
vite.config.ts, vite.tools.config.ts +, package.json, .oxlintrc.json  ~

tests/
├── bridge/  messages, proof
├── core/    undo by an agent
├── editor/  assistant (with a fake link), changes, typing while the plan changes, random edits by two (two-at-work)
├── mcp/     tools and door, with a real client and without a browser
└── e2e/     assistant*.spec.ts: built page, built tools, real client. speed.spec.ts with an assistant at work
```

The build gives `dist/archi.html`, `dist/archi-mcp.mjs` and `dist/archi.mcpb`.

**Structure Decision**: One package, with two programs that share the core. Dependencies stay one-way: `ui` → `editor` → `core` and `bridge`, `mcp` →
`core` and `bridge`. Neither side can import the other, which Oxlint checks. The page decides everything, so what is
allowed is written and tested in one place, `src/editor/assistant.ts`.

## Order of Work

1. **Setup and the riskiest step first**: after the owner's agreement on the packages, tools that only open their door, built as their two
   files, and a small test page that looks for them. The owner adds them to an assistant, and opens the page from disk in their
   browsers, before anything rests on it.
2. **Foundations**: messages and proof, undo by an agent, the assistant's requests in the editor with a fake link.
3. **Story 1**: connect, approve, read, disconnect.
4. **Story 2**: changes, trying, refusals.
5. **Story 3**: highlight, message, named undo, "Look only", undo by the assistant. The project owner tries stories 1 to 3 here with a real
   assistant.
6. **Story 4**: changes during gestures and typing.
7. **Story 5**: the selection.
8. **Story 6**: README, first-time help, two assistants at once.
9. **Final checks**: 10,000 random changes by two, speed, attempts to connect without approval, quickstart, and SC-002 with a real assistant if the owner
   agrees.

Each step ends with all tests passing, a commit and a light tag.

## Risks

| Risk | Answer |
| --- | --- |
| Claude Desktop doesn't accept the file, or runs an older Node | Not checked: the owner tests with ChatGPT. The tools are built for Node 20, and tried with it |
| ChatGPT cuts the description of a large plan | Checked in the owner's try. If so, a way to read one room is added |
| A browser starts asking before a page reaches this computer | The panel says so when nothing answers although the tools are running. Trials saw no question, but the browser keeps the right to ask |
| Another program or page connects in the assistant's place | Proof on both sides, port included, then the user's approval. Attempts are part of the tests |
| Assistants build poor plans from low-level commands | Clear descriptions, trying first, refusals that name the cause. Measured by SC-002. If it falls short, descriptions improve first |
| A change in the middle of typing breaks the fields of earlier features | Their tests stay. Each field gets a test with a change arriving |
| Assistants change quickly, and so does the SDK | Fixed versions, and one file, `src/mcp/tools.ts`, that knows it |

## Complexity Tracking

No violation to justify.
