# Contract: Editor for the 3D View

This adds to the earlier editor contracts. The look and the zones come from the [approved mockup](../../../design/README.md), under "The 3D view". Its rules 75 to 87 become 87 to 99 when several levels is merged, which has rules 75 to 86 of its own.

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| View bar | 2D, 3D | Shows the plan, or the home in 3D. The one that is shown is pressed |
| View bar | Go inside, or Go out | Only in 3D. Waits for a place in a room, or leads outside again |
| View bar | Zoom, − and + | The distance in 3D. Not possible inside |
| View bar | Fit | Shows the whole home as at first. Leaves the inside |
| Canvas | The 3D view | In place of the plan |
| Canvas, on the selected piece | Three arrows: width, depth, up | Pull the piece along that line |
| By the selection | Toolbars of walls, openings and pieces | As on the plan. Split shows the plan first. The toolbar of a step isn't shown |
| Top bar | Sizes | Greyed out in 3D |
| Top bar, menu of the project | Settings… | Opens the settings of the user |
| Dialog, settings of the user | Turning the 3D view: The home follows the pointer, The viewpoint follows the pointer | Applies at once. Close, Escape or a click outside closes it |
| Canvas | Back to the plan | On an empty floor, under "There is nothing to see in 3D yet." |

The scale, the faded other floors, sizes, size fields and the handles of the plan aren't shown in 3D. Names of rooms are, but can't be clicked.

## Pointer, outside

| Gesture | Does |
| --- | --- |
| Click on a wall, opening or piece | Selects it. On anything else: selects nothing |
| Drag an arrow of the selected piece | Pulls it. Alt stops lining up |
| Drag anywhere else | Turns and tilts |
| Drag with Shift, or with the right or middle button | Moves the view |
| Mouse wheel, pinch | Comes closer or goes away, towards the pointer |
| Two fingers on the trackpad | Moves the view |

| Distance | |
| --- | --- |
| A press becomes a drag | 3 pixels |
| Attraction while pulling | 8 pixels, measured where the piece is |
| Around an arrow that still takes it | 11 pixels |
| Length of an arrow | 88 pixels when seen from the side. Not shown when shorter than 20 |

- An arrow lies in front of everything and is taken first.
- Arrows along the floor point to where there is space, or else towards the user. They keep their direction as long as that is possible, and never lie over the one that goes up.
- While pulling, only that arrow stays, with the distance, or with "150 cm above the floor". The toolbar is hidden.
- What is seen is what is taken. Faded walls let clicks through to what is behind them, except on their openings.

## Pointer, inside

| Gesture | Does |
| --- | --- |
| Drag | Looks around |
| Click on a wall, opening or piece | Selects it. There are no arrows |
| Wheel, two fingers | Walks forwards, backwards and sideways |

## Keyboard

These work while the 3D view has the focus, which it gets when it is opened or clicked.

| Key | Outside | Inside |
| --- | --- | --- |
| Left, Right | Turn | Turn |
| Up, Down | Tilt | Walk forwards, backwards |
| Shift and arrows | Move the view | Step sideways, walk |
| +, − | Zoom | |
| Escape | What is in progress, then as on the plan | First what is in progress, then goes out |
| Delete, undo, redo, save, open | As on the plan | As on the plan |

The arrow keys always move the viewpoint. The setting of the user is only about dragging.

What can be pulled with the arrows can also be typed: the height above the floor in the settings of the piece, its place in the distances on the plan.

## Screen readers

The 3D view is announced as "3D view", with its keys. What is selected is announced as on the plan. Arrows aren't announced. Going inside and out is.

## Messages

| When | Message |
| --- | --- |
| The browser can't show 3D | This browser can't show 3D. Everything else works |
| It stopped | 3D stopped working in this browser. Your plan is still here |
| Nothing on the floor | There is nothing to see in 3D yet. |
| Choosing a place, over a room | Click to stand here. Esc to cancel |
| Choosing a place, elsewhere | Point at the floor of a room |
| No place while pulling | No space here for the sofa |
| Pulled further than the ceiling | The ceiling is in the way |
