# Archi screen design

Status: **approved on 2026-12-23**. This is the approved mockup that principle IX of the constitution
refers to. Changing a zone starts with an approved update here.

Open [mockup/index.html](mockup/index.html) in any browser. It is one file and works offline. It is
throwaway code: it shows how Archi must feel, and none of it is meant to end up in the product.
Nothing is saved, so reloading starts again.

## Zones

| Zone | Holds |
| --- | --- |
| Top bar | Level name, undo, redo, Snap, Sizes, total area |
| Left rail | Build, Furnish, Decorate, Networks |
| Left panel | One panel at a time: a rail category, or the settings of the selected wall |
| Canvas | The plan |
| View bar (bottom) | Zoom, Fit, 2D, 3D |

Two things follow the selection and may only hold actions on it: the wall toolbar (settings, split,
lock, delete) and the size field.

## Behaviour to keep

1. Nothing is locked at the start. Only the padlock locks a wall.
2. Every wall shows its inside and outside sizes. Selecting a wall highlights its own.
3. Dragging a wall moves it sideways. Its neighbours keep their direction and stretch.
4. Dragging a corner moves it freely and shows the angle. Inside sizes of untouched walls don't change.
5. Splitting a wall leaves both halves selected. Dragging one half adds the short connecting wall.
   Dragging it back removes that wall.
6. Clicking a size opens a field: length, side that moves, and "Keep the angles" (on by default). The
   plan updates while typing.
7. An impossible move stops at the last valid position with a short label by the pointer. No dialog.
8. A blocked move shows the padlock that blocks it.
9. Snap helps while drawing and dragging, and leaves no rule behind. Alt turns it off for one gesture.
10. Escape cancels the gesture, then the tool, then the selection. One gesture is one undo step.
11. A partition that ends on a wall doesn't cut that wall, and follows it when it moves.

## Planned for later

**Networks** (low priority) switches the plan to a technical view, electricity or plumbing, drawn over
the same walls. The switch opens in the left panel like every other rail category. How it works is
still to be designed.

A quantities menu was considered and dropped: it isn't needed any time soon.

## Not in the mockup

Doors, windows, 3D, furniture, saving, several levels, printing. Two separate walls can still overlap by
their thickness, because only their reference lines are checked for crossing.
