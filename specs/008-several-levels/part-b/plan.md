# Implementation Plan: Several Levels, Part B (Levels within a Floor)

**Branch**: `claude/speckit-clarify-7af9c4`, on top of [Part A](../plan.md) | **Date**: 2027-01-02 | **Spec**: [spec.md](../spec.md)

**Input**: Stories 4 and 5, the part of story 6 about levels, FR-021 to FR-036, and what FR-037 to FR-045 say about steps and levels

**Not in this plan**: Stairs, which are the next feature. Ramps and slopes

## Summary

Users draw a step across a room, or a closed one for a platform, and give each side its height. A whole room can have a height without drawing. Openings and furniture stand on the level where they are, and the marks for what is covered or too tall
count with it.

The plan of a floor gets **two more lists: steps, and the heights of levels, each with a point inside its level**. Levels themselves are worked out from the walls and steps, as rooms are from walls. Steps aren't walls, so nothing that
exists about rooms, areas, sizes and locks can change because of them. Both difficult parts were [tried on random plans](research.md): dividing rooms, and keeping each height with its level during any edit.

## Technical Context

**Language, dependencies, testing, platform**: Unchanged from [Part A](../plan.md#technical-context)

**Storage**: Project files (`.archi`), now format 6. Formats 1 to 5 are refused

**Performance Goals**: Each pointer movement shown within 50 ms with 50 walls, 30 openings, 60 pieces and 10 steps. Working out all levels again takes about 2 ms, and much
more in slow cases. One drag of today already takes 46 to 49 ms. So levels of unchanged rooms are kept from the start, and this is measured early

**Constraints**: Works offline. No dialog. No new zone on screen. A home without steps or heights behaves, looks and takes as long as before

**Scale/Scope**: 5 new commands, 1 tool in the Build panel, 1 panel, 1 toolbar. The two new lists of the plan have to be filled in wherever code or tests write a plan by hand: about 10 files

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | On the plan of the shown floor |
| II. Shared Project Model | Pass, 3D not yet | Pass, 3D not yet | In the one plan, in millimetres, with the heights that 3D needs |
| III. Local MCP Integration | Pass | Pass | Five more tools from the same registry |
| IV. Authorization and Edit Integrity | Pass | Pass | Only through the shared commands and the one history. "Look only" refuses them |
| V. Project and Tool Compatibility | Pass | Pass | Format 6, older ones refused without migration code. New version and relay number |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | All in the one file |
| VII. Free by Default | Pass | Pass | A step has no lock. Its ends stay attached as those of partitions do, and can be moved and freed |
| VIII. Uninterrupted Dragging | Pass | Pass | Levels, heights and marks follow at every movement. A drag stops at the last possible plan with a reason |
| IX. One Stable Screen | **Open** | **Open** | No new zone is planned. The mockup has to show the controls and be approved before anything is built. It is the first step below |

**Result**: no violation. IX is a gate: the work after step 0 doesn't start without the owner's approval.

**Checks the constitution requires**: saving and reopening, real pointer gestures, no lock, one undo after a drag, comparison with the mockup, an offline run, and for each tool an accepted and a refused call with its undo. All are in
[quickstart.md](quickstart.md).

## Project Structure

### Documentation

```text
specs/008-several-levels/
├── spec.md              # Both parts
├── plan.md, research.md, data-model.md, quickstart.md, tasks.md, contracts/   # Part A
└── part-b/
    ├── plan.md          # This file
    ├── research.md, data-model.md, quickstart.md
    ├── contracts/       # commands, editor, tools, project-file. Schema and example follow in step 1
    └── tasks.md         # Written by /speckit-tasks
```

### Source Code (repository root)

New files are marked `+`, changed ones `~`.

```text
src/
├── core/
│   ├── plan/
│   │   ├── model.ts         ~ Steps and levels in the plan, limits, ids
│   │   ├── steps.ts         + Lines and ends of steps, following walls, their rules
│   │   ├── levels.ts        + Dividing rooms, heights, sides of a step, area, ceiling
│   │   ├── keep-levels.ts   + Heights that stay with their level
│   │   ├── standing.ts      + Height under a piece and beside an opening
│   │   ├── coverings.ts     ~ With these heights
│   │   ├── computed.ts      ~ Rooms are kept when only steps or heights change
│   │   └── rules.ts         ~ Reasons, and the rules of steps
│   ├── home/too-tall.ts     ~ Ceiling of each level
│   ├── commands/
│   │   ├── add-step.ts, move-step-line.ts, move-step-point.ts, delete-steps.ts, set-level.ts  +
│   │   ├── registry.ts      ~ Steps and heights follow every command. The ceiling of the floor
│   │   ├── settle.ts, split-wall.ts, delete-walls.ts  ~ Ends of steps
│   │   ├── set-floor.ts     ~ A ceiling above every level
│   │   └── describe-plan.ts ~
│   └── format.ts            ~ Format 6
├── bridge/messages.ts, bridge/relay.ts  ~ Selection, refusals, number 4
├── mcp/wording.ts           ~ Levels in instructions, results and refusals
├── editor/
│   ├── steps.ts             + Drawing, dragging, distances
│   ├── levels.ts            + Selecting a level, typing its settings
│   ├── store.ts, modes.ts, carry-on.ts, assistant.ts, changes.ts  ~
│   ├── snapping.ts          ~ Steps attract steps, and walls attract them
│   └── pieces.ts            ~ What is above what, with real heights
└── ui/
    ├── canvas/Steps.tsx, canvas/LevelLabels.tsx, canvas/StepPreview.tsx  +
    ├── canvas/Openings.tsx, Canvas.tsx, RoomLabel.tsx, useGestures.ts, Fresh.tsx  ~
    ├── panel/LevelPanel.tsx  +
    ├── panel/BuildPanel.tsx  ~
    └── selection/StepToolbar.tsx  +

tests/                       Levels, steps, heights, format, random edits with steps, gestures, speed, tools
design/mockup/index.html, design/README.md  ~ Step 0
```

**Structure Decision**: Same one-way dependencies. Steps and levels belong to one floor, so they go in `plan/`, which still knows of no other floor. Rules may use `steps.ts` but not `levels.ts`, `standing.ts` or `coverings.ts`. The
existing test of the layers checks this too.

## Order of Work

0. **The mockup** 🛑: the step tool, the look of a step and of its lower side, labels, the sign in doors, the settings of a level, and how a whole room gets its height. New rules in `design/README.md`. The owner approves it, or says what
   to change.
1. **The plan with two empty lists**: format 6 with its schema and example, versions. Nothing changes on screen, and all tests pass.
2. **Core of levels**: dividing, heights that follow, the five commands, rules, what stands where, covered and too tall. Random edits have steps from here on. Speed of the core is measured with 10 steps.
3. **Story 4**: drawing, selecting, dragging, typing a distance, deleting, labels, settings. Speed is measured in a browser. The owner tries it against the mockup 🛑.
4. **Story 5**: height of a whole room, the sign in openings, marks with levels, its own ceiling.
5. **Story 6, for levels**: reading, results, refusals, wording, two at work, downloaded and online.
6. **Final checks**: 10,000 random edits on several floors with steps, quickstart, comparison, README and privacy notice, trials with people and an assistant.

Each step ends with all tests passing, a commit and a light tag. Nothing is merged before step 6, because main goes online by itself.

**Part A should be merged before step 1 starts.** It is finished apart from its trials by the owner, can be delivered alone, and the branch would otherwise hold two features.

## Risks

| Risk | Answer |
| --- | --- |
| Heights go to the wrong level after an unusual edit | Tried on 9,710 divisions and joinings. Random edits compare each height with what the specification says, after every edit |
| Users don't find how to lower a whole room | Decided in the mockup, and tried with people (SC-004) |
| "Step" is taken for a stair | The label in the Build panel and its tooltip are part of the mockup. Stairs follow as a feature of their own |
| The plan gets busy with labels and marks | Labels that don't fit appear after zooming in. To be approved in the mockup, on a furnished home, because FR-026 asks for every height |
| The slowest drag passes 50 ms | The biggest risk: it has 1 to 4 ms left today, and all levels take about 2 for each plan that is tried. Only rooms that changed are divided and compared again, which isn't tried yet. Measured in steps 2 and 3, before anything is built on it. If it is still too slow, that drag is made faster first |
| An assistant takes a level for a floor, or raises the wrong side | The instructions explain both words. The answer says where the raised side is |
| A home without steps feels different | No step and no height means no work and no new sign. The existing tests stay as they are, and the owner confirms it (SC-011) |

## Complexity Tracking

No violation to justify.
