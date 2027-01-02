# Implementation Plan: Several Levels, Part A (Floors of the Building)

**Branch**: `claude/speckit-clarify-7af9c4`, on top of that of [window openings](../007-window-openings/spec.md), which isn't merged yet | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-several-levels/spec.md`: stories 1 to 3, the part of story 6 about floors, FR-001 to FR-020, FR-046, and what FR-037 to FR-045 say about floors

**Not in this plan**: Part B, levels within a floor, which has [its own plan](part-b/plan.md). Stairs, which are the next feature.

## Summary

A home has up to 20 floors, each with its own plan, name, ceiling height and thickness. Users add floors above or below, with the same outside walls or blank, and see where the other floors differ while they draw.

Today a project is one `Plan`. It becomes a **`Home`, a list of floors that each have a `Plan`**, and `Plan` itself doesn't change. So the rules, the geometry and the commands that exist work on any floor without knowing about
the others, and no edit can reach another floor by mistake. The registry adds one input to these commands, `floor`. The session holds the home, with one history. Gestures get a view of the session that is only about the shown
floor, so they stay as they are.

What is seen of other floors, where outside walls line up, and what is too tall are **worked out and never stored**. Nothing that accepts or refuses an edit asks for them.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 24 for the tools

**Primary Dependencies**: Unchanged: React 19.3, Radix 1.9, Zod 4, Vite 8.4, MCP SDK 2.6

**Storage**: Project files (`.archi`), now format 5. Formats 1 to 4 are refused

**Testing**: Vitest with fast-check, Playwright, Oxlint

**Target Platform**: Chrome and Edge on a computer, downloaded or online. Safari and Firefox work, but each save downloads a copy

**Project Type**: Web application, with local tools and a relay for assistants

**Performance Goals**: With 5 floors of 50 walls, 30 openings and 60 pieces, each pointer movement shown within 50 ms and another floor within 200 ms (SC-003). [research.md](research.md) measured the new calculations at less than
0.01 ms for each movement. Drawing the faded floor is not measured yet

**Constraints**: Works offline from a file on disk. No dialog. No new zone on screen. No edit of a home with one floor takes more actions than before. Main goes online by itself, so nothing is merged half done

**Scale/Scope**: 3 new commands, 1 input added to 19 others, 1 list in the top bar, 1 panel. About 100 places in 39 test files start a session with a plan, and change in the same way

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | One floor at a time, with the approved look |
| II. Shared Project Model | Pass, 3D not yet | Pass, 3D not yet | One home for the screen, files and assistants, in millimetres, with the heights that 3D will need to stack floors |
| III. Local MCP Integration | Pass | Pass | Three more tools from the same registry, on the user's computer. The inputs, results and effects of all are described |
| IV. Authorization and Edit Integrity | Pass | Pass | Only through the shared commands and the one history, for all floors. Same permission and checks. "Look only" refuses them |
| V. Project and Tool Compatibility | Pass | Pass | Format 5, older ones refused with a message and no migration code. New version of Archi and new number for the relay |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | All in the one file on disk. The new format is documented, with a schema |
| VII. Free by Default | Pass | Pass | Copied walls are unlocked. Snapping to another floor gets places without ids, so it can't attach anything |
| VIII. Uninterrupted Dragging | Pass | Pass | Other floors, distances and marks follow at every movement and stop nothing. Deleting a floor asks nothing |
| IX. One Stable Screen | Pass | Pass | Mockup approved on 2027-01-01. No new zone. [contracts/editor.md](contracts/editor.md) names the zone of every control |

**Result**: no violation. The parts marked "not yet" belong to later features, as the constitution allows.

**Checks the constitution requires**: saving and reopening, real pointer gestures in a browser, no lock on a new room, one undo after a drag, comparison with the mockup, an offline run, and for each new or changed tool an accepted and a
refused call, with the change and its undo in the editor. All are in [quickstart.md](quickstart.md), and all but the comparison are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/008-several-levels/
├── spec.md
├── plan.md              # This file, for Part A
├── research.md          # Choices, measurements and alternatives
├── data-model.md        # The home, its floors, what follows from them, what the editor keeps
├── quickstart.md        # How to check that floors work
├── contracts/           # What this changes in the earlier contracts
│   ├── commands.md
│   ├── session.md
│   ├── tools.md         # What assistants get, and versions
│   ├── editor.md
│   ├── project-file.md  # Format 5
│   ├── project-file.schema.json
│   └── example.archi
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

Part B has its own files in [part-b](part-b/plan.md).

### Source Code (repository root)

New files are marked `+`, changed ones `~`. Everything else stays as it is.

```text
src/
├── core/
│   ├── home/
│   │   ├── home.ts          + Home and floor, limits, names, heights, comparison, floors a step is about
│   │   ├── outside.ts       + Outside faces, copying them, where they line up, how far apart
│   │   └── too-tall.ts      + What is higher than the ceiling, its sentence, new warnings of a change
│   ├── plan/rules.ts        ~ Reasons about floors
│   ├── commands/
│   │   ├── add-floor.ts, set-floor.ts, delete-floor.ts  +
│   │   ├── command.ts       ~ Commands about the home, refusals with a floor
│   │   ├── registry.ts      ~ The input floor, and running on one floor of the home
│   │   ├── describe-plan.ts ~ All floors
│   │   └── start-plan.ts    ~ Description only
│   ├── session/session.ts   ~ Holds the home. on(floor)
│   ├── session/history.ts   ~ Homes before and after
│   ├── format.ts            ~ Format 5
│   └── index.ts             ~
├── bridge/messages.ts       ~ Results and warnings by floor, shown floor, reading one floor
├── bridge/relay.ts          ~ Number 3
├── mcp/tools.ts             ~ The floor when reading
├── mcp/wording.ts           ~ Floors in instructions, results and refusals
├── editor/
│   ├── floors.ts            + Showing, adding, deleting, typing settings, what is seen of the others
│   ├── store.ts             ~ Home, shown floor, others, panel, saved home, undo on another floor
│   ├── snapping.ts          ~ Places on other floors
│   ├── modes.ts, drawing.ts ~ Pass those places on. View of a floor in place of the session
│   ├── openings.ts, pieces.ts  ~ Only that type
│   ├── assistant.ts         ~ Warnings, changes and selection by floor, messages that name it
│   ├── covering.ts          ~ What is too tall, after what covers
│   ├── carry-on.ts          ~ The new mode, and a floor that is gone
│   └── view.ts              ~ Fit on a blank floor
└── ui/
    ├── canvas/
    │   ├── OtherFloors.tsx  + Faded floor, outside walls apart with their names, distances
    │   ├── Canvas.tsx, Coverings.tsx, GestureHints.tsx, News.tsx  ~
    ├── panel/
    │   ├── FloorPanel.tsx   + Settings of a floor
    │   ├── Reasons.tsx      ~ Too tall
    ├── top-bar/
    │   ├── FloorList.tsx    + Name of the floor and the list
    │   └── TopBar.tsx       ~ The list, and the floor in undo and redo
    └── App.tsx, theme.css   ~

tests/
├── core/    floors, outside walls, too tall, session, format, agent, random edits on several floors
├── editor/  showing floors, snapping to another one, settings, undo elsewhere, two at work
├── bridge/, mcp/, relay/  results by floor, one accepted and one refused call for each new or changed tool, the fingerprint for number 3
└── e2e/     floors.spec.ts, and more cases in files, speed, screen, online and assistant tests

design/mockup/index.html     ~ Two small differences, below
package.json                 ~ 0.5.0
README.md                    ~ Format 5, and floors
```

**Structure Decision**: Same package and same one-way dependencies: `ui` → `editor` → `core`. What is about several floors goes in its own folder of the core, `home/`. Files in `plan/` may not use it, which keeps "one floor
never changes another" true by construction. A test checks this, and that no rule asks for lining up or for what is too tall.

**Two differences from the approved mockup**, both following the specification. They are corrected in the mockup too, because it stays the reference:

- Walls that stand free inside a room aren't copied as outside walls.
- A door or window in a wall without a room beside it has no ceiling, so it isn't marked.

## Order of Work

The stories are those of the [specification](spec.md).

1. **The home, with one floor**: `Home`, the session, its view of one floor, the input `floor`, format 5, the new versions. Nothing changes on screen, and all existing tests pass once they start from a home. This is the largest change
   in the code, so it is done alone, before anything uses it.
2. **Core of floors**: the three commands, names, heights, copied walls, lining up, too tall, `describe-plan`. Random edits use several floors from here on.
3. **Story 1**: the list, adding, showing, undo on another floor, areas, saving and reopening. Users can already work with this.
4. **Story 2**: the faded floor, snapping, outside walls that are apart, their names and distances. Speed with 5 floors is measured in a browser here. The project owner tries it against the mockup.
5. **Story 3**: settings, deleting with the message, marks for what is too tall.
6. **Story 6, for floors**: messages, results by floor, wording, two at work, downloaded and online.
7. **Final checks**: 10,000 random edits, quickstart, trials with people and an assistant, README.

Each step ends with all tests passing, a commit and a light tag. Nothing is merged before step 7, because main goes online by itself.

## Risks

| Risk | Answer |
| --- | --- |
| Window openings, in progress, changes the same files and takes format 4 | This starts once it is merged. The structure above is checked again when tasks are written. If it is given up, this takes format 4, and its fields leave the example |
| Both features added rules 54 and up to `design/README.md`, and both changed the mockup | Whoever merges second renumbers. Floors then start after the rules of windows. Both mockups are tried again after the merge |
| Step 1 breaks something that worked | No change on screen is mixed with it, and `Plan` stays the same, so the existing tests say so |
| An assistant changes the wrong floor | It always has to name one, the answer and the message in Archi name it again, and one undo takes it back. SC-010 checks it |
| Assistants cut a long answer about a large home | They can ask for one floor. The instructions say so |
| The faded floor makes the plan busy or slow | Approved in the mockup. It is drawn once and only again when it changes. Measured in step 4 |
| Users think that moving an outside wall moves the house | The other wall appears with its name and the distance during the drag. SC-012 checks it with five people |
| The top bar is too narrow with one more name | It shrinks earlier. Tested at the smallest window, with the chat open |
| Plans saved with format 4 are lost to the owner | They are refused and left untouched. The specification says so |

## Complexity Tracking

No violation to justify.
