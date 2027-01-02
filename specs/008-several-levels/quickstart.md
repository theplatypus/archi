# Quickstart: Check That Floors Work

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These commands work once Part A is implemented. Prerequisites and commands are those of the [first quickstart](../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass before the
checks below.

## Check the shared layer

`npm test -- agent` also covers floors, with no screen. Expect:

- the three new commands and the input `floor` of the others, with descriptions and a JSON Schema
- a floor added above with the same outside walls, and two bedrooms on it, in one transaction. One undo removes all of it
- a wall moved on Floor 1, with the ground floor still the same object
- a wall moved without `floor`: refused, with the list of floors. On a floor that isn't there: refused
- the only floor deleted: refused. A ground floor deleted: the one above becomes it
- ceilings of 250, 250 and 280 cm with 20 cm in between: floors at 0, 270 and 540 cm, also after each change
- a ceiling lowered to 190 cm over a wardrobe of 200 cm: accepted, with a warning
- the saved home reopening identical

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with the approved mockup (`design/mockup/index.html`) beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Archi, look at the top bar | Ground floor, in its place. Everything else is as before |
| 2 | Draw a partition, place a door and a bed. Open the list, Add above, Same outside walls | Floor 1 is shown at the same zoom, with four walls, none locked. The partition and the door are faded under it. No outside wall has a label |
| 3 | Draw a partition near the faded one | It is attracted exactly above it, with a guide |
| 4 | Click and drag the faded partition, away from your own | Nothing is selected or moved |
| 5 | Drag the right wall out by 50 cm, without letting go | The wall of the ground floor appears faded with its name, and "50 cm" |
| 6 | Drag it back | It is attracted to its place, and they look like one wall again |
| 7 | Drag it out again, let go, show the ground floor | Its plan hasn't changed. The wall of Floor 1 is faded, with its name |
| 8 | Select that wall of the ground floor | The distance is shown |
| 9 | Hide the other floors in the list, drag a wall | Nothing faded, no label, and nothing attracts it. Undo doesn't bring them back |
| 10 | Add below, Blank | Basement is shown, empty, with the ground floor faded |
| 11 | In its settings, type 190 as the ceiling height | It lies at -210 cm |
| 12 | Put a wardrobe in a closed room there | It is marked. The label and its settings say "The wardrobe goes up to 200 cm, the ceiling is at 190 cm" |
| 13 | Type 220 as the ceiling height | The mark goes while typing |
| 14 | Name it Cellar, then empty the name | Cellar, then Basement again |
| 15 | Show Floor 1, delete it in its settings | No question. "Floor 1 deleted" with Undo, and the ground floor is shown |
| 16 | Click Undo in the message | Floor 1 is back and shown, with everything on it |
| 17 | Show the basement, undo until Floor 1 changes | Archi shows Floor 1 |
| 18 | Delete floors until one is left | It can't be deleted: "A home needs at least one floor" |
| 19 | On an empty floor, open the list | Same outside walls can't be clicked, and the list says why |
| 20 | Make the window 760 pixels wide and open the chat | The whole top bar fits |

No dialog opens during any of these.

## Check saving, offline

1. Disconnect from the internet and open `dist/archi.html`.
2. Make three floors with a name, other heights, furniture and a locked wall. Save, close the page, open the file. The ground floor is shown, and every floor is the same.
3. Open [contracts/example.archi](contracts/example.archi). It has a basement, a ground floor, Floor 1 and an attic. On the ground floor only the base cabinet and the window over it are marked, in the attic only the wardrobe.
4. Open the [example of furniture](../005-furniture/contracts/example.archi). Archi says that it uses format 3 and keeps the current home.

## Check with an assistant

Connect one as in the [MCP quickstart](../003-mcp-server/quickstart.md), then again in the chat, then online.

| Ask, while the ground floor is shown | Expect |
| --- | --- |
| Which floors does this home have? | All of them, by name, with their areas |
| Add an upper floor with two bedrooms | You stay on the ground floor. The message names the floor. One undo removes it |
| Move the right wall of Floor 1 by 50 cm | It moves there, and the ground floor doesn't |
| Make this wall thicker, with one selected | The one of the ground floor |
| Lower the ceiling of the attic to 190 cm, with a wardrobe of 200 cm there | Done, and the assistant tells you about the wardrobe |
| Delete all floors | The last one is refused, with the reason |
| The same requests with "Look only" | The assistant can read, but changes nothing |

For SC-010, start 10 times from the [example](contracts/example.archi) without its two upper floors, and ask for an upper floor with two bedrooms and a corridor. At least 9 results are right.

## Compare the feel

The project owner goes through rules "Floors of the building" of [design/README.md](../../design/README.md) with both windows side by side, then works for a while in a home with one floor, and confirms that it feels as before
(SC-011). SC-001 and SC-012 need five people who have never used Archi.
