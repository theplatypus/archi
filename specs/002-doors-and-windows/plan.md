# Implementation Plan: Doors and Windows

**Branch**: `002-doors-and-windows` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-doors-and-windows/spec.md`

## Summary

Users place doors, windows and plain openings in walls, slide and resize them, and keep reshaping the home
around them.

An opening is a new element of the shared plan. It belongs to one wall and stores its place along that wall. It
changes only through four new commands in the existing registry. When any command changes the walls, **one step in
the core** carries the openings along and pushes them aside where needed, so dragging, typing, drawing and a later
agent all behave the same. The free space of a wall comes from the wall faces that Archi already computes for sizes.

The stack, the layers and the session stay as they are. There is no new dependency.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 24 for the tools

**Primary Dependencies**: Unchanged: React 19.3, Radix 1.9, Zod 4, Vite 8.4

**Storage**: Project files (`.archi`), now format 2. Format 1 is refused

**Testing**: Vitest with fast-check, Playwright in Chrome and Edge, Oxlint

**Target Platform**: Chrome and Edge on a computer. Safari and Firefox work, but each save downloads a copy

**Project Type**: Web application without a server

**Performance Goals**: Each pointer movement shown within 50 ms with 50 walls and 30 openings (SC-005). In the trial
of [research.md](research.md), carrying 30 openings added 0.2 ms to a wall move of 2.1 ms

**Constraints**: Works offline from a file on disk. No dialog during a gesture. No new zone on screen

**Scale/Scope**: 4 commands, 1 new element, 1 toolbar, 1 settings panel

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | Usual floor plan signs, in Archi's own colours |
| II. Shared Project Model | Pass | Pass | Openings are in the one plan, in millimetres, with the heights that 3D will need |
| III. Local MCP Integration | Not yet | Not yet | No MCP server. The four commands are described, and a test uses them as an agent would |
| IV. Authorization and Edit Integrity | Pass, editor only | Pass, editor only | Commands come first, in the shared registry. Same checks, transactions and undo |
| V. Project and Tool Compatibility | Pass | Pass | New format version. Format 1 refused with a message, no migration code |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | Still one file on disk. The new format is documented |
| VII. Free by Default | Pass | Pass | Openings have no lock. Snapping only chooses the place sent to a command |
| VIII. Uninterrupted Dragging | Pass | Pass | Openings follow at every movement. A blocked wall stops at the last possible place |
| IX. One Stable Screen | Pass | Pass | Approved mockup updated first. [contracts/editor.md](contracts/editor.md) names the zone of every control |

**Result**: no violation. The parts marked "not yet" belong to later features, as the constitution allows.

**Checks the constitution requires**: saving and reopening, real pointer gestures in a browser, no lock on a new
room, one undo after a drag, comparison with the mockup, and an offline run. All are in
[quickstart.md](quickstart.md), and all but the comparison and the real save window are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/002-doors-and-windows/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, measurements and alternatives
├── data-model.md        # The opening, its rules, how it follows walls, the editor's modes
├── quickstart.md        # How to check that the feature works
├── contracts/           # What this feature adds to the contracts of the first one
│   ├── commands.md
│   ├── editor.md
│   ├── project-file.md  # Format 2, complete
│   ├── project-file.schema.json
│   └── example.archi
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

The [session contract](../001-draw-and-reshape/contracts/session.md) doesn't change.

### Source Code (repository root)

New files are marked `+`, changed ones `~`. Everything else stays as it is.

```text
src/
├── core/
│   ├── plan/
│   │   ├── model.ts         ~ Opening, usual sizes, limits, ids, comparison of plans
│   │   ├── openings.ts      + Free space of a wall, nearest place, following walls, rule
│   │   └── rules.ts         ~ The opening rule and its reasons
│   ├── commands/
│   │   ├── place-opening.ts +
│   │   ├── move-opening.ts  +
│   │   ├── set-opening.ts   +
│   │   ├── delete-openings.ts +
│   │   ├── registry.ts      ~ The four commands, and following walls after every command
│   │   ├── settle.ts        ~ A connecting wall with an opening doesn't disappear
│   │   ├── split-wall.ts    ~ Shares the openings between the halves, refuses to cut through one
│   │   ├── delete-walls.ts  ~ Deletes the openings too
│   │   └── describe-plan.ts ~ Openings, and where there is space
│   ├── format.ts            ~ Format 2
│   └── index.ts             ~
├── editor/
│   ├── openings.ts          + Placing, sliding, widening, typing sizes and settings
│   ├── snapping.ts          ~ Where an opening lands
│   ├── modes.ts             ~ A blocked drag gives the reason nearest to where it stops
│   ├── store.ts             ~ Selected opening, new modes
│   └── shortcuts.ts         ~ Delete also deletes an opening
└── ui/
    ├── canvas/
    │   ├── Openings.tsx     + The signs of doors, windows and plain openings
    │   ├── OpeningMarks.tsx + Handles and sizes of the selected or placed opening
    │   ├── Canvas.tsx, Sizes.tsx, Locks.tsx, GestureHints.tsx, useGestures.ts  ~
    ├── panel/
    │   ├── BuildPanel.tsx   ~ Door, Window, Opening
    │   └── OpeningPanel.tsx + Settings
    ├── selection/
    │   ├── OpeningToolbar.tsx +
    │   └── OpeningSizeField.tsx + Width, or distance to a neighbour
    ├── Icon.tsx, App.tsx, theme.css  ~

tests/
├── core/    openings, following walls, commands. Random edits and the agent test grow
├── editor/  placing, sliding, widening, typing
└── e2e/     openings.spec.ts, and more cases in files, speed, screen and wall settings
```

**Structure Decision**: Same package and same one-way dependencies: `ui` → `editor` → `core`. The geometry of openings
stays in one core file, because placing, following and checking all need the same free space.

## Order of Work

1. **Core first**: the element, its rule, following walls, the four commands and format 2. The format comes now
   rather than with story 4, so that no version of Archi ever saves a plan without its openings. Random edits mix
   walls and openings from the first day.
2. **Story 1**: place, select and delete.
3. **Story 2**: slide, change wall, widen.
4. **Story 3**: reshape with openings in place. The project owner tries stories 1 to 3 against the mockup here.
5. **Story 4**: saving and reopening, on screen and offline.
6. **Story 5**: typed width and distances.
7. **Story 6**: door types, hinges, side and settings.
8. **Story 7**: split, lock and delete walls with openings.
9. **Final checks**: speed with 30 openings, long random runs, agent test, quickstart.

Each step ends with all tests passing, a commit and a light tag.

## Risks

| Risk | Answer |
| --- | --- |
| Openings make walls feel stuck again | They are pushed before anything stops, and the owner tries it after story 3 |
| The feel of dragging plain walls changes | Following walls is skipped when a plan has no opening. The first feature's tests stay, except for the format and the reason shown (see below) |
| A drag names the wrong obstacle | The reason comes from the refused try nearest to where the drag stops. This also applies to walls without openings, so its tests are reviewed one by one |
| Pushing differs between a drag, a typed size and an agent | One step after every command, never in the editor |
| Plans saved with format 1 are lost to the owner | They are refused and left untouched. The specification says so, and the owner was told |

## Complexity Tracking

No violation to justify.
