# Implementation Plan: Draw and Reshape a Floor Plan

**Branch**: `001-draw-and-reshape` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-draw-and-reshape/spec.md`

## Summary

Archi opens on a plain rectangle that the user reshapes by dragging walls and corners, typing sizes,
splitting walls and drawing partitions, then saves as a file on their computer.

The design is MCP-first: the interface and, later, MCP work on the same layers. A **registry** lists every
command with its input schema. A **session** runs commands as transactions and owns dry runs, undo, revisions
and the origin of each edit. The **plan** is one graph of corners and walls, from which rooms, areas and sizes
are computed. The interface has no other way to change the plan, and a drag preview is simply a dry run.

There is no constraint solver, so nothing can become locked by accident. The application is one HTML file that
opens with a double click and needs no server. The MCP server itself comes with a later feature.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 24 for the tools

**Primary Dependencies**: React 19.3, Radix 1.9, Zod 4. Built with Vite 8.4 and `vite-plugin-singlefile` 2.3

**Storage**: Project files on the user's computer (JSON, extension `.archi`)

**Testing**: Vitest 5.1 with fast-check 5, Playwright 1.66 in Chrome and Edge, Oxlint 1.99

**Target Platform**: Chrome and Edge on a computer. Safari and Firefox work, but each save downloads a copy

**Project Type**: Web application without a server

**Performance Goals**: Each pointer movement shown within 50 ms with 50 walls (SC-005). The geometry takes
3 to 9 ms in the trial described in [research.md](research.md)

**Constraints**: Works offline from a file on disk. No dialog during a gesture. No control outside the approved
zones

**Scale/Scope**: One screen, one level, one user, plans of about 50 walls

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | Own colours and icons from the mockup. Radix adds no look of its own |
| II. Shared Project Model | Pass | Pass | One plan for screen and file, in millimetres. 3D and MCP will read the same one |
| III. Local MCP Integration | Not yet | Not yet | No MCP server in this feature. The registry already describes every command, and a test uses it as an agent would |
| IV. Authorization and Edit Integrity | Pass, editor only | Pass, editor only | One way in for everyone. Transactions are all or nothing. Each step in the history keeps its origin |
| V. Project and Tool Compatibility | Pass | Pass | Version recorded in the file. Other versions refused. No migration code |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | One file on disk, no server, no account. The project format is documented |
| VII. Free by Default | Pass | Pass | Only `set-locked` can lock. Snapping gives a position to a command and leaves nothing in the plan |
| VIII. Uninterrupted Dragging | Pass | Pass | A dry run at every movement, last possible position kept, one transaction on release |
| IX. One Stable Screen | Pass | Pass | [contracts/editor.md](contracts/editor.md) names the zone of every control. No new zone |

**Result**: no violation. The parts marked "not yet" belong to later features, as the constitution allows.

**Checks the constitution requires**: saving and reopening, real pointer gestures in a browser, no lock on a
new room, one undo after a drag, comparison with the mockup, and an offline run. All are in
[quickstart.md](quickstart.md), and all but the comparison and the real
save window are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/001-draw-and-reshape/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, measurements and alternatives
├── data-model.md        # The plan, its rules, and the editor's modes
├── quickstart.md        # How to check that the feature works
├── contracts/
│   ├── commands.md      # Registry: every way to read or change a plan
│   ├── session.md       # Transactions, dry run, undo, revision, origin
│   ├── editor.md        # Every control, gesture, key and message
│   ├── project-file.md  # The saved file
│   ├── project-file.schema.json
│   └── example.archi
├── checklists/requirements.md
├── tasks.md             # Ordered task list
├── feel-review.md       # The project owner's try after the first stories
└── validation.md        # Results of the quickstart
```

### Source Code (repository root)

```text
src/
├── core/                # Shared by the interface and, later, MCP. No React, no browser
│   ├── plan/            # Canonical model
│   │   ├── model.ts     # Types, ids, starting shapes
│   │   ├── vector.ts    # Points and directions
│   │   ├── outlines.ts  # Wall outlines and joints
│   │   ├── rooms.ts     # Rooms, areas, sizes
│   │   ├── names.ts     # Names that follow their room
│   │   └── rules.ts     # Is this plan possible, and why not
│   ├── commands/        # One file per command: schema, description, capability, run
│   │   ├── registry.ts  # The list, and its JSON Schemas
│   │   └── settle.ts    # What follows every command
│   ├── session/
│   │   ├── session.ts   # Transactions, dry run, revision, origin
│   │   └── history.ts   # Undo and redo
│   ├── format.ts        # Reads and writes the project file's content
│   ├── units.ts         # Writes areas and sizes for people
│   └── index.ts         # The only entry the rest may import
├── editor/              # What the user is doing. No drawing
│   ├── store.ts         # Selection, view, panel, unsaved mark
│   ├── view.ts          # Zoom, move and fit
│   ├── modes.ts         # Dragging, splitting, typing, naming
│   ├── drawing.ts       # Drawing walls
│   ├── snapping.ts      # Where a point lands
│   ├── files.ts         # File access, or download where it is missing
│   └── shortcuts.ts
├── ui/                  # One folder per zone of the approved mockup
│   ├── top-bar/
│   ├── rail/
│   ├── panel/
│   ├── canvas/
│   ├── view-bar/
│   ├── selection/
│   └── theme.css
└── main.tsx

tests/
├── core/                # Rules, commands, session, project file, random edits
│   ├── agent.test.ts    # Builds a home through the registry, with no screen
│   └── random-actions.ts # Random edits with every command, and what they must respect
├── editor/              # Modes, snapping, files, an agent beside the screen
└── e2e/                 # Real gestures on the built file

README.md
index.html
package.json
vite.config.ts
playwright.config.ts
.oxlintrc.json           # Refuses imports that go around core/index.ts
tsconfig.json            # Whole project
src/core/tsconfig.json   # Without browser types, so a browser call there fails the check
```

**Structure Decision**: One package at the root of the repository. Dependencies go one way: `ui` → `editor` →
`core`, and inside the core `session` → `commands` → `plan`. An MCP server will be another user of `core`,
beside `editor`. Making `core` a package of its own can wait until then.

## Order of Work

Tasks will follow the user stories. This order puts the riskiest points first.

1. **Skeleton**: build one HTML file, open it from disk, and confirm that the save window opens. Done and
   confirmed on 2026-12-23.
2. **Core**: plan and rules, then the registry and session with `describe-plan`, `start-plan` and `move-wall`.
   Random edits go through the session from the first day.
3. **Stories 1 to 3**: dragging, sizes, splitting, each adding its commands to the registry first and its
   gestures second. The project owner tries them against the mockup here, before anything is built on top.
4. **Story 4**: saving and opening.
5. **Stories 5 to 7**: rooms, drawing, single walls.
6. **Agent test**: with no screen, build a home of two named rooms through the registry, set a size, try an
   impossible move, send an outdated change, undo, save and reopen.

## Risks

| Risk | Answer |
| --- | --- |
| The feel drifts away from the mockup | Side-by-side try after story 3 |
| The stricter overlap rule stops drags too early | Measured on recesses from 8 to 300 cm. Random edits also look for plans that get stuck |
| React slows down drags | SC-005 is an automated test on 50 walls from story 1 |
| The registry fits the interface but not an agent | The agent test uses only what the registry describes |
| Preparing for MCP grows into building MCP | [session.md](contracts/session.md) lists what is left for that feature |

## Complexity Tracking

No violation to justify.
