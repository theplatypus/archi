# Implementation Plan: Furniture

**Branch**: `005-furniture`, to be created once the chat is merged | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-furniture/spec.md`

## Summary

Users furnish their home from a list sorted by room, in usual sizes. They move, turn and resize pieces, keep reshaping the home around them,
and see at once when a piece is too high for a window.

A piece is a new element of the shared plan, with its own place and angle. It isn't attached to anything. It changes only through four new
commands in the existing registry, which assistants get as tools without more work. When a command changes the walls, **one step in the core**
moves aside the pieces that a wall reaches, after openings have been pushed. Which pieces cover an opening is **worked out from the plan and never
stored**, so it can warn but can't block anything.

The stack, the layers and the session stay as they are. There is no new dependency.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 24 for the tools

**Primary Dependencies**: Unchanged: React 19.3, Radix 1.9, Zod 4, Vite 8.4, MCP SDK 2.6

**Storage**: Project files (`.archi`), now format 3. Formats 1 and 2 are refused

**Testing**: Vitest with fast-check, Playwright in Chrome and Edge, Oxlint

**Target Platform**: Chrome and Edge on a computer. Safari and Firefox work, but each save downloads a copy

**Project Type**: Web application without a server, with local tools for assistants

**Performance Goals**: Each pointer movement shown within 50 ms with 50 walls, 30 openings and 60 pieces (SC-007). In the trial of
[research.md](research.md), pieces added 7 ms to the 23 ms of a movement where a wall is blocked, which is the slowest case

**Constraints**: Works offline from a file on disk. No dialog during a gesture. No new zone on screen. Covering an opening never stops anything

**Scale/Scope**: 4 commands, 1 new element, 39 kinds of pieces with their signs, 2 panels, 1 toolbar

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | Usual floor plan signs, in Archi's own colours |
| II. Shared Project Model | Pass, 3D not yet | Pass, 3D not yet | Pieces are in the one plan, in millimetres, with the heights and angles that 3D will need |
| III. Local MCP Integration | Pass | Pass | Four more tools from the same registry, on the user's computer. Pieces, kinds and warnings can be read |
| IV. Authorization and Edit Integrity | Pass | Pass | Same permission, version check, transactions and undo. "Look only" refuses the four commands |
| V. Project and Tool Compatibility | Pass | Pass | New format version. Older ones refused with a message, no migration code. New version of Archi, so that older tools are refused |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | The list and the signs are in the one file on disk. The new format is documented |
| VII. Free by Default | Pass | Pass | No lock and no link. Snapping, and a place against a wall, only choose where a piece goes |
| VIII. Uninterrupted Dragging | Pass | Pass | Pieces move aside at every movement and go back. Covering an opening only marks. A blocked gesture stays at the last possible place |
| IX. One Stable Screen | Pass | Pass | Mockup approved on 2026-12-27. [contracts/editor.md](contracts/editor.md) names the zone of every control |

**Result**: no violation. The parts marked "not yet" belong to later features, as the constitution allows.

**Checks the constitution requires**: saving and reopening, real pointer gestures in a browser, no lock on a new room, one undo after a
drag, comparison with the mockup, an offline run, and for each new tool, an accepted and a refused call with the change and its undo in the editor. All
are in [quickstart.md](quickstart.md), and all but the comparison and the real save window are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/005-furniture/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, measurements and alternatives
├── data-model.md        # The piece, coverings, how pieces follow walls, the editor's modes
├── quickstart.md        # How to check that the feature works
├── contracts/           # What this feature adds to the earlier contracts
│   ├── commands.md
│   ├── tools.md         # What assistants get
│   ├── editor.md
│   ├── project-file.md  # Format 3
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
│   │   ├── kinds.ts         + The 39 kinds, their usual sizes and types of room
│   │   ├── pieces.ts        + Box, overlap with walls, nearest place, following walls, rule, distance to a wall
│   │   ├── coverings.ts     + Which pieces cover an opening, and the sentence that says so
│   │   ├── model.ts         ~ Piece, limits, ids, comparison of plans
│   │   ├── computed.ts      ~ Keeps what follows from the walls when only pieces change
│   │   └── rules.ts         ~ The reason for a piece. Its message has the name of the piece
│   ├── commands/
│   │   ├── place-piece.ts, move-piece.ts, set-piece.ts, delete-pieces.ts  +
│   │   ├── command.ts       ~ Fields of a piece, refusals with a piece
│   │   ├── registry.ts      ~ The four commands, and following walls once walls and openings are possible
│   │   └── describe-plan.ts ~ Pieces, coverings, kinds
│   ├── format.ts            ~ Format 3
│   └── index.ts             ~
├── bridge/messages.ts       ~ Warnings, a selected piece
├── mcp/wording.ts           ~ Warnings, furniture, the piece that causes a refusal
├── editor/
│   ├── pieces.ts            + Placing, moving, turning, stretching, typing sizes and settings
│   ├── piece-snapping.ts    + Where a piece lands: walls, neighbours, whole centimetres
│   ├── store.ts             ~ Selected piece, Furnish panel, new modes
│   ├── modes.ts             ~ Shows the message of a refusal, which names the piece
│   ├── assistant.ts         ~ Warnings in answers, the selected piece
│   ├── changes.ts           ~ News about pieces
│   ├── carry-on.ts          ~ The new modes when an assistant changes the plan
│   └── shortcuts.ts         ~ Delete also deletes a piece
└── ui/
    ├── canvas/
    │   ├── Pieces.tsx       + The pieces, from the lowest top to the highest
    │   ├── signs.tsx        + One sign for each kind
    │   ├── PieceMarks.tsx   + Sizes and handles of the selected or placed piece
    │   ├── Coverings.tsx    + Amber marks on pieces and openings
    │   ├── Canvas.tsx, Fresh.tsx, GestureHints.tsx, RoomLabel.tsx, useGestures.ts  ~
    ├── panel/
    │   ├── FurnishPanel.tsx + Types of room, pieces, usual sizes
    │   ├── PiecePanel.tsx   + Settings
    │   ├── Reasons.tsx      + What covers what, for a piece and for an opening
    │   ├── OpeningPanel.tsx, SettingField.tsx  ~
    ├── selection/
    │   ├── PieceToolbar.tsx, PieceSizeField.tsx  +
    │   └── place.ts         ~
    ├── rail/Rail.tsx        ~ Furnish
    ├── Icon.tsx, App.tsx, theme.css  ~

tests/
├── core/    pieces, following walls, coverings, commands, format. Random edits, the large home and the agent test grow
├── editor/  placing, moving, turning, stretching, typing, covering, two at work
├── bridge/, mcp/  warnings, a selected piece, one accepted and one refused call for each new tool
└── e2e/     furniture.spec.ts, and more cases in files, speed, screen and assistant tests
```

**Structure Decision**: Same package and same one-way dependencies: `ui` → `editor` → `core`. The geometry of pieces is in one core file, because
placing, following and checking all need the same shapes. Coverings are in their own file, because nothing that accepts or refuses a plan may
depend on them. `mcp/tools.ts` and `src/chat` need no change: tools come from the registry, and the chat uses the same ones.

## Order of Work

The stories are those of the [specification](spec.md).

1. **Core first**: the piece, the kinds, the rule, following walls, coverings, the four commands and format 3. The format comes now, so that no version of
   Archi ever saves a plan without its furniture. Random edits mix walls, openings and pieces from the first day. The time of a blocked
   movement is measured here, before anything is built on it.
2. **Placing**: Furnish, the signs, snapping, selecting, deleting, undo.
3. **Moving and turning**: the gestures, copy, quarter turn.
4. **Covering an opening**: marks, labels, reasons in both settings. Before the walls, because it is what the feature was asked for.
5. **Walls that reach pieces**: reshaping on screen with pieces in place. The project owner tries steps 2 to 5 against the mockup here.
6. **Saving and reopening**, on screen and offline.
7. **Real sizes**: handles on the sides, typed sizes and settings.
8. **Assistants**: messages, warnings, wording, the selected piece, two at work.
9. **Final checks**: speed with 60 pieces in a browser, 10,000 random edits, quickstart, trials with people and an assistant, README.

Each step ends with all tests passing, a commit and a light tag.

## Risks

| Risk | Answer |
| --- | --- |
| Pieces make walls feel stuck or slow again | They move aside before anything stops. A plan without pieces skips the step. The owner tries walls after step 5 |
| 50 ms isn't kept when a wall is blocked | Pieces add little, but walls alone already take most of it on a busy computer. Measured in step 1 and again in a browser. If needed, the work for walls is reduced, not the number of tries |
| A piece jumps to the next room when its room gets too small | The approved mockup does this and undo brings it back. The owner tries it after step 5 |
| The marks are missed, or taken for an error | Stripes, a line and a sign, in a colour that means nothing else. SC-003 checks it with five people |
| A covering starts to block something | The rules never import it, and a test covers every opening of a plan and repeats the usual edits |
| Assistants place furniture badly beside walls | A place against a wall needs no calculation. SC-009 checks it. If it fails, refusals can give the nearest place |
| The chat, still in progress, changes the same files | This is built after it. The structure above is checked again when tasks are written |
| Plans saved with format 2 are lost to the owner | They are refused and left untouched. The specification says so |

## Complexity Tracking

No violation to justify.
