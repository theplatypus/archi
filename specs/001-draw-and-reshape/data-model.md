# Data Model: Draw and Reshape a Floor Plan

**Spec**: [spec.md](spec.md) | **File format**: [contracts/project-file.md](contracts/project-file.md)

All lengths are in millimetres. `x` grows to the right and `y` grows downwards.

## Stored

### Plan

| Field | Meaning |
| --- | --- |
| `corners` | Corners by id |
| `walls` | Walls by id |
| `rooms` | Named rooms only |

A plan is never changed in place. Every edit gives a new one.

### Corner

| Field | Meaning |
| --- | --- |
| `id` | Unique in the plan |
| `x`, `y` | Position |
| `attachedTo` | Id of the wall it is attached along, or none |

### Wall

| Field | Meaning |
| --- | --- |
| `id` | Unique in the plan |
| `start`, `end` | Corner ids. They give the wall its direction, and so its left and right |
| `kind` | `wall` or `partition` |
| `thickness` | 10 to 2,000 mm |
| `reference` | What stays in place when the thickness changes: `left`, `right` or `middle` |
| `locked` | True only after the user locks it |

The line from `start` to `end` is the reference line. For an outline wall it is the inside face, so
`reference` is `left` or `right`. For a wall the user draws it is `middle`.

### Named room

| Field | Meaning |
| --- | --- |
| `name` | 1 to 60 characters |
| `x`, `y` | A point inside the room. An edit that leaves it outside moves it back in |

A name whose room is open is kept but not shown, so that it returns when the room is closed again.

## Computed, never stored

| Item | From |
| --- | --- |
| Wall outline | The wall, its thickness and the walls it meets at each end |
| Room | Each closed space: its wall faces in order, inside outline, floor area and label position |
| Size | One for each face of each wall seen from a room or from outside. A partition attached to the face divides the inside size, not the outside one |
| Total area | Sum of the room areas |

## Rules for a possible plan

Every accepted edit and every opened file respects all of these.

| Rule | Reason shown |
| --- | --- |
| A wall is at least 80 mm long | Too short |
| An attached corner lies on its wall, between its ends | Past the end of the wall |
| Walls don't cross | Walls can't cross |
| Walls don't overlap by more than 1 mm, except where joined | Walls overlap |
| Two walls that share a corner are at least 5° apart | Walls overlap |
| Every wall face keeps a positive length and faces the same side as before the edit | No space left |
| A locked wall keeps its ends, thickness and existence | Locked wall |
| A typed length can be reached by moving the chosen end | That length doesn't fit here |
| Every corner belongs to a wall, and every id that is mentioned exists | Damaged project (files only) |
| An attached corner isn't an end of the wall it is attached to | Damaged project (files only) |

The "same side" and "locked" rules compare the plan before and after an edit, so they don't apply when a
file is opened.

## Session, not stored in the file

Described in [contracts/session.md](contracts/session.md). It knows nothing about the screen.

| State | Content |
| --- | --- |
| Session id | New each time a project is opened or created |
| Plan | The current plan, read only for everyone else |
| Revision | Goes up with every change, including undo and redo |
| History | Steps to undo and redo. Each has the plan before and after, a label and an origin |

## Editor, not stored in the file

| State | Content |
| --- | --- |
| File | File handle if the browser gives one, name, and the plan as last saved |
| Unsaved | True when the current plan isn't the one last saved, so undoing back to it clears the mark |
| View | Position and zoom. Snap and Sizes on or off |
| Selection | Selected wall ids. Walls that no longer exist are dropped after every change |
| Panel | None, Build, or wall settings |
| Mode | See below |

## Modes

Only one mode is active at a time.

| Mode | Holds | Ends with |
| --- | --- | --- |
| Idle | Nothing | Any of the others |
| Dragging | Plan at the start, what is dragged, last accepted position, preview, blocking reason | Release commits the preview. Escape, or an interruption, drops it |
| Drawing | Kind, start of the current wall, typed length, preview | Joining a corner or wall ends the chain, and so does undoing. Escape ends the chain, then the tool |
| Splitting | Wall and cut point under the pointer | A click commits. Escape leaves |
| Typing a size | The size, typed text, side, "Keep the angles", preview or reason | Enter commits. Escape drops it |
| Naming a room | The room and typed text | Enter or clicking elsewhere commits. Escape drops it |

Every preview is a dry run, and every commit is one transaction with the origin `user`. The editor never holds
its own copy of the plan to change.
