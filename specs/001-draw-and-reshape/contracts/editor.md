# Contract: Editor

What each control and gesture does. The look and the zones come from the
[approved mockup](../../../design/README.md). Every change to the plan goes through the
[session](session.md), using the commands of the [registry](commands.md).

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| Top bar | Project name | Opens a menu: New, Open, Save, Save as. A dot marks unsaved changes |
| Top bar | Undo, Redo | Moves through the history |
| Top bar | Snap, Sizes | On or off |
| Top bar | Total area | Read only |
| Left rail | Build | Opens or closes the Build panel |
| Left panel | Wall, Partition | Starts drawing |
| Left panel | Rectangle, L-shape, Blank | Starts again |
| Left panel | Thickness | Changes the selected wall |
| View bar | Slider, −, +, Fit | Changes the view |
| By the selection | Settings, Split, Lock, Delete | Acts on the selected walls. Settings is for a single wall |
| By the selection | Size field | Length, side that moves, Keep the angles, Cancel, Apply |

Furnish, Decorate, Networks, 2D and 3D aren't shown yet.

In windows of 1,100 pixels or less, the left panel is hidden while drawing and returns afterwards. The toolbar and
the size field by the selection stay to the right of an open panel.

## Pointer

| Gesture | Does |
| --- | --- |
| Click a wall | Selects it |
| Drag a wall | `move-wall` |
| Drag a handle | `move-corner`, or `attach-end` when a free end is dropped on a corner or wall |
| Click a size | Opens the size field |
| Click a room's name | Renames it |
| Click empty space | Clears the selection |
| Drag empty space, or use the middle button | Moves the view |
| Wheel or pinch | Zooms at the pointer |
| Two-finger scroll | Moves the view |

A drag starts after 3 pixels, so that a click never moves anything. Snapping attracts within 8 pixels,
and right and 45° angles within about 3° while drawing, because a few pixels are hard to see at the end of a long
wall. An end joins a corner or a wall within 10 pixels, also without Snap.

## Shown during a gesture

All sizes and areas stay up to date during every gesture (FR-019). In addition:

| Gesture | Shows | Snaps to |
| --- | --- | --- |
| Dragging a wall | The wall highlighted | Alignment with other corners |
| Dragging a corner | Its angle, when two walls meet there | Alignment with other corners. A free end also snaps to corners and walls |
| Drawing | The wall, its length, its angle to the wall it starts from (FR-004) | Corners, walls, alignment with other corners, right and 45° angles with the screen and with the wall it starts from |
| Splitting | The cut point and the length on each side (FR-010) | The middle of the wall |

A dashed guide shows what attracts (FR-014). Snapping only chooses the position sent to the session, so
nothing about it reaches the plan (FR-016).

## Keyboard

On a Mac, ⌘ replaces Ctrl.

| Key | Does |
| --- | --- |
| Escape | Cancels the field or gesture, then the tool, then the panel, then the selection |
| Delete or Backspace | Deletes the selected walls |
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | Undo, redo, redo |
| Ctrl+S, Ctrl+Shift+S, Ctrl+O | Save, save as, open |
| Alt held | Suspends snapping |
| Digits, comma or point, Backspace, Enter while drawing | Type a length, correct it, place the wall. The pointer gives the direction. On a French keyboard, digits work without Shift |

New has no shortcut because the browser keeps Ctrl+N for itself.

Tab reaches every bar, panel and field, and arrows move inside a bar. Each control has a name for screen readers.
Selecting, dragging and drawing on the plan itself need a mouse or trackpad.

## Messages

- A refused drag or drawing shows its reason by the pointer. Nothing else opens.
- A refused size or thickness shows its reason next to its field.
- A lock that refuses an edit is highlighted as long as the drag or the typed value is refused. When a button or a
  shortcut is refused, it is highlighted for a second and a half, with the reason under the toolbar.
- Opening, saving and unsaved work may use a dialog, because they never happen during a gesture. When
  the page is closed with unsaved changes, the browser shows its own warning.
