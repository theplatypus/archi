# Quickstart: Check That the Feature Works

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These commands work once the feature is implemented.

## Prerequisites

Node 24, Google Chrome and Microsoft Edge. Once saving is built, the browser tests also need WebKit, which
`npx playwright install webkit` downloads once.

## Run

| Command | Does |
| --- | --- |
| `npm install` | Installs the tools. The only step that needs the internet |
| `npm run dev` | Opens Archi while developing |
| `npm run build` | Produces `dist/archi.html`, which opens with a double click |
| `npm run check` | Types and lint |
| `npm test` | Tests of the core, including 10,000 random edits and the agent test |
| `npm run test:e2e` | Builds, then tests real pointer gestures in Chrome and Edge |

Everything must pass before the checks below.

## Check the shared layer

`npm test -- agent` builds a home with no screen, using only the [registry](contracts/commands.md) and the
[session](contracts/session.md). Expect:

- every command listed with a description and a JSON Schema
- two named rooms created by one transaction, removed by one undo
- a dry run that changes nothing, revision included
- a transaction whose second command is impossible, refused as a whole, naming that command
- an outdated `baseRevision`, or another `sessionId`, refused
- each step in the history marked with its origin
- the saved project reopening identical

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with the approved mockup
(`design/mockup/index.html`) beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Archi | A room of 1,000 × 800 cm, 80.0 m², no padlock |
| 2 | Drag the left wall 100 cm to the right | Inside width 900 cm, corners still square |
| 3 | Drag a corner, press Escape before releasing | The angle shows, then the plan returns |
| 4 | Undo once | Back to 80.0 m² |
| 5 | Click the 1,000 cm size, type 850, press Enter | The right wall moves, the left one doesn't |
| 6 | Split the left wall, drag the top half inwards | A connecting wall appears. Dragging back removes it |
| 7 | Draw a partition from top to bottom, name both rooms, drag it close to one side | Each room keeps its own name |
| 8 | Lock the right wall, try to drag it | Nothing moves, the padlock lights up, no dialog |
| 9 | Drag one wall towards another until it stops | It stops before they overlap, with a short reason |
| 10 | Start again from Blank and draw a closed room, typing 400 for one wall | The typed wall is exactly 400 cm |

## Check saving, offline

1. Disconnect from the internet and open `dist/archi.html`.
2. Make a plan with two named rooms and a locked wall. The unsaved mark appears.
3. Save it on the desktop. The system's save window opens and the mark disappears.
4. Change something and save again. The same file is updated, without a window.
5. Close the page, open Archi again, and open the file. The plan is the same.
6. Change something and close the page. The browser warns you.
7. Open [contracts/example.archi](contracts/example.archi). It shows a 31.7 m² kitchen and a 47.7 m² living
   room, and the left wall is locked.
8. Copy that file, change `"version": 1` to `99`, and open the copy. Archi names the unsupported format and
   keeps the current plan.
9. In Safari, save and open once. Saving downloads a new copy.

## Compare the feel

The project owner goes through "Behaviour to keep" in [design/README.md](../../design/README.md) with both
windows side by side, and confirms each point (SC-008). SC-001 and SC-002 are timed with someone who has
never used Archi.
