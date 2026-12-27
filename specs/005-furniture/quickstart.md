# Quickstart: Check That Furniture Works

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These commands work once the feature is implemented. Prerequisites and commands are those of the
[first quickstart](../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass before the checks
below.

## Check the shared layer

`npm test -- agent` also covers furniture, with no screen. Expect:

- the four new commands listed with a description and a JSON Schema
- a wardrobe placed against a wall by its distance along it, and a bed by its middle and angle
- the same refused inside a wall, with the piece and the wall
- a base cabinet of 90 cm under a window at 70 cm: accepted, and listed in `coverings`. At 90 cm: not listed
- a wall moved into a piece, which moves aside, and refused when there is no space left
- four pieces placed by one transaction, removed by one undo
- the saved project reopening identical

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with the approved mockup (`design/mockup/index.html`) beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Furnish, Kitchen, and click 80 beside Base cabinet | A cabinet of 80 × 60 follows the pointer |
| 2 | Move along the walls, then click by the top wall | It turns its back to each wall. It is placed and selected, the tool ends |
| 3 | Place a sink unit and a cooker beside it | They line up without a gap |
| 4 | Press Delete, then undo | The cooker goes and comes back |
| 5 | Drag the cabinet to the middle, along a wall, into a corner, then beyond the home | It is never in a wall. It turns back when it leaves the wall |
| 6 | Hold Alt and drag it to a wall | It doesn't turn |
| 7 | Use Turn, the round handle, a side handle, Copy | A quarter turn. Any angle, with stops every 15°. The opposite side stays. A second one beside it |
| 8 | Place a window in the top wall, open its settings, type 70 as the height above the floor | It is at 70 cm |
| 9 | Drag the cabinet under it | Both get stripes and a sign during the drag. The label says "The base cabinet is 90 cm high, the window starts at 70 cm" |
| 10 | Let go, then open the settings of each | Nothing was asked. Both give the reason |
| 11 | Type 90 for the window | Both marks go. Undo brings them back |
| 12 | Put a wall cabinet over the cabinet, click there twice | The wall cabinet is selected, then the one below |
| 13 | Put a wardrobe in front of a door | Both are marked: "The wardrobe is in front of the door" |
| 14 | Drag the right wall into a sofa and back without letting go | The sofa moves aside, then returns to its place |
| 15 | Let go beyond it, then undo once | The wall and the sofa are back |
| 16 | Drag a partition past the sofa | The sofa stays, now in the other room |
| 17 | Fill a small room with a bed, then make the room smaller on all sides | The wall stops when no room has space: "No space for the double bed" |
| 18 | Click the distance of a piece to a wall, type 50 | It is 50 cm from that wall |
| 19 | In its settings, pick another usual size, then type 2000 as its width | The size changes, its back stays at the wall. Then "From 10 to 1 000 cm" |
| 20 | Lock the wall behind it, drag the piece | The piece moves |
| 21 | Delete that wall | The piece stays |

No dialog opens during any of these.

## Check saving, offline

1. Disconnect from the internet and open `dist/archi.html`.
2. Furnish two rooms, with one piece at an angle and one that covers a window. Save, close the page, open Archi and open the file. The plan and its marks
   are the same.
3. Open [contracts/example.archi](contracts/example.archi). It shows a kitchen with a wall cabinet over the sink unit, a table at an angle with a
   chair, a bedroom, and a bench outside. Only the base cabinet and the window above it are marked.
4. Open the [example of openings](../002-doors-and-windows/contracts/example.archi). Archi says that it uses format 2 and keeps the current
   plan.

## Check with an assistant

Connect one as in the [MCP quickstart](../003-mcp-server/quickstart.md), then again in the chat.

| Ask | Expect |
| --- | --- |
| What furniture is in the kitchen? | Its pieces, by name or kind |
| Put a wardrobe against the left wall of the bedroom | It appears at once. One undo removes it |
| Select a piece, then: make this one 20 cm wider | It knows which one, and changes it |
| Put a chest of drawers under the low window | It is placed and marked, and the assistant tells you why |
| Put a sofa inside the wall | Refused, with the reason. Nothing changes |
| The same requests with "Look only" | The assistant can read, but changes nothing |

For SC-009, start 10 times from a bedroom with a door and a window at 60 cm, and ask to furnish it with a bed, a wardrobe and a chest of drawers.
At least 9 results have no mark.

## Compare the feel

The project owner goes through rules 37 to 45 of [design/README.md](../../design/README.md) with both windows side by side, then drags walls in an empty
plan, and confirms that they feel as before (SC-011). SC-001, SC-003 and SC-010 need people who have never used Archi.
