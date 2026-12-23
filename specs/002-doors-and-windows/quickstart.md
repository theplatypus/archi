# Quickstart: Check That Doors and Windows Work

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These commands work once the feature is implemented. Prerequisites and commands are those of the
[first quickstart](../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass
before the checks below.

## Check the shared layer

`npm test -- agent` also covers openings, with no screen. Expect:

- the four new commands listed with a description and a JSON Schema
- a door placed in a free space read from `describe-plan`, and refused where there is none, with its wall
- a door and a window placed by one transaction, removed by one undo
- a wall moved into the window, which is pushed aside, and refused when there is no space left
- the saved project reopening identical

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with the approved mockup (`design/mockup/index.html`)
beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Build, pick Door, move along the bottom wall and across it | The door follows with its distances, and opens towards the pointer |
| 2 | Click | The door is placed and selected, the tool ends |
| 3 | Press Delete, then undo | The door goes and comes back |
| 4 | Slide it towards the middle, then towards a corner | It lands exactly in the middle, with a guide, and stops at the corner |
| 5 | Pull it onto the left wall | It moves there and opens towards the pointer |
| 6 | Drag one of its handles | Only that edge moves |
| 7 | Place a window in the top wall, drag the right wall into it and back without letting go | The window is pushed, then returns to its place |
| 8 | The same, further | The wall stops: "No space for the window" |
| 9 | Draw a partition on the left of the window, drag it to the right of it | The window keeps its place, now in the other room |
| 10 | Drag a top corner upwards | The top wall turns, the window stays in it |
| 11 | Click the width of the window, type 140, choose Left, press Enter | Only the left edge moves |
| 12 | Click a distance, type 50 | The window is 50 cm from that neighbour |
| 13 | Type 5000 as its width | The field says how much space there is |
| 14 | Open the settings of the door, choose Double, Sliding, Single | The sign changes. The width goes 90, 140, 90, 90 |
| 15 | Use the two buttons of the door | The hinges change side, then the swing |
| 16 | Split the top wall beside the window, then try on the window | It splits. On the window, no cut is shown |
| 17 | Lock a wall with a door, slide the door, drag the wall | The door slides, the wall doesn't move and its padlock lights up |
| 18 | Delete a wall with a window, then undo once | Both go, both come back |

No dialog opens during any of these.

## Check saving, offline

1. Disconnect from the internet and open `dist/archi.html`.
2. Place one door of each type, a window and a plain opening. Save, close the page, open Archi and open the file. The
   plan is the same.
3. Open [contracts/example.archi](contracts/example.archi). It shows three doors, two windows and a plain opening, and
   the locked left wall holds one of the windows.
4. Open the [example of the first feature](../001-draw-and-reshape/contracts/example.archi). Archi says that it uses format 1
   and keeps the current plan.

## Compare the feel

The project owner goes through rules 12 to 18 of [design/README.md](../../design/README.md) with both windows side by side,
then drags walls without openings, and confirms that they feel as before (SC-007). SC-001 is timed with someone who has
never used Archi.
