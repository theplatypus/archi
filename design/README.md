# Archi screen design

Status: **approved on 2026-12-23**, with [doors and windows](#doors-and-windows) approved the same day.
[The assistant](#the-assistant) was approved on 2026-12-24.
This is the approved mockup that principle IX of the constitution
refers to. Changing a zone starts with an approved update here.

Open [mockup/index.html](mockup/index.html) in any browser. It is one file and works offline. It is
throwaway code: it shows how Archi must feel, and none of it is meant to end up in the product.
Nothing is saved, so reloading starts again.

## Zones

| Zone | Holds |
| --- | --- |
| Top bar | Level name, undo, redo, Snap, Sizes, total area, assistant |
| Left rail | Build, Furnish, Decorate, Networks |
| Left panel | One panel at a time: a rail category, the settings of the selected wall, or the assistant |
| Canvas | The plan |
| View bar (bottom) | Zoom, Fit, 2D, 3D |

Two things follow the selection and may only hold actions on it: its toolbar and the size field.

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

## Doors and windows

No zone changes. Door, Window and Opening join the Build panel, and their settings use the left panel.

12. Pick one in the Build panel and point at a wall: it shows there with its distances. A click places it and leaves it
    selected. A door opens towards the pointer, with its hinges by the nearest corner.
13. Dragging it slides it along its wall, and never out of it. It snaps to the middle of the free space. Pulled clearly
    away, it moves to another wall.
14. The handles change its width, and the other edge stays still. Clicking a size opens the same field as for walls.
15. Doors are single, double or sliding. Buttons change the hinges and the side it opens to (a double door
    only has the side).
16. When walls move, it stays at the same place in the home. A corner or a partition pushes it aside if it has to. A
    partition can be dragged past it: it stays in place, and is then in the other room. The drag stops only when there is
    no space left, and says so.
17. A wall can't be split through it. Deleting a wall deletes what is in it, and one undo brings both back.
18. It has no lock of its own, and still slides in a locked wall.

## The assistant

No zone changes. One button joins the top bar and opens the left panel. The dashed yellow box isn't part of Archi: it stands
in for the assistant's own window, so that the mockup can be tried without one.

19. The button always has the same size. It says "Assistant", then the name of the connected one, with a pencil if it may
    change the plan or an eye if it may only look. Until it is used, nothing else mentions assistants.
20. Its panel shows a sentence with a code to say to the assistant. The code is new each time, and only works while it is
    shown.
21. The assistant then asks to connect. The panel gives its name, the choice between "Look and change" and "Look only", and
    what it will read. The same choice stays there once connected, with Disconnect.
22. A change by the assistant shows at once. What is new is outlined for 4 seconds, and a message under the top bar says who did
    what. The view, the selection and what is being typed stay as they are.
23. It never interrupts a gesture. The change comes when the mouse button is released.
24. Undo and redo say what they concern, and name the assistant for its changes.

In Archi, the project menu will also have "Connect an assistant", which opens the same panel. The mockup has no project
menu.

## Planned for later

**Networks** (low priority) switches the plan to a technical view, electricity or plumbing, drawn over
the same walls. The switch opens in the left panel like every other rail category. How it works is
still to be designed.

A quantities menu was considered and dropped: it isn't needed any time soon.

## Not in the mockup

3D, furniture, saving, several levels, printing. Two separate walls can still overlap by
their thickness, because only their reference lines are checked for crossing.
