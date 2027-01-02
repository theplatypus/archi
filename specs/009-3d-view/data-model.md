# Data Model: 3D View

**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

**The project doesn't change**: no new field, no new command, format 6 as with [several levels](../008-several-levels/part-b/data-model.md). Everything here is either worked out from the home or belongs to the screen.

Lengths are millimetres and angles are degrees. In 3D, `x` and `y` are those of the plan, and `up` is the height above the floor that is shown.

## Scene

What is drawn, worked out from the home, the shown floor and what is selected. Never stored.

| Part | Made from | Can be selected |
| --- | --- | --- |
| Floor of a room | The outline of each of its levels, at its height | No. A click on it selects nothing, or chooses the place when going inside |
| Side of a step | Each part of its lines, between the heights of the levels beside it | No |
| Ceiling of a room | The outline of each of its levels, at its own ceiling or that of the floor | No. Only shown inside |
| Wall | Its outline, its openings, the ceiling height | Yes |
| Joint of walls | Its outline, the ceiling height | No |
| Opening | Its place, sizes, type, hinges, side | Yes |
| Piece | Its kind, place, angle, sizes | Yes |
| Foot of a wall or joint | Its outline | As its wall |
| Floor below | Its whole plan, its slab, how high it lies | No |
| Ground | How low the lowest shown floor lies | No |

Each part has triangles and lines with a colour, the box around them, and if it can be selected, what it is and its id.

**Rules**

- Walls and joints go from 0 to the ceiling height of their floor (FR-005). Where a level beside them is lower than 0, they start there, and where its own ceiling is higher, they end there (FR-036).
- Levels come from `levelsIn`, the sides of steps from `partsOfStep`. A step without a difference, or one that divides nothing, has no side.
- An opening is a hole from its height above the floor, or 0 for doors and plain openings, up to its top or that of the wall, whichever is lower (FR-006). Its `bottom` is counted from the main height of the floor, and doors and plain openings beside a level can have one too.
- A piece fills exactly its width, depth and height, from the height of what it stands on, `underPiece`, plus its height above the floor, also through the ceiling (FR-007).
- Floors are shown from the lowest up to the shown one. When the shown one is the ground floor or above it, floors below the ground aren't (FR-010). Each lies at `liesAt(home, id) - liesAt(home, shown)`, and its slab fills the thickness under the next floor.
- It follows `shownPlan` and `shownCeiling`, so also what is being typed or pulled (FR-017, FR-022).
- A part is the same object as before when nothing it is made from has changed. A scene made from scratch has equal parts (SC-007).
- Marks for what covers an opening or is too tall come from `coveringsIn` and `tooTallIn`, as on the plan (FR-009).

## Viewpoint

### Outside

| Field | Meaning | Limits |
| --- | --- | --- |
| `turn` | Direction in which it looks. 0 is towards the top of the plan | 24 at first, any |
| `tilt` | How far it looks down | 48 at first, 6 to 89.5 |
| `about` | The point of the home that stays in the middle | At most 1 m outside the home |
| `scale` | Pixels per millimetre at that point | 0.005 to 0.3 |
| `fitted` | True until the user moves it. It then follows the size of the workspace | |

With a tilt of at least 6, it can't go under the lowest floor shown (FR-014).

### Inside

| Field | Meaning | Limits |
| --- | --- | --- |
| `at` | Where the user stands, on the plan | 200 mm from walls and windows |
| `turn` | As above | Any |
| `tilt` | As above, with a minus when looking up | -75 to 80 |

The eyes are 1,600 mm above the level at that place, or 120 mm under a lower ceiling (FR-026). Between two levels they change height while walking, not at once. Steps don't stop anyone, however high they are.

## Added to the state of the editor

| Field | Meaning |
| --- | --- |
| `shows` | `"plan"` or `"solid"`. Starts with the plan |
| `outside` | The viewpoint from outside. Missing until 3D is opened for the first time, and after another project is opened |
| `inside` | Missing when the user isn't inside |

### Changes between views

```text
        3D                     Go inside              a place in a room
plan ─────────► outside ──────────────────► choosing ───────────────────► inside
     ◄─────────         ◄────────────────── (a mode)                         │
        2D       ▲            Escape                                         │
                 └──────────────── Escape, Go out, Fit ──────────────────────┘
```

- 2D leads back to the plan from everywhere, and forgets where the user stood.
- A tool that needs the plan (drawing, placing, splitting, the name of a room) shows it first (FR-019).
- Inside ends when there is a wall where the user stands, when their room or floor is gone, or when another project is opened. Showing another floor ends it too.
- Opening 3D ends what is unfinished as Escape does, and keeps what leaving a field keeps.

## Gesture: pulling a piece

A mode of the editor like the other gestures. It counts as one for assistants, whose changes wait for its end.

| Field | Meaning |
| --- | --- |
| `piece` | Its id |
| `axis` | `"width"`, `"depth"` or `"up"` |
| `by` | How far the pointer has gone along the axis, in the direction of the piece's right, front or top |
| `preview`, `transaction` | As with other gestures: the plan to show, and what letting go does |
| `guides`, `level` | Lines that attracted it on the floor, or the height that did |
| `reason` | Why it isn't where the pointer is |

**Rules**

- Along the floor only the place changes, and only along the axis. Upwards only `aboveFloor` changes.
- Without attraction, it moves by whole centimetres on the plan grid of its sides, as on the plan. Upwards, its height is a whole centimetre.
- A piece whose middle is in a room only gets places with its middle in a room.
- While the pointer can't reach the line, such as beyond the horizon, nothing changes (FR-023).
- Upwards, from 0 to the height between what it stands on and the lowest ceiling over it, less its own. A piece that is too tall already can only go down.
- Along the floor onto another level, it goes up or down with it, and `aboveFloor` stays.
- Letting go is one step, "Move" with the name of the piece. Without a change there is none. Escape leaves everything as it was.

## User settings

| Field | Values | Usual |
| --- | --- | --- |
| `turning` | `"home-follows"`, `"viewpoint-follows"` | `"home-follows"` |

Kept in `localStorage` under `archi.preferences` as JSON, checked with a schema when read. Anything else counts as not there. It isn't part of the home, of undo or of a file (FR-034).
