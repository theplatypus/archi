# Data Model: Several Levels, Part A

**Spec**: [spec.md](spec.md) | **File format**: [contracts/project-file.md](contracts/project-file.md)

This adds to the data models of [walls](../001-draw-and-reshape/data-model.md), [openings](../002-doors-and-windows/data-model.md),
[furniture](../005-furniture/data-model.md) and [window openings](../007-window-openings/data-model.md). Lengths are in millimetres.

## Stored

### Home

| Field | Meaning |
| --- | --- |
| `floors` | 1 to 20 floors, from the lowest to the highest |
| `ground` | The id of the ground floor, which is one of them |

A new project has one floor, `s1`, with the starting room of today.

### Floor

| Field | Meaning |
| --- | --- |
| `id` | Unique in the home, such as `s2` |
| `name` | 1 to 60 characters, without spaces around it. Missing when the user gave none |
| `ceiling` | 1,000 to 10,000, and 2,500 at first. From the floor up to its ceiling |
| `thickness` | 0 to 1,000, and 200 at first. From its ceiling up to the floor above |
| `plan` | Its corners, walls, openings, pieces and room names, as before |

Ids of walls, corners, openings and pieces are unique on their floor only. Nothing on a floor refers to another floor. All floors share the same x and y, so the same point is exactly above or below.

## Computed, never stored

| Item | From |
| --- | --- |
| Place in the order | 0 for the ground floor, 1, 2 and so on above, -1, -2 below |
| Usual name | Ground floor, Floor 1, Floor 2 above, Basement, Basement 2 below |
| Name shown | The name given by the user, or the usual one |
| Where it lies | 0 for the ground floor. Above: the sum of `ceiling` and `thickness` of the floors from the ground up to it. Below: minus that of the floors from it up to the ground |
| Area of the home | The sum of the areas of its floors |
| Outside faces | Faces seen from outside, of walls that also have a room on their other side. Not those of walls that stand free inside a room |
| Where they line up | For an outside face and those of another floor: the parts of its length with a face in the same direction, within 0.5 mm of the same line. The other parts are apart |
| Distance between floors | For an outside wall: to the nearest parallel outside face in the same direction on the floor above, and the same below, beside some part of its length. None when they line up |
| Too tall | Pieces whose middle is in a room, and openings in a wall of a room, whose top is more than 0.01 mm higher than `ceiling` |
| Floors that a step is about | Those that are new, gone or different between the homes before and after it |

### Sentences for what is too tall

| What | Sentence |
| --- | --- |
| A piece | The wardrobe goes up to 200 cm, the ceiling is at 190 cm |
| A door | The door goes up to 210 cm, the ceiling is at 200 cm |
| A window | The window goes up to 210 cm, the ceiling is at 200 cm |
| A plain opening | The opening goes up to 210 cm, the ceiling is at 200 cm |

A piece is called as in the other sentences, by its name or its kind.

## Changes to floors

| Change | What happens |
| --- | --- |
| Add above, add below | One more floor at that end of the list. The ground floor stays the same one |
| With the same outside walls | Its plan has the outside walls of the floor next to it: same ids, places, thickness and kind, unlocked. Nothing else. Corners that were attached along a wall that isn't copied become free |
| Blank | Its plan is empty |
| Delete | It is taken out of the list. If it was the ground floor, the one above becomes it, or the one below if there is none above |
| Name, ceiling, thickness | Only that field changes. No plan changes |

Each is refused, and changes nothing, when it would leave no floor, or make more than 20.

## Editor

| State | Meaning |
| --- | --- |
| `home` | That of the session |
| `floor` | The id of the floor that is shown. Starts with the ground floor. Belongs to the view: it is neither saved nor undone |
| `plan` | The plan of that floor, as before |
| `others` | Whether the other floors are shown. True at first. Also stops snapping to them |
| `panel` | One more value, `floor`, for the settings of the floor that is shown |
| `saved` | The home as last saved, opened or created |
| `news` | May have the step that it offers to undo |

### Showing another floor

| When | Which one |
| --- | --- |
| The user picks or adds one | That one. What is being typed is kept if it is possible. The selection is cleared, a chain of walls ends, and zoom and place stay |
| The shown one is gone, whoever deleted it | The nearest one below, else the nearest one above |
| Undo or redo | One that the step is about: the shown one if it is among them, else the lowest. If that one is gone afterwards, as above |
| An assistant changes another floor, or undoes its own change | The shown one stays |
| A project is opened | Its ground floor |

### Typing a setting of the floor

A mode like those for the settings of walls, openings and furniture. While a ceiling height is typed, the marks on the plan follow it. Enter or leaving the field keeps what is possible as one step, Escape drops it.
An assistant's change keeps what is being typed, unless that floor is gone.

### What is seen of other floors

| Shown floor | Floor below | Floor above |
| --- | --- | --- |
| Above the ground | All its walls and openings | Outside walls that don't line up |
| Ground | Outside walls that don't line up | Outside walls that don't line up |
| Below the ground | Outside walls that don't line up | All its walls and openings |

Where outside walls line up, neither the wall nor the openings in it are drawn. All of this also follows a gesture. Walls are attracted to exactly the walls in this table, the ones that line up included.

### Message that offers to undo

It lasts 8 seconds instead of 4. Its button undoes that step, and goes away as soon as another step is the latest one.
