# Feature Specification: 3D View

**Feature Branch**: `claude/speckit-3d-view-734b34`

**Created**: 2027-01-01

**Status**: Draft

**Input**: User description: "3d view"

**Builds on**: [Draw and reshape](../001-draw-and-reshape/spec.md), [Doors and windows](../002-doors-and-windows/spec.md),
[Furniture](../005-furniture/spec.md), [Window openings](../007-window-openings/spec.md) and Several levels (spec 008, "the floors feature" below), which
gives every floor its ceiling height, and parts of a floor their own height. Their requirements still apply.

**Words used here**: the *plan* is the 2D drawing of one floor. The *3D view* shows the same home with its heights. The *viewpoint* is the place from which the 3D view
is seen, with its direction. The *current floor* is the one chosen in the list of floors, as in the floors feature.

## Clarifications

### Session 2027-01-02

- Q: Is standing inside a room and walking around at eye level part of this feature? → A: Yes, as its last story.
- Q: How much can be changed in the 3D view? → A: Furniture can be dragged. Walls, windows and doors can't, but can be selected and changed in their settings, as furniture can.
- Q: How is furniture dragged in 3D? → A: With three arrows that appear on the selected piece, one for each axis. Dragging the piece itself turns the view. This replaces dragging it freely over the floor.
- Q: Which way does the view turn when dragging? → A: The home follows the pointer. Users can reverse it in their settings.
- Q: Can users choose the colours? → A: Yes, but in a later feature. The plain colours of the mockup come first.
- Found while writing the tasks: levels within a floor are now delivered before this feature, so 3D shows them (FR-036).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See my home in 3D (Priority: P1)

Someone has drawn and furnished their flat. They click 3D at the bottom of the screen and see it with the height of its walls, doors, windows and furniture. They turn around it, come
closer, and go back to the plan.

**Why this priority**: This is the feature. It lets people judge what a plan can't show them, such as how high a cabinet is beside a window.

**Independent Test**: Open a furnished plan with each kind of opening, switch to 3D, turn, move and zoom, compare heights and places with the plan, and go back to 2D.

**Acceptance Scenarios**:

1. **Given** a furnished plan, **When** the user clicks 3D, **Then** the whole current floor is in view, seen from above at an angle, with the bottom of the plan nearest to the user.
2. **Given** the 3D view, **When** the user drags, scrolls or uses the keyboard, **Then** the viewpoint turns, comes closer or moves continuously, and the project doesn't change.
3. **Given** a room seen from outside, **When** a wall stands between the viewpoint and the room, **Then** it doesn't hide the inside, and where it stands can still be seen.
4. **Given** a window of 120 × 120 cm at 90 cm above the floor, **When** the user looks at it in 3D, **Then** the wall is open there at those heights, and the wall goes on below and above it.
5. **Given** a wall cabinet above a base cabinet, **When** the user looks at them in 3D, **Then** they are at their own heights, with the space between them.
6. **Given** a viewpoint that the user has chosen, **When** they go to 2D and back, **Then** both the plan and the 3D view are as they left them.
7. **Given** a room with a platform of 15 cm and a sunken part, **When** the user looks at it in 3D, **Then** each part of the floor is at its height, with an upright edge between them, and furniture stands on the part it is on.

---

### User Story 2 - Change something and see it in 3D (Priority: P2)

In 3D, the user notices that the wardrobe hides half of the window. They click it, type a smaller height in its settings, and see the result at once.

**Why this priority**: Heights are hard to judge on the plan, and this avoids going back and forth. Seeing the home already helps without it.

**Independent Test**: In 3D, select a wall, a window and a piece in turn, change a height of the last two in their settings, undo both, and go back to 2D with the last one still selected.

**Acceptance Scenarios**:

1. **Given** the 3D view, **When** the user clicks a wall, an opening or a piece, **Then** it is selected and highlighted, and its settings can be opened as on the plan.
2. **Given** a selected window, **When** the user types another height above the floor, **Then** the 3D view follows while typing, with the same checks as on the plan.
3. **Given** a change made in 3D, **When** the user undoes once, **Then** the home is exactly as before, in both views.
4. **Given** something selected in one view, **When** the user switches to the other, **Then** it is still selected.
5. **Given** a piece that covers a window or is too tall for the ceiling, **When** the user looks at it in 3D, **Then** it is marked there too.
6. **Given** the 3D view, **When** the user picks a wall, an opening or a piece to add, **Then** the plan is shown, ready to place it.

---

### User Story 3 - Move furniture in 3D (Priority: P2)

The user finds that the sofa blocks the way to the window. They click it, pull one of its three arrows until it stands against the other wall, and see during the drag how the room looks with it there. Then they pull the arrow of a wall cabinet up by 10 cm.

**Why this priority**: Arranging furniture is where seeing the room helps most. It can be delivered after the settings, and the plan already lets users do it.

**Independent Test**: In 3D, move a sofa to another wall, a wall cabinet along its wall and then up, and a wardrobe in front of a window, each with its arrows. Cancel one drag, undo the others, and check on the plan that only the chosen direction changed.

**Acceptance Scenarios**:

1. **Given** a piece in 3D, **When** the user clicks it, **Then** it is selected and three arrows appear: along its width, along its depth, and up. **When** they drag one, **Then** the piece follows in that direction or the opposite one only, and the viewpoint stays.
2. **Given** Snap is on, **When** the piece comes near a wall or another piece, **Then** it lines up with it as on the plan, with a guide, without turning or leaving its line.
3. **Given** a piece that is dragged to where there is no space, **When** the pointer goes on, **Then** the piece stays at the last possible place with a short reason, and follows again as soon as it can.
4. **Given** a drag, **When** the user releases, **Then** it is one undo step. **When** they press Escape instead, **Then** the piece is back where it was.
5. **Given** a drag in front of a low window, **When** the piece is too high for it, **Then** both are marked during the drag, with the reason.
6. **Given** a wall, a window, a door or a piece itself, **When** the user presses on it and drags, **Then** it doesn't move, and the viewpoint turns.
7. **Given** a wall cabinet, **When** the user drags its upward arrow, **Then** its height above the floor changes and is shown, its place on the plan stays, and it stops at the floor and at the ceiling.

---

### User Story 4 - See a home with several floors (Priority: P2)

The user has a house with a basement and an upper floor. They choose the upper floor to see the whole house, then the ground floor to look into it.

**Why this priority**: Floors can only be seen one at a time on the plan, so 3D is where the house comes together. Homes with one floor don't need it.

**Independent Test**: In a house with three floors of different ceiling heights, choose each floor in turn in 3D and compare what is shown and how high it lies.

**Acceptance Scenarios**:

1. **Given** a house with two floors, **When** the upper one is current, **Then** it stands on the ground floor, at the height given in its settings.
2. **Given** the same house, **When** the user chooses the ground floor, **Then** the upper floor isn't shown any more, and the rooms of the ground floor can be seen from above.
3. **Given** the 3D view, **When** the user changes the ceiling height of a floor, **Then** its walls and the floors above follow.
4. **Given** a house with a basement, **When** the basement is current, **Then** neither the ground nor another floor hides it.

---

### User Story 5 - Watch an assistant work in 3D (Priority: P3)

The user has the 3D view open and asks their assistant to furnish the bedroom.

**Why this priority**: The assistant works without it, and the plan already shows its changes.

**Independent Test**: With the 3D view open, let a test assistant add a piece and delete a wall, get one refusal, and undo in Archi.

**Acceptance Scenarios**:

1. **Given** a connected assistant and the 3D view, **When** the assistant changes the plan, **Then** the change shows at once in 3D, is pointed out, and the viewpoint stays.
2. **Given** that change, **When** the user undoes, **Then** it disappears in both views.

---

### User Story 6 - Stand in a room (Priority: P3)

The user wants to know what they would see from the sofa. They go into the living room, look around, and walk through the door into the kitchen.

**Why this priority**: It gives the best feeling for a room, but seeing the home from above already answers most questions. It comes last and can be delivered separately.

**Independent Test**: In a flat with two rooms and a door, go into one room, look around, walk into the other one, try to walk through a wall, and leave.

**Acceptance Scenarios**:

1. **Given** the 3D view, **When** the user chooses to go inside and clicks the floor of a room, **Then** they see that room from there, at the height of the eyes of a standing person, with all its walls and its ceiling.
2. **Given** the user is inside, **When** they drag or use the keyboard, **Then** they look around and walk, at the same height above the floor.
3. **Given** the user walks towards a wall, **When** they reach it, **Then** they go no further, but they can go through doors and plain openings.
4. **Given** the user is inside, **When** they press Escape, **Then** the view from outside is back as it was.

### Edge Cases

- The plan is empty: the 3D view shows an empty ground, says that there is nothing to see yet, and leads back to the plan.
- Walls don't enclose a room: they are shown with their height, without a floor between them.
- An opening goes up to or above the ceiling: it is open up to the top of the wall, and the wall doesn't get higher.
- A piece is higher than the ceiling: it is shown at its real height and marked, as on the plan.
- Pieces overlap, such as a chair under a table: both are shown.
- A wall is at a slant, or several walls meet at one corner: they join without gaps, as on the plan.
- The user switches to 3D while drawing, placing or typing: what is unfinished ends as with Escape, or is kept if leaving a field keeps it on the plan. A drag can't be interrupted in this way.
- An arrow lies over another piece or a wall: the arrow is taken, and only the selected piece moves.
- An arrow points straight at the viewpoint, such as the one upwards when seen from above: it isn't shown, because it couldn't be pulled. Turning the view brings it back.
- A piece is already higher than the ceiling: its upward arrow only moves it down.
- A wall that is hidden or lowered for the view stands in the way of a dragged piece: it stops the piece as any wall does.
- An assistant changes the plan during a drag in 3D: the change waits for its end, as on the plan.
- The selected item is on a floor or behind a wall that hides it: it stays selected, and its settings stay open.
- The user zooms out very far or comes very close: the view stops before the home is lost from sight or the viewpoint goes through it.
- Undo concerns another floor: that floor becomes current, as on the plan.
- The user is inside when an undo or an assistant puts a wall where they stand or deletes that room or floor: they go back to the view from outside.
- The room is too low for a standing person: the eyes are just below the ceiling.
- Another project is opened, or the user starts again: the 3D view shows the new home as a whole.
- The chat opens or the window changes size: the 3D view adapts as the plan does, and never goes under the chat.
- The computer or the browser can't show 3D, or stops doing so: Archi says so in one sentence, goes back to the plan, and loses nothing.

## Requirements *(mandatory)*

### Functional Requirements

**Switching**

- **FR-001**: Users MUST be able to switch between the plan and the 3D view with one click, and MUST always see which one is shown. Archi MUST open with the plan.
- **FR-002**: Switching MUST NOT be an edit or an undo step, and MUST keep the selection, the current floor, and the zoom and place of each view.
- **FR-003**: The 3D view MUST always show the same home as the plan. Any accepted change, undo or redo MUST show in it at once, whoever made it.

**What is shown**

- **FR-004**: The 3D view MUST show the walls, rooms' floors, openings and furniture of the current floor to scale, at the places, angles, sizes and heights that the plan and the settings give.
- **FR-005**: Walls and partitions MUST go up to the ceiling height of their floor.
- **FR-006**: Every opening MUST be a real hole in its wall, at its height above the floor, and cut off at the top of the wall. Doors MUST show their leaves with the hinges and the side of the plan, and windows their glass. A plain opening
  MUST stay empty. The type of a door and the way of opening of a window MUST be recognizable.
- **FR-007**: Each of the 39 kinds of furniture MUST have a simple shape that fills its width, depth and height, and that lets its front be told from its back where the plan does. Pieces of the kind "Other" MAY be plain boxes.
- **FR-008**: From outside, walls between the viewpoint and the rooms MUST NOT hide the rooms. Where such walls stand, and the openings in them, MUST stay recognizable. Ceilings MUST NOT be shown from outside.
- **FR-009**: What is marked on the plan because its heights don't go together MUST be marked in 3D too, not by colour alone.
- **FR-010**: With several floors, the 3D view MUST show the current floor and those below it at the heights where they lie, and hide those above it. When the current floor is the ground floor or above it, floors below the ground MUST be hidden too. The ground MUST NOT hide a basement that is current.
- **FR-036**: Parts of a floor with a height of their own MUST be shown at that height, with an upright face where two of them meet. Furniture MUST stand on its part, and walls MUST go down to the lowest part beside them. Steps and levels can't be selected or changed by clicking in 3D, but what was selected on the plan stays selected, and its settings work.
- **FR-011**: Shapes, floors, walls and glass MUST be easy to tell apart, in the plain colours of the approved mockup. Choosing them comes in a later feature.

**Moving the viewpoint**

- **FR-012**: The first time, and with Fit, the 3D view MUST show the whole current floor, and the floors shown below it, from above at an angle, with the bottom of the plan nearest to the user.
- **FR-013**: Users MUST be able to turn around the home, tilt the view from straight above down to the level of the floor, move sideways and zoom, with the mouse, the trackpad and the keyboard. The zoom buttons and Fit in the view
  bar MUST work in 3D.
- **FR-014**: The viewpoint MUST NOT go below the lowest floor shown, and the home MUST NOT get lost from sight.
- **FR-033**: When dragging to turn or to look around, the home MUST follow the pointer: its near side goes right when dragging right. Users MUST be able to reverse this in their settings, with effect at once and in both directions.
- **FR-034**: This setting MUST be kept on the user's computer for all projects. It MUST NOT be part of a project, an edit or an undo step, or sent anywhere. If it can't be kept, the usual direction applies.
- **FR-015**: Viewpoints MUST NOT be saved in the project and MUST NOT be undo steps.

**Selecting and changing**

- **FR-016**: Users MUST be able to select a wall, an opening or a piece by clicking it in 3D, from outside and from inside. A drag that doesn't start on an arrow of FR-020 MUST only move the viewpoint. Walls, corners and openings MUST NOT be
  moved or resized by dragging in 3D.
- **FR-017**: The settings of what is selected and those of the floor MUST work in 3D as on the plan, and the 3D view MUST follow while the user types. Actions of the toolbar that don't need pointing at the plan MUST be offered too.
- **FR-018**: Changes made in 3D MUST go through the shared commands, with the same checks, reasons and undo history as on the plan.
- **FR-019**: Picking something to draw or place, or an action that needs pointing at the plan, MUST show the plan with that tool active.

**Dragging furniture**

- **FR-020**: From outside, a selected piece MUST have three arrows: along its width, along its depth, and up. Dragging an arrow MUST move the piece along that line only, both ways, by as much as the pointer goes along it, unless the piece snaps or is stopped. It MUST NOT turn the piece. Pieces
  MUST NOT move in any other drag in 3D. The arrows MUST keep their size on screen when zooming, MUST stay in sight in front of walls and furniture, and MUST NOT lie over each other or under the toolbar.
- **FR-021**: The rules of the furniture feature for possible places, lining up, Snap and Alt, marks, and one undo step on release MUST apply along the line of the arrow. A piece in a room MUST NOT be pulled out of the home, but MAY be pulled through a wall into another room. Escape MUST cancel the drag.
- **FR-035**: The upward arrow MUST change the height above the floor, also found in the settings. It MUST stop at the floor and the ceiling, and snap to them and to the tops and bottoms of furniture and the bottoms of windows nearby.
- **FR-022**: During the drag, the 3D view MUST show the piece at the place it would get, how far it has moved or its height above the floor, the guides, and the reason when it is stopped or marked. The viewpoint MUST NOT move.
- **FR-023**: While the pointer is where the line of the arrow can't be reached, such as beyond the horizon, the piece MUST stay at its last possible place.
- **FR-024**: Turning by a quarter turn, copying and deleting MUST be offered in the toolbar of the piece. Turning to another angle and resizing MUST be possible in its settings. The handles of the plan MUST NOT be shown in 3D.

**Inside**

- **FR-025**: Users MUST be able to go into a room by choosing its floor, look in every direction, walk, and leave with one action.
- **FR-026**: Inside, the eyes MUST be 160 cm above the part of the floor where the user stands, or just below a lower ceiling. Steps MUST NOT stop the user. All walls and the ceiling of the room MUST be shown.
- **FR-027**: Inside, walls and windows MUST stop the user. Doors and plain openings MUST let them through. Furniture MUST NOT stop them. Dragging inside
  MUST only look around: pieces can be selected there, but not dragged.

**Assistants, files and use without the internet**

- **FR-028**: A change by an assistant MUST be pointed out in 3D as on the plan, and MUST NOT move the viewpoint or switch the view.
- **FR-029**: The 3D view MUST NOT change project files, and no project MUST have to be prepared for it.
- **FR-030**: The 3D view MUST work without the internet, in the same way in the downloaded and the online Archi, and MUST NOT send anything.
- **FR-031**: When 3D can't be shown, Archi MUST say so in one sentence without a dialog, and everything else MUST go on working.

**Screen**

- **FR-032**: The screen MUST keep the zones of the approved mockup. The mockup and `design/README.md` MUST be updated with the 3D view and approved before it is built:

| Zone | New controls in this feature |
| --- | --- |
| View bar | 2D and 3D, in the places reserved for them. In 3D: going inside and leaving |
| Canvas | The 3D view in place of the plan, with what is selected, the marks of FR-009, and the guides and reasons of FR-022 |
| By the selection | In 3D, the toolbar with the actions of FR-017, and the three arrows of FR-020. No size field |
| Top bar | "Settings…" in the project menu, for FR-033. Snap also works for furniture in 3D. Sizes only concerns the plan, which has to be visible in 3D |
| Left rail, left panel, chat panel | Nothing new |

### Key Entities

- **3D view**: the home as it follows from the project: floors, walls, openings and furniture with their heights. It is worked out, never stored.
- **User settings**: what a user prefers in all their projects, kept on their computer. This feature adds the first one: the direction of turning.
- **Viewpoint**: where the 3D view is seen from, and in which direction, from outside or inside. It belongs to the screen, not to the project.

### Effects on the Rest of Archi

- **2D view**: unchanged, apart from the 2D and 3D buttons.
- **Project model and saved projects**: unchanged. All heights are already recorded, or come with the floors feature. Projects that open before this feature open after it.
- **MCP tools**: none is added or changed. What assistants change shows in both views.
- **Export**: not delivered yet, and not by this feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 4 out of 5 people new to Archi, given a furnished plan, switch to 3D, look at a named room from two sides and go back to the plan in under 1 minute and without help.
- **SC-002**: At least 4 out of 5 people say correctly, from the 3D view alone, which of three cabinets reaches higher than the bottom of a window.
- **SC-003**: In 100% of the tested plans, every wall, opening and piece in 3D is at the place, size and height of the project to within 1 mm.
- **SC-004**: At least 9 out of 10 pieces of the most usual kinds (bed, sofa, table, chair, toilet, bath, cooker, fridge, wardrobe, desk) are named correctly by people who only see the 3D view.
- **SC-005**: With a floor of 50 walls, 30 openings and 60 pieces, the 3D view appears within 1 second after the click, and a change shows within 100 milliseconds.
  Each movement of a dragged piece shows within 50 milliseconds.
- **SC-006**: With 5 such floors, on an ordinary laptop of the last five years, turning and walking show at least 30 images per second in 95% of the time.
- **SC-007**: After 1,000 random edits, undos and switches between the views, the 3D view is the same as one made afresh from the project, and switching alone has changed no project.
- **SC-008**: 100% of these checks pass in the downloaded Archi with the internet disconnected.
- **SC-009**: The online Archi still meets its target of 3 seconds before a first visitor can draw.
- **SC-010**: In 100% of the tested drags, an arrow changes only the place along its line, and the plan accepts the same piece at the same place.
- **SC-011**: At least 4 out of 5 people new to Archi move a sofa to another wall in 3D in under 30 seconds and without help, and without moving the viewpoint by mistake more than once.
- **SC-012**: The project owner, comparing the result side by side with the updated mockup, confirms that it feels the same.

## Assumptions

- The assumptions of the earlier features about the user, the screen, the language and the units still apply.
- **Dependency**: Several levels is delivered first, floors of the building and levels within a floor together, as decided on its branch on 2027-01-02. It was merged into the branch of this feature on 2027-01-02, before its last parts were done. Without it, there is no ceiling height to draw walls with.
- **Levels within a floor** are therefore part of this feature (FR-036). The approved mockup doesn't show them in 3D yet, so they are added to it and approved before they are built.
- The 3D view takes the place of the plan, as the 2D and 3D buttons of the approved mockup suggest. Both side by side would need room that small windows don't have.
- Hiding the floors above the current one makes the list of floors enough to choose what is seen. Choosing the top floor shows the whole home.
- Doors are shown open, as on the plan, and windows closed. The mockup settles how walls in the way are shown, and the look of each shape.
- 160 cm is the usual height of the eyes of a standing adult, and can't be changed yet.
- Stairs are a feature of their own. Until then, the way from one floor to another is choosing it in the list, also inside.
- **Out of scope**: drawing and placing in 3D, dragging walls, corners and openings in 3D, dragging furniture freely over the floor in 3D, to another floor, or from inside, choosing colours, materials and textures, lamps, sunlight and shadows at a given hour, realistic pictures, roofs, terrain and surroundings, furniture models from elsewhere, saving viewpoints, pictures, films and
  3D files, virtual reality, pictures of the 3D view for assistants, phones and tablets.
- **Constitution**: this delivers the 3D parts of I, II and VI. IX needs the approved mockup of FR-032 before building. The export part of VI still doesn't apply.
