# Quickstart: Check That Window Openings Work

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These commands work once the feature is implemented. Prerequisites and commands are those of the
[first quickstart](../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass before the checks below.

## Check the shared layer

`npm test -- agent` also covers windows, with no screen. Expect:

- a window placed without a side opens into the room, in each of the four walls of the starting room and whichever way the wall runs
- between two rooms and without a room, it opens to the `right`
- each type set in turn, with the same sizes and place, and the earlier hinges, side and `alsoTilts` found again
- moved to the opposite wall: still into the room. One that opened outwards still does
- `tilting` for a door, `alsoTilts` for a door and `type` for a plain opening: refused, with the plan as it was
- the saved project reopening identical, and a window without `type` refused as damaged

Random edits compare how each window opens before and after every edit that wasn't about it (SC-006).

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with the approved mockup (`design/mockup/index.html`) beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Pick Window and point at the top wall from inside, then from outside | Two leaves that open into the room, both times |
| 2 | Click, then drag it along the wall and by one edge | The leaves and their arcs follow. The sizes are outside, the toolbar is past the leaves |
| 3 | Draw a partition, pick Window and cross it with the pointer | The window opens to the side of the pointer |
| 4 | Drag the first window to the bottom wall, then the left one, without letting go | It opens into the room each time |
| 5 | In its settings, choose each way of opening | Five different signs. The width and the place don't change |
| 6 | One leaf, then the hinge button | The hinges change side |
| 7 | Sliding, then the same button | It slides the other way |
| 8 | The side button | It opens outside, and the sizes go inside |
| 9 | Fixed | No hinge button and no side button |
| 10 | One leaf again | It has the hinges and the side of steps 6 to 8 |
| 11 | Switch *Also tilts* on | The sign changes, and the leaf stays |
| 12 | Undo until the window is as in step 2 | One step for each change |
| 13 | Two leaves, width 140, height 215, height above the floor 0 | A French window, which doesn't look like a double door |
| 14 | Put a chest of drawers in front of it | Both are marked. The leaves over the chest change nothing |
| 15 | Split its wall beside it, move the halves, put a room on the other side | It opens as before |
| 16 | Zoom out until the whole plan is small | A fixed window can still be told from the others |

No dialog opens during any of these.

## Check saving, offline

1. Disconnect from the internet and open `dist/archi.html`.
2. Place one window of each kind, one of them opening outside and one that also tilts. Save, close the page, open Archi and open the file. All are as before.
3. Open [contracts/example.archi](contracts/example.archi). It has one window of each kind, a French window in the bedroom, and one that opens outside.
4. Open the [example of furniture](../005-furniture/contracts/example.archi). Archi says that it uses format 3 and keeps the current plan.

## Check with an assistant

Connect one as in the [MCP quickstart](../003-mcp-server/quickstart.md), then in the chat, then online.

| Ask | Expect |
| --- | --- |
| How do the windows of the bedroom open? | The right answer for each |
| Make all the bedroom windows open into the room, with two leaves | They change at once and are outlined. One undo takes it back, if it was one change |
| Select a window, then: put the hinges of this one on the other side | It knows which one, and changes it |
| Add a French window to the terrace side of the living room | A window at 0 cm above the floor, opening into the room |
| Make the front door tilt | It says that a door can't |

**SC-008**: the second request, 10 times on plans with windows in several rooms. The right windows, and only they, change at least 9 times.

**Online**: open the page of the version before, update the relay, then ask for an assistant. The page asks to save and reload.

## Check with people

- **SC-001**: someone new to Archi places a window with one leaf that opens into the room, with its hinges on a given side, in under 1 minute.
- **SC-003**: five people look at the plan of step 3 above and say which windows open like a door, to which side, and which one doesn't open. At least 4 are right.
- **SC-009**: the project owner compares the signs and the buttons with the mockup.
