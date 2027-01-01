# Contract: Editor for Window Openings

This adds to the [editor contract of openings](../../002-doors-and-windows/contracts/editor.md). The look comes from the
[approved mockup](../../../design/README.md#how-windows-open), rules 54 to 62. Names on screen are in *italics*. Every change goes through the session, using the [commands](commands.md).

## Controls by zone

| Zone | Control | Does | For |
| --- | --- | --- | --- |
| Left panel, settings of a window | *One leaf, Two leaves, Sliding, Tilting, Fixed* | `set-opening` with the type | Every window. Five buttons, each with its sign and its name |
| Left panel, settings of a window | *Also tilts* | `set-opening` with `alsoTilts` | One leaf, Two leaves |
| By the selection | *Hinges on the other side* | `set-opening` with the other hinges | One leaf |
| By the selection | *Slide the other way* | The same | Sliding |
| By the selection | *Open to the other side* | `set-opening` with the other side | All but Fixed |

What doesn't apply isn't shown. The Build panel doesn't change. Each action is one undo step and opens no dialog.

## Pointer

| Gesture | Change |
| --- | --- |
| Point with a window | It opens to the inside of the wall, whatever side the pointer is on. Without a single inside, to the side of the pointer, and it follows when the pointer crosses the wall |
| Drag a window to another wall | It keeps opening to the inside or to the outside. Without a single inside there, to the side of the pointer when it reached that wall |
| Drag a window along its wall, or one of its edges | Its side stays. Its leaves follow |

Only the opening in the wall can be held and clicked, as for doors. Its leaves can't, so they never hide a piece from the pointer.

## Shown on the plan

- **Signs**: those of [research.md](../research.md#4-the-signs), in millimetres, with the glass always in the wall. The same while placing, dragging and typing.
- **Selected**: the whole sign takes the colour of the selection, as for doors.
- **Sizes**: on the side where the window doesn't open. For a fixed one, inside the room, as before.
- **Toolbar and size field**: past the leaves, the arrow or the dashed line. Where the window of the browser ends too soon, on the other side of the wall, past the sizes.
- **Covered windows**: stripes, line and sign stay on the opening in the wall, not on its leaves.
