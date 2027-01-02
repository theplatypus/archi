# Quickstart: Check That Levels Work

**Spec**: [spec.md](../spec.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

These checks work once Part B is built. Commands and prerequisites are those of the [first quickstart](../../001-draw-and-reshape/quickstart.md). `npm run check`, `npm test` and `npm run test:e2e` must pass first.

## Check the shared layer

With no screen, expect:

- a step from wall to wall: two levels, the smaller one at +15 cm. Name, area and wall sizes of the room stay the same
- a closed step: its inside is a level. A wall across it: four levels, and two again once that wall is deleted
- a step crossing another one: refused. One that leaves its room: refused
- a wall with an attached step made shorter than that place: refused, with "There is a step here"
- a step deleted between -30 cm on 20 m² and 0 on 30 m²: one level at 0
- a partition dragged far into the next room, between two heights: both rooms keep theirs
- a level at +240 cm under a ceiling of 250 cm, then the ceiling lowered to 230 cm: refused, and the level is named
- a window at 90 cm above the floor beside a level that goes up 20 cm: its place is the same, and it is at 70 cm. Back again: 90 cm
- a door, and both rooms beside it 30 cm lower: it is 30 cm above the floor. Set to 0, it stands there
- all combinations of level, sill and furniture heights: marked exactly when the real heights meet (SC-005)
- the saved home reopening identical, and a file in format 5 refused

## Check by hand

Use the built `dist/archi.html`, with the approved mockup beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | In the starting room, draw a step from the top to the bottom wall | The smaller side is selected at 15 cm, ready to type |
| 2 | Type -30 | The label says -30 cm, and the marks point to that side. The room is still 80.0 m² |
| 3 | Drag the step | Both sides follow, without a dialog. One undo brings it back |
| 4 | Drag the top wall | The end of the step stays on it |
| 5 | Draw a closed step in the other side | Its inside is a level |
| 6 | Drag a corner of it, then towards the first step | It stops before, with "Steps can't cross" |
| 7 | Select the first step, type its distance to the left wall | It goes there |
| 8 | Delete it | One level, at the height of the larger side |
| 9 | In a room without steps, click its name, then Height, and type -15 | The whole room is lower. The door to the next room shows the step |
| 10 | Put a wardrobe of 215 cm on a platform, and raise it to 60 cm | The platform is raised, and the wardrobe marked: up to 215 cm, the ceiling at 190 cm |
| 11 | Back to 30 cm | The mark goes while typing |
| 12 | Give a level at +135 cm a ceiling of 250 cm | It has 250 cm up to the ceiling. Nothing else moves |
| 13 | Put a chest of drawers that fits under a window, then drag it onto a platform | It is marked when it gets too high |
| 14 | Raise a platform beside a window from 20 to 60 cm | The window isn't marked. Its settings say 40 cm less above the floor |
| 15 | Lower the rooms on both sides of a door, open its settings and type 0 | It was above the floor, and stands on it again |
| 16 | Draw a partition across a step, then delete it | The step is as before |
| 17 | Delete the partition on which a step ends | The step is dashed. Drag its end to a wall: it divides the room again |
| 18 | Start a step, press Escape | Nothing was added |
| 19 | Add a floor above with the same outside walls | It has no steps, and shows none of those below |
| 20 | Draw in a home without steps for a while | As before this feature (SC-011) |

## Check with an assistant

| Ask | Expect |
| --- | --- |
| Make the living room 30 cm lower | The whole room, without a step drawn |
| Add a platform of 2 by 3 metres in the corner, 20 cm high | That corner, at +20 cm. One undo removes it |
| Lower the left half of this room by two steps of 15 cm | Two steps, or a single one of 30 cm if the assistant says so |
| Raise the platform to 60 cm, with a tall wardrobe on it | Done, and it tells you about the wardrobe |
| The same with "Look only" | Nothing changes |

SC-004 needs five people who have never used Archi.
