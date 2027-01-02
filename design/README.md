# Archi screen design

Status: **approved on 2026-12-23**, with [doors and windows](#doors-and-windows) approved the same day.
[The assistant](#the-assistant) was approved on 2026-12-24.
[The chat](#the-chat), which adds a zone, was approved on 2026-12-27.
[Furniture](#furniture) was approved on 2026-12-27.
[Archi online](#archi-online) was approved on 2026-12-29.
[How windows open](#how-windows-open) was approved on 2027-01-01.
[Floors of the building](#floors-of-the-building) was approved on 2027-01-01.
[Levels within a floor](#levels-within-a-floor) was approved on 2027-01-02.
[The 3D view](#the-3d-view) was approved on 2027-01-02. Levels in it were approved the same day.

This is the approved mockup that principle IX of the constitution
refers to. Changing a zone starts with an approved update here.

Open [mockup/index.html](mockup/index.html) in any browser. It is one file and works offline. It is
throwaway code: it shows how Archi must feel, and none of it is meant to end up in the product.
Nothing is saved, so reloading starts again.

## Zones

| Zone | Holds |
| --- | --- |
| Top bar | Floor name, undo, redo, Snap, Sizes, total area, assistant |
| Left rail | Build, Furnish, Decorate, Networks |
| Left panel | One panel at a time: a rail category, the settings of what is selected, or the assistant |
| Canvas | The plan, or the 3D view in its place |
| View bar (bottom) | Zoom, Fit, 2D, 3D. In 3D also Go inside |
| Chat panel (right) | The chat with the user's own agent. Only there while it is used |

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

In Archi, the project menu also has "Connect an assistant", which opens the same panel.

## The chat

It adds one zone, the chat panel, for [spec 004](../specs/004-assistant-chat/spec.md). The Assistant
panel stays on the left and starts with a choice. The yellow box in the chat isn't part of Archi: it tries what is hard to
provoke, such as a missing program or a limit that is reached.

25. The Assistant panel first asks where the user wants to talk: "Here, next to my plan" or "In my assistant's app". Each says in
    one sentence what happens and in another what it needs. The second one leads to the sentence with the code, with a way
    back.
26. The chat panel takes the right side over the full height, flat against the edge of the window, unlike the cards that float on
    the plan. The workspace gets narrower, and its bars stay in the middle of it.
27. Dragging the left edge of the panel changes its width, and so do the arrow keys. A double click gives the usual width back. It
    stops at 280 pixels, and where the workspace would have less than 480. It never covers the workspace: when that gets
    narrow, Snap and Sizes show only their icons, and then the assistant button too.
28. A plan that is fitted stays fitted when the chat opens, closes or changes width. A view that the user has chosen stays as
    it is.
29. The chat asks for approval itself, with the same choice as for any assistant. Afterwards the button in the top bar shows the
    agent, and its panel changes what it may do.
30. The user can write at once. What is sent too early waits, and the chat says so.
31. What the agent does to the plan is a line of its own, in plain words, with a tick or a cross. The plan shows it as for any
    assistant, with the outline and the message.
32. Send becomes Stop while the agent works. What was already done stays, and undo takes it back.
33. When something is missing, the chat says which one thing to do next, and offers to try again. The first time, it shows four
    characters: the user agrees in the window of Archi Chat, which shows the same. After signing in, it goes on by itself. When the limit is reached,
    the request goes back into the field.
    After the first sign-in, a card says once that the chat uses the user's ChatGPT plan. A small line below the field says it all the
    time, and leads to its settings. At the limit of the plan, a card says when it goes on. Approved on 2026-12-29.
34. Closing the panel disconnects. A new chat starts empty.
35. Pictures and text files are added with the paper clip, by dropping them on the chat or by pasting them. They wait above the
    field, with a cross to remove each one, and are sent with the message.
36. What the agent can't read is refused at once, in one sentence that says what to do instead.

## Furniture

No zone changes. Furnish, already in the rail, gets its content for [spec 005](../specs/005-furniture/spec.md), and the settings
use the left panel. The yellow button "open a furnished example" isn't part of Archi: it opens two rooms to try things in, with a
low window and a cabinet that is too high for it.

37. Furnish first shows the types of room, then the pieces that are usual there. Each piece has its usual sizes as buttons: one
    click picks the piece and its size. Any piece can go in any room.
38. A piece shows at its real size, with its distances to the walls. A click places it and leaves it selected. Near a wall it turns its
    back to it, and it lines up with its neighbours, so that a kitchen has no gaps. Alt stops both.
39. Dragging it moves it freely. At a wall it slides along it, and goes to the other side once the pointer is there. It stays
    where it was when there is no place near the pointer.
40. The handles on its sides change its width and depth. The round one turns it, and a button does a quarter turn. Another button
    copies it beside itself. Pieces entirely above or below don't count as in the way.
41. When a wall reaches it, it moves aside, and goes back if the wall does. When a wall leaves, it stays. A partition can be dragged past
    it. The drag stops only when there is no space left, and says so.
42. A piece less than 10 cm from the wall, in front of a window, may be too high for it. That is never refused: the piece and the
    window both get amber stripes, a thick amber line and a sign with "!", during the drag too. A label by the pointer says why, and
    the settings of both repeat it. Doors and plain openings work in the same way.
43. The marks go away by themselves once the heights or the places fit. Amber means only this, and with floors also too tall for the ceiling (71). Orange-red stays for
    what is selected and what is impossible.
44. A piece that isn't on the floor, such as a wall cabinet, has a dashed outline. Where pieces are one above the other, a click selects the highest one,
    and clicking again the next one below.
45. Pieces may overlap, as a chair does under a table. They have no lock.

## Archi online

For [spec 006](../specs/006-online-version/spec.md). No zone changes, and the downloaded Archi keeps its screen. The yellow switch at the top left
isn't part of Archi: it shows one or the other. The other yellow box also tries what is hard to provoke, such as a lost connection.

46. The Assistant panel has two steps: adding Archi to the assistant, only once, and connecting this plan. The first one gives the address to
    copy and where to put it, for the chosen assistant. It is folded away once an assistant has been connected in this browser.
47. "Show the code" is what opens the way to Archi's server. Before that, the page sends nothing. The panel has neither the chat nor Codex.
48. The approval says that the name is what the assistant calls itself, where the plan goes, and to connect only if the user has just given
    the code. The choice between "Look and change" and "Look only" is the same as before.
49. When the connection is lost, the button gets a crossed-out plug and the panel says that Archi is trying again. The same connection comes back by itself
    within 2 minutes. After that, the panel says that it has ended, and offers a new code.
50. When Archi's server is down, used up for the day, or newer than the page, only the panel says so, with what to do. Drawing and saving go on.
51. "What happens to my plan?" and "Rather without a server?" are always at the bottom of the two steps. They lead to the privacy notice and to the
    downloaded Archi.
52. "About Archi", last in the project menu, has the version, the licence, the source, the privacy notice, and that no maker of an assistant endorses Archi.
53. On a phone or in a window below 760 pixels, a page says what Archi is made for. When the plan has unsaved changes, it is only a line at the top, above
    the workspace and never over it.

The address in the mockup, the version and the steps in each assistant are examples until the release.

## How windows open

For [spec 007](../specs/007-window-openings/spec.md). No zone changes. The furnished example, at the bottom of the first page of Furnish, has a window of each
kind: with two leaves that also tilt over the kitchen, fixed over the bed, sliding behind the sofa, tilting and with one leaf on the right, one that opens outside on the
left, and a French window at the bottom.

54. A new window has two leaves and opens into the room, whatever side the pointer is on. In a wall with a room on both sides or on neither, it opens
    towards the pointer.
55. Its settings start with how it opens: One leaf, Two leaves, Sliding, Tilting or Fixed, each with its sign. One and two leaves also have "Also tilts".
    Changing this changes neither its sizes nor its place.
56. A window always keeps its glass in the wall. Its leaves are thin double lines, open at a right angle, with the arc of their edge. The leaf of a door is one
    thick line, so a French window doesn't look like a double door.
57. A sliding window has two panes, one behind the other, and an arrow beside the wall. A tilting one has a dashed outline in front of the wall, which "Also tilts" adds to the leaves.
    A fixed one only has its glass.
58. The same buttons as for doors change the hinges, or the way it slides, and the side it opens to. What a window doesn't have isn't offered. It is found again when the window
    opens in its earlier way.
59. The sizes of a window go on the side where it doesn't open, and its toolbar past what opens. For a fixed window, they stay inside the room.
60. Dragged to another wall, it still opens into the room, or outside if it did before.
61. Its leaves may go over furniture, and nothing is said about it. Only heights count, as in rule 42.
62. A French window is a window at 0 cm above the floor. The Build panel has no button of its own for it.

## Floors of the building

For part A of [spec 008](../specs/008-several-levels/spec.md). No zone changes. The name of the floor, already in the top bar, now opens the list of floors, and the
settings of a floor use the left panel. The yellow button "open a house with four floors" isn't part of Archi.

63. The name of the floor in the top bar opens the list of floors, in their order, with the area of each and of the whole home. A click shows another one, at the same zoom
    and place. The top bar has the area of the floor that is shown.
64. "Add above" is over the list and "Add below" under it, each with "Same outside walls" and "Blank". One click adds the floor and shows it. When there are no walls to copy, the list says why.
65. A floor is named after its position, such as "Floor 1" or "Basement", until the user gives it a name.
66. Its settings have its name, ceiling height and thickness, and say how high it lies. Deleting it asks nothing: a message names it, with "Undo" beside it for 8 seconds.
67. Away from the ground floor, the next floor towards it is shown faded: pale, flat, and without a reaction to clicks. New walls snap onto its walls, exactly above or below, and stay free.
68. Outside walls of two floors that line up look like one wall. Where they don't, the wall of the floor above or below is drawn faded with the name of its floor on it, also on the ground floor and during a drag. No wall is cut,
    and nothing moves on the other floor.
69. While an outside wall is dragged or selected, white labels give its distance to that wall on each of those floors. Dragged back, it snaps to where they line up.
70. One switch in the list hides everything of the other floors. It also stops the snapping to them.
71. Furniture, doors and windows that are too tall for the ceiling get the amber marks of furniture, with the two heights as the reason. Amber now means "doesn't fit in height", and still refuses nothing.
72. Undo is the same for all floors. It says on which floor the step was, and shows that floor.
73. An assistant can change a floor that isn't shown. The user stays where they are, and the message names the floor.
74. The top bar has one more name in it. When the workspace gets narrow, Snap and Sizes lose their words at 740 pixels, and the assistant button at 640. At 540, the two names lose their arrows.

## Levels within a floor

For part B of [spec 008](../specs/008-several-levels/spec.md). No zone changes. The tool joins the Build panel, and the settings of a level use the left panel. The yellow button
"open a home with levels" isn't part of Archi.

75. "Level step", after Partition in the Build panel, draws the edge between two heights. It isn't called "Step" alone, so that nobody takes it for a stair.
76. It goes from a wall or a step to another one, with as many corners as needed. Started away from them, it goes back to its start and makes a platform. It snaps, and takes typed lengths, as walls do.
77. Once it is drawn, the smaller side is 15 cm higher, and its height is selected in the left panel, ready for another one. The plan follows while typing.
78. A step is a thin line with short marks towards its lower side. Without a difference it has no marks. Where it divides nothing, it is dashed. What is below the main height is also shaded, the lower the darker.
79. Each level has a label with its height, "0 cm" included where a room has several. A click on it opens its settings. It keeps off names, sizes and furniture, and where it doesn't fit, it appears after zooming in.
80. The settings of a level have its height, its area and the height up to its ceiling. "Same ceiling as the floor" is ticked until the user wants another one.
81. A whole room gets a height without drawing: a click on its name also shows a "Height" button, under the field for the name. Rooms with several levels have their labels instead.
82. A selected step shows its lengths, and how far the walls are on both sides. A click on such a distance opens the usual field. Its lines and corners can be dragged. Its toolbar only has Delete: a step has no lock.
83. An end stays on its wall when that wall moves. A drag that isn't possible stops, with a short reason such as "Steps can't cross".
84. A door or plain opening between two heights shows marks towards the lower side, and the difference.
85. Furniture goes up and down with the level it stands on. Doors and windows keep their place in the wall, and their settings show another height above the floor. Doors and plain openings only have that setting where there are levels.
    The amber marks use the real heights, also while a height is typed. The owner asked for this with the approval.
86. A home without steps or heights looks exactly as before. Names, areas and sizes of walls never change because of a level.

## The 3D view

For [spec 009](../specs/009-3d-view/spec.md), approved on 2027-01-02. No zone changes: 2D and 3D in the view bar were planned for this, and Go inside joins them. To try it, open
"a house with four floors" at the bottom of the list of floors, then click 3D.

87. 3D takes the place of the plan, and 2D brings it back. Each keeps its own place and zoom, and both have the same selection. The first time, the view tilts out of the plan, with the
    bottom of the plan nearest to the user.
88. Dragging turns the view, wherever it starts except on an arrow (rule 93). The home follows the pointer: its near side goes right when dragging right. Settings can reverse this (rule 99). Shift or the right button moves the view. The wheel, the trackpad, the slider and Fit work as on the plan. The arrow keys
    turn it, and move it with Shift.
89. Walls are white with a dark top, so that the home looks like its plan from above. A wall between the eye and a room becomes an outline by itself, and its foot stays dark on the floor. Its doors and
    windows can still be seen and clicked.
90. Doors are open as on the plan, windows closed. The bars and the handle of a window show how it opens: two panes one behind the other for sliding, a handle at the top for tilting, none for fixed.
91. Furniture has simple shapes in a few quiet colours, at its real sizes. Doors, drawers or cushions show its front.
92. A click selects, in orange-red as on the plan, and the same toolbar appears above. Its settings are in the left panel, and the view follows them. There are no sizes and no handles in 3D, so Sizes is greyed out.
93. Only furniture can be moved, and only with the three arrows of the selected piece: along its width, along its depth, and up. Each moves it in both directions of its line and nothing else, without turning it. Dragging the piece
    itself turns the view. The arrows are dark, and orange-red under the pointer. Those on the floor point to where there is space, and never lie over the one that goes up. The toolbar is above them.
    During the drag only the arrow in use stays, with the distance, or with the height above the floor. Snapping, Alt, the reasons, the guides, the dashed shade on the floor and Escape are as on the plan.
    Up and down, a piece stops at the floor and the ceiling, and snaps to the tops and bottoms of what is near. A piece can be pulled through a wall into the next room, but not out of the home.
94. What doesn't fit in height is amber with the same sign as on the plan.
95. The floors below the current one are shown in plain grey and don't react. Those above are hidden, so the top floor shows the whole house. A basement is shown alone.
96. Go inside asks for a place on the floor of a room, then stands there, with the eyes at 160 cm. Dragging looks around, and the arrow keys or the wheel walk. Walls and windows stop the user, doors and openings don't.
    Escape or Go out leads back to the same view from outside.
97. Picking something to draw or place, or Split, shows the plan with that tool. An empty floor says that there is nothing to see yet, with a way back.
98. A change by an assistant is outlined in 3D too, and the view stays where it is.
99. "Settings…" in the project menu opens a small window with what each user prefers. Its first choice is how the 3D view turns: "The home follows the pointer", the usual one, or "The viewpoint follows the pointer". It applies at once, inside too,
    and is kept in the browser, not in the project.
100. Levels within a floor are at their height, with an upright side in a darker floor colour where two of them meet. Furniture, doors and the names of rooms are on their level. A wall goes down to the lowest level beside it,
    and up to the highest ceiling beside it. Where a wall fades, its dark foot stays at the main height, with what is below it. The ground is under the lowest part. Inside, each level has its own ceiling, and the eyes go up and down little by little
    while walking over a step. A piece pulled over a step changes level with it. Steps and levels can't be clicked in 3D, but what was selected on the plan stays selected and outlined, and its settings work.

Rule 100, levels within a floor in 3D, was added and approved on 2027-01-02. To try it, click Build, then "open a home with levels", then 3D.

Feedback of 2027-01-02: fading walls and the colours are fine as they are. Turning was reversed, and the arrows of rule 93 replace dragging a piece itself.

In this mockup, the view follows a typed setting when the field is left, and not yet while typing.

## Planned for later

**Networks** (low priority) switches the plan to a technical view, electricity or plumbing, drawn over
the same walls. The switch opens in the left panel like every other rail category. How it works is
still to be designed.

**Colours in 3D**: users will be able to change the colours of walls, floors and furniture. Until then they are those of rules 89 and 91.

A quantities menu was considered and dropped: it isn't needed any time soon.

## Not in the mockup

Saving, stairs, printing. Two separate walls can still overlap by
their thickness, because only their reference lines are checked for crossing.
