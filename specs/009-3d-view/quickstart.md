# Quickstart: Check That the 3D View Works

**Spec**: [spec.md](spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md) | **Shapes**: [contracts/shapes.md](contracts/shapes.md)

These commands work once the feature is implemented. Prerequisites and commands are those of the [first quickstart](../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass before the checks below.

## Check without a screen

`npm test -- solid pulling preferences` covers this. Expect:

- in 1,000 random homes, every wall, opening and piece within 1 mm of the project, in place, size and height
- after 1,000 random edits, undos and switches, the same scene as one made afresh, and a home that switching alone never changed
- a piece that is pulled: only the other parts are the same objects as before
- each of the 39 kinds inside its box at its smallest, usual and largest size
- arrows: only the place on the line changes, and `move-piece` accepts the same place on the plan
- the same descriptions of all tools as before

## Check by hand

Use the built `dist/archi.html`, opened with a double click and with the internet disconnected, with the approved mockup (`design/mockup/index.html`) beside it. Open a furnished home with a basement, a ground floor and an upper floor, a cabinet that covers a window, and a window of each type.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Show the ground floor, click 3D | The view tilts out of the plan. The whole floor is in sight, with the bottom of the plan nearest |
| 2 | Drag to the right, on the ground, a wall and a piece | The near side goes right each time. Nothing moves in the home, and there is nothing new to undo |
| 3 | Turn all around | Walls in the way fade, and their foot and openings stay. No flicker |
| 4 | Shift and drag, zoom, arrow keys, Fit | As in the contract. The home can't be lost |
| 5 | Compare windows, doors and furniture with the mockup | The same look. Every type of window can be told |
| 6 | Click the cabinet with the amber mark, open its settings, type a lower height | It shrinks while typing. The mark goes as soon as it is low enough |
| 7 | Undo, click 2D | As before, and still selected |
| 8 | In 3D again, pull the sofa by each arrow along the floor | It only moves along that line, with the distance. It lines up with a guide, and not with Alt |
| 9 | Pull it against a wall and further | It stays at the wall with a reason, then goes on in the next room. It never leaves the home |
| 10 | Pull a wall cabinet up | The height is shown. It stops at the ceiling. Its place on the plan is the same |
| 11 | Press Escape during a pull, then pull and undo once | Back where it was, both times |
| 12 | Choose the door tool in Build | The plan is shown, with the tool |
| 13 | In 3D, show the upper floor, then the basement | The upper floor stands on the ground floor. The basement is alone, and open from above |
| 14 | Change the ceiling height of the ground floor | Its walls follow while typing |
| 15 | Go inside, click the floor of a room, look around, walk through the door and against a wall | As in the contract. The ceiling is there. Escape leads back to the same view |
| 16 | Settings…, The viewpoint follows the pointer, drag. Reload the page | It turns the other way, also after reloading |
| 17 | Save, open the file again | The same home. The plan is shown |
| 18 | Empty the floor, click 3D | The sentence, and the way back |
| 19 | Make the window as small as possible, online also with the smallest size allowed | Nothing lies over anything else |

Then start Chrome with `--disable-3d-apis`, and click 3D. Expect one sentence, the plan, and everything else working.

## Check with an assistant

With 3D open and an assistant connected, downloaded and online:

1. Ask for a bedside table. It shows at once with an outline, and the view doesn't move.
2. Ask for something impossible, such as a bed inside a wall. Nothing changes.
3. Ask again while holding an arrow. The change comes after letting go.
4. Undo in Archi. It is gone in both views.

## Check the speed

`npx playwright test --project=speed` measures SC-005 and SC-006 with 5 floors of 50 walls, 30 openings and 60 pieces. Run it once on an ordinary laptop that is some years old, on battery, and write both results in `validation.md`.

## Try it with people

Five people who don't know Archi, as in SC-001, SC-002, SC-004 and SC-011. Don't help. Write down what they try first when they want to move the sofa.
