# Implementation Plan: 3D View

**Branch**: `claude/speckit-3d-view-734b34`, on top of [several levels](../008-several-levels/plan.md), with its [part B](../008-several-levels/part-b/plan.md), finished, merged here from main on 2027-01-02 | **Date**: 2027-01-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-3d-view/spec.md`, all six stories

## Summary

The same home as on the plan, seen with its heights. Users turn around it, select and change things, pull furniture with three arrows, see all floors stacked, and walk through the rooms.

The project, the commands and the tools for assistants **don't change**. The 3D view is worked out from the home that the editor shows, including what is being typed or dragged, in **parts** that are kept while nothing they are made from changes. So undo, other floors and assistants need no code of their
own. Pulling furniture is one new gesture that tries the existing commands, like every other gesture.

It is drawn by **Three.js**, the only new dependency of the page, in a single file of ours. See the [research](research.md#1-what-draws-the-3d-view).

## Decisions

| | Decision | |
| --- | --- | --- |
| D1 | Three.js draws the 3D view | Chosen by the project owner on 2027-01-02, after [a trial](research.md#trial-with-both) of it and of a renderer of our own. The larger page is accepted. Confirmed the same day, after the same trial of [Babylon Lite](research.md#babylon-lite) |
| D2 | Floors and levels within a floor are merged together, before this feature | Decided on their branch on 2027-01-02. So 3D shows levels from the start (FR-036). Merged into this branch unfinished at first, and again from main the same day, finished, before any 3D code was written |

## Technical Context

**Language/Version**: TypeScript 7.1

**Primary Dependencies**: New: Three.js 0.188.0, with `@types/three` for building. Unchanged: React 19.3, Radix 1.9, Zod 4, Vite 8.4

**Storage**: Project files unchanged, format 6. One setting of the user in `localStorage`

**Testing**: Vitest with fast-check, Playwright, Oxlint

**Target Platform**: Chrome and Edge on a computer, downloaded or online. Safari and Firefox have WebGL 2 too

**Project Type**: Web application, with local tools and a relay for assistants

**Performance Goals**: With a floor of 50 walls, 30 openings and 60 pieces: 3D appears within 1 s, a change within 100 ms, each movement of a pulled piece within 50 ms (SC-005). With 5 such floors, 30 images per second on an ordinary laptop (SC-006). The mockup reached 60 per second on a
fast one, and 86 ms for the slowest changes, because it works out everything again each time

**Constraints**: Works offline from one file on disk, and under the strict content policy of the online page. No new zone on screen. The page grows from 230 to 363 kB when compressed, and stays quick to open: nothing is drawn or prepared in 3D before the first click on it. Main goes online by itself, so nothing is merged half done

**Scale/Scope**: No new command. 1 new gesture, 1 new view, 39 shapes of furniture, 9 types of openings, 1 dialog with the first setting. 17 new source files

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Before research | After design | How the design meets it |
| --- | --- | --- | --- |
| I. 2D and 3D Home Design | Pass | Pass | This feature delivers the 3D part. Same home, and a look of Archi's own |
| II. Shared Project Model | Pass | Pass | The 3D view is worked out from the one home and stores nothing. Whatever is accepted shows in both views |
| III. Local MCP Integration | Pass | Pass | No tool changes. What assistants do shows in 3D, and the editor still works without them |
| IV. Authorization and Edit Integrity | Pass | Pass | Every change in 3D is an existing command in the one history. A test checks that no file of the 3D view changes a home in another way |
| V. Project and Tool Compatibility | Pass | Pass | No change of format or tools |
| VI. Offline Operation and Plan Portability | Pass, export not yet | Pass, export not yet | Three.js is inside the one file, without a server or a download. Export is a later feature |
| VII. Free by Default | Pass | Pass | Nothing in 3D locks. Lining up only decides where a pull ends |
| VIII. Uninterrupted Dragging | Pass | Pass | A pulled piece follows all the time, stays at the last possible place with a reason, and is one step to undo. Escape takes it back. No dialog |
| IX. One Stable Screen | Pass | Pass | Mockup approved on 2027-01-02. No new zone. [contracts/editor.md](contracts/editor.md) names the zone of every control |

**Result**: no violation. Only the export of VI doesn't apply yet, as the constitution allows.

**Checks the constitution requires**: real pointer gestures in a browser, no dialog and one undo for a pull, comparison with the mockup, an offline run, and saving and reopening after a change in 3D. All are in [quickstart.md](quickstart.md), and all but the comparison are also automated. Accepted and
refused calls of tools aren't needed, because no tool changes. That their changes show in 3D is tested.

## Project Structure

### Documentation (this feature)

```text
specs/009-3d-view/
├── spec.md
├── plan.md              # This file
├── research.md          # Choices, measurements and alternatives
├── data-model.md        # Scene, viewpoint, the new gesture, the setting
├── quickstart.md        # How to check that 3D works
├── contracts/
│   ├── editor.md        # Controls, pointer, keys, messages
│   ├── shapes.md        # What everything looks like
│   └── commands.md      # That nothing changes, and which commands 3D uses
├── checklists/requirements.md
└── tasks.md             # Written by /speckit-tasks
```

### Source Code (repository root)

New files are marked `+`, changed ones `~`. Everything else stays as it is, all of `src/core/`, `src/mcp/`, `src/bridge/` and `src/relay/` included.

```text
src/
├── editor/
│   ├── solid/
│   │   ├── shapes.ts        + Blocks and faces as triangles and lines
│   │   ├── furniture.ts     + The 39 kinds
│   │   ├── walls.ts         + Walls with their holes, joints, feet, doors and windows
│   │   ├── levels.ts        + Floors of rooms at their heights, sides of steps
│   │   ├── scene.ts         + All parts of the shown home, and which ones are kept
│   │   ├── colours.ts       + The only place with colours
│   │   ├── viewpoint.ts     + From outside and inside, limits, Fit, from and to the screen
│   │   ├── looking.ts       + What is under the pointer, which walls are in the way
│   │   └── walking.ts       + Where a person can be
│   ├── pulling.ts           + The gesture with the arrows
│   ├── preferences.ts       + What the user prefers, kept in the browser
│   ├── piece-snapping.ts    ~ Shares its lines
│   ├── store.ts             ~ Which view is shown, viewpoints, going inside, pulling, the plan for tools
│   ├── carry-on.ts          ~ The new modes
│   └── shortcuts.ts         ~ Escape inside
└── ui/
    ├── solid/
    │   ├── SolidView.tsx    + The 3D view in place of the plan
    │   ├── renderer.ts      + Three.js, and nothing else
    │   ├── useSolidGestures.ts  + Pointer, wheel and keys
    │   ├── SolidMarks.tsx   + Names, signs, guides, what an assistant changed
    │   └── Arrows.tsx       + The three arrows
    ├── view-bar/ViewBar.tsx, Scale.tsx  ~ 2D, 3D, Go inside. No scale in 3D
    ├── selection/           ~ Toolbars find their place in both views. No size fields in 3D
    ├── top-bar/Settings.tsx + The dialog
    ├── top-bar/ProjectMenu.tsx, TopBar.tsx  ~ Settings…, and Sizes greyed out
    └── App.tsx, theme.css   ~

tests/
├── editor/solid/  shapes, scene, viewpoint, looking, walking, random homes, which files may use which
├── editor/  pulling, preferences, switching between the views
└── e2e/     solid.spec.ts, solid-furniture.spec.ts, solid-inside.spec.ts, and more cases in files, screen, build, online, speed and assistant tests

playwright.config.ts         ~ Only if Chrome on GitHub needs to be told to draw without a graphics card
package.json                 ~ 0.7.0, three and @types/three
README.md                    ~ The 3D view
```

**Structure Decision**: Same package and the same one-way dependencies: `ui` → `editor` → `core`. `editor/solid/` only has functions that work without a browser, and doesn't know the store. `renderer.ts` doesn't know homes, and no other file uses Three.js. Tests check all of it.

## Order of Work

The stories are those of the [specification](spec.md).

0. **Start**: merge several levels, and put this branch on top. Join both mockups, show levels in 3D, and have that approved. Try a page with WebGL 2 on GitHub's computers, because all later browser tests depend on it. Add Three.js, and check the licence in the built pages, their size and that they work offline.
1. **Base**: shapes, walls with holes, levels, viewpoint, scene with kept parts, renderer. Random homes compare it with the project to within 1 mm.
2. **Story 1, seeing the home**: 2D and 3D, turning, moving, zoom, Fit, walls in the way, all furniture, marks, the empty floor, no WebGL. Settings with the direction of turning. Users can already work with this.
3. **Story 2, selecting and changing**: clicks, toolbars, settings that show while typing, tools that lead back to the plan.
4. **Story 3, pulling furniture**: the gesture first, without a screen. Then the arrows. The project owner tries it against the mockup.
5. **Story 4, several floors**: floors below, basements, heights that change. Speed with 5 floors is measured here, also on an ordinary laptop.
6. **Story 5, assistants**: outlines of changes, waiting during a pull, a viewpoint that stays.
7. **Story 6, standing in a room**: choosing the place, looking, walking, going out.
8. **Final checks**: 1,000 random edits with switches, quickstart, trials with five people, README.

Each step ends with all tests passing, a commit and a light tag. Nothing is merged before the final checks. If story 6 is put off, they come before step 7, and story 6 is merged later by itself.

## Risks

| Risk | Answer |
| --- | --- |
| Several levels changes before it is merged | Only `Home`, `liesAt`, ceilings, `tooTallIn`, `levelsIn`, `partsOfStep`, `underPiece` and `ceilingAbove` are used. Checked when the tasks were written, and again after the merge |
| Levels within a floor aren't in the approved 3D mockup | They are added to it and approved in the first phase, before anything is built. Floors of rooms, furniture, walls and the eyes take their height from `levelsIn` and `underPiece` |
| GitHub's computers can't draw WebGL | Tried in step 0. If a switch of Chrome doesn't help, tests with a picture run on the owner's computer before each merge, and all others stay on GitHub |
| An ordinary laptop is too slow | Measured in step 5, not at the end. First answers: fewer edges on the floors below, and drawing them at normal resolution while turning |
| Computers without a graphics card | It works where the browser allows it, at about 6 to 11 images a second. Otherwise one sentence and the plan. The README says so |
| Surfaces that lie close together mix into patches, in large homes seen from far away | The nearest distance drawn grows with that of the viewpoint. A test with 5 floors looks at points of the floor |
| Kept parts get old and show something wrong | Random edits compare them with a fresh scene after each step (SC-007) |
| The arrows are hard to understand | The mockup was approved with them. SC-011 checks it with five people |
| The page gets larger and larger | A test fails when the compressed page goes over 400 kB online, or 420 kB downloaded |
| A new version of Three.js changes the look or breaks something | Its version is pinned. It is only used in `renderer.ts`, and tests look at points of the picture |

## Complexity Tracking

No violation to justify.
