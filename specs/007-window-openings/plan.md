# Implementation Plan: Window Openings

**Branch**: `claude/window-openings-config-c6e5d5` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-window-openings/spec.md`

## Summary

Windows show how they open, and users choose it: one leaf, two leaves, sliding, tilting or fixed, with hinges, a side, and "Also tilts".

A window gets **the same fields as a door**, plus one. So the commands, the undo, the toolbar buttons, the file and the tools for assistants all exist
already and only grow. The one new idea in the core is the **inside of a wall**, which makes a new window open into the room for the screen and for assistants
alike. How a window opens is only shown: no rule about the plan looks at it, so it can't stop any edit.

The stack, the layers and the session stay as they are. There is no new command, no new mode of the editor and no new dependency.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 24 for the tools

**Primary Dependencies**: Unchanged: React 19.3, Radix 1.9, Zod 4, Vite 8.4, MCP SDK 2.6

**Storage**: Project files (`.archi`), now format 4. Formats 1 to 3 are refused

**Testing**: Vitest with fast-check, Playwright, Oxlint

**Target Platform**: Chrome and Edge on a computer, downloaded or online. Safari and Firefox work, but each save downloads a copy

**Project Type**: Web application, with local tools and a relay for assistants

**Performance Goals**: Each pointer movement shown within 50 ms with 50 walls, 30 openings and 60 pieces (SC-007). The inside of a wall comes from rooms that are already
worked out for the plan, and each window adds a few lines to the drawing

**Constraints**: Works offline from a file on disk. No dialog. No new zone on screen. Main goes online by itself, so nothing is merged half done

**Scale/Scope**: 3 commands changed, 4 fields on one element, 5 signs, 1 panel, 1 toolbar

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass, 2D only | Pass, 2D only | Usual floor plan signs, in Archi's own look |
| II. Shared Project Model | Pass, 3D not yet | Pass, 3D not yet | Four fields on the window of the one plan, which 3D will need |
| III. Local MCP Integration | Pass | Pass | The existing tools read and change them, on the user's computer, with their descriptions updated |
| IV. Authorization and Edit Integrity | Pass | Pass | Only through the shared commands, with the same permission, checks and undo |
| V. Project and Tool Compatibility | Pass | Pass | Format 4, older ones refused with a message and no migration code. New version of Archi and new number for the relay |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | All in the one file on disk. The new format is documented |
| VII. Free by Default | Pass | Pass | No lock. The inside only chooses the first side, and one click changes it |
| VIII. Uninterrupted Dragging | Pass | Pass | Leaves follow at every movement. How a window opens never stops a gesture |
| IX. One Stable Screen | Pass, with the mockup to be approved | Pass | No new zone. [contracts/editor.md](contracts/editor.md) names the zone of every control. Mockup approved on 2027-01-01 |

**Result**: no violation. The parts marked "not yet" belong to later features, as the constitution allows.

**Checks the constitution requires**: saving and reopening, real pointer gestures in a browser, no lock on a new room, one undo after a drag, comparison with the
mockup, an offline run, and for each changed tool an accepted and a refused call, with the change and its undo in the editor. All are in [quickstart.md](quickstart.md), and
all but the comparison are also automated.

## Project Structure

### Documentation (this feature)

```text
specs/007-window-openings/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices and alternatives
├── data-model.md        # The window, its side, what the editor works out
├── quickstart.md        # How to check that the feature works
├── contracts/           # What this feature changes in the earlier contracts
│   ├── commands.md
│   ├── tools.md         # What assistants get, and versions
│   ├── editor.md
│   ├── project-file.md  # Format 4
│   ├── project-file.schema.json
│   └── example.archi
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

### Source Code (repository root)

Every file exists already. Everything that isn't listed stays as it is.

```text
design/
├── mockup/index.html        ~ Signs, settings and buttons of a window. Approved first
└── README.md                ~ Rules for windows

src/
├── core/
│   ├── plan/
│   │   ├── model.ts         ~ Fields of a window, and which type uses which
│   │   └── openings.ts      ~ The inside of a wall at a place
│   ├── commands/
│   │   ├── command.ts       ~ Types of a window
│   │   ├── place-opening.ts ~ Defaults of a window, its side, what is refused
│   │   ├── set-opening.ts   ~ The new fields. The usual width stays for doors
│   │   ├── move-opening.ts  ~ The side on another wall
│   │   └── describe-plan.ts ~ Description only
│   ├── format.ts            ~ Format 4
│   └── index.ts             ~
├── bridge/relay.ts          ~ Number 2
├── mcp/wording.ts           ~ Only if the trial of SC-008 asks for it
├── editor/
│   ├── openings.ts          ~ Side while placing and dragging, how far an opening comes out, side of its sizes
│   └── store.ts             ~ Type, hinges, side and "Also tilts" for windows too
└── ui/
    ├── canvas/Openings.tsx  ~ The five signs
    ├── panel/OpeningPanel.tsx         ~ Way of opening, "Also tilts"
    ├── selection/OpeningToolbar.tsx   ~ Hinges and side of a window
    ├── selection/place.ts   ~ Past what comes out of the wall, for any opening
    └── theme.css            ~

tests/
├── core/    opening commands, format, agent, random edits
├── editor/  placing, sliding, opening settings, changes
├── bridge/  the fingerprint for number 2
├── mcp/     one accepted and one refused call for each changed tool
└── e2e/     openings, files, covering, speed, assistant changes

package.json                 ~ 0.4.0
README.md                    ~ Format 4, and what windows can do
```

The tests that read the example of furniture take the new one, and that example becomes one of the files that are refused.

**Structure Decision**: Same package and same one-way dependencies: `ui` → `editor` → `core`. The search for the side of a room moves from the editor to the core, because
commands now need it. No file is added: windows go where doors are, so that both stay alike.

## Order of Work

The stories are those of the [specification](spec.md).

1. **Mockup**: the five signs, "Also tilts", the settings and the toolbar, with furniture under some windows. **The project owner approves it before step 3.**
2. **Core**: the fields, the inside, the three commands, format 4, the new versions. Random edits have windows of every type from the first day. The format comes now, so that no
   version of Archi ever saves a window without the way it opens.
3. **Story 1**: the signs, the side while placing and dragging, sizes and toolbar out of the way, saving and reopening.
4. **Story 2**: settings, buttons, undo.
5. **Story 3**: a French window through the settings, with furniture in front of it. Mostly checks.
6. **Story 4**: descriptions of the tools, one accepted and one refused call for each, the trial of SC-008.
7. **Final checks**: speed, 10,000 random edits, quickstart, trials with people, README.

Each step ends with all tests passing, a commit and a light tag. Step 2 doesn't touch the screen, so it can begin while the mockup is being looked at.

## Risks

| Risk | Answer |
| --- | --- |
| Leaves make the plan too busy, above all over furniture | Seen in the mockup before anything is built, with furniture under the windows. Lighter lines are the first answer |
| Sizes that move outside surprise users or collide with other sizes | Same rules as for doors. The mockup shows it, and the tests on sizes also run with windows |
| A new window opens outside | One function decides for the screen and for assistants. SC-004 checks every wall, in both directions, and attached walls |
| An assistant mixes up left, right and the room | The description says how to find it in the sizes of a room. SC-008 checks it. If it fails, `describe-plan` can name the room that a window opens into |
| Merging puts format 4 online at once | The branch is merged only when all is done. The README says that earlier projects can't be opened, which the user accepted until 1.0 |

## Complexity Tracking

No violation to justify.
