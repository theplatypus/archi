# Feature Specification: Several Levels

**Feature Branch**: `008-several-levels`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "Several levels in a home. Two distinct notions must both be present, and might require separate changes: (1) several floors in the
building, stacked one above the other; (2) several levels within the same floor: parts of one floor at different heights, such as a sunken living room or a raised
platform. Reuse what still fits from the draft of the first iteration, multi-level projects."

**Builds on**: [Draw and reshape](../001-draw-and-reshape/spec.md), [Doors and windows](../002-doors-and-windows/spec.md),
[Tools for assistants](../003-mcp-server/spec.md) and [Furniture](../005-furniture/spec.md). Their rules apply on every floor, unless this specification says otherwise.

**Words used here**:

- A *floor* is one storey of the building, such as the ground floor or the basement. Floors are stacked. Each has its own walls, openings, rooms and furniture.
- A *level* is a part of one floor at its own height, such as a platform. Levels of the same floor lie side by side, never one above the other.
- A *step* is the line on the plan where two levels meet inside a room.
- The *main height* of a floor is the height of everything on it that has no level of its own.

## Two Parts

The two notions share a word in everyday language, but not much else. They are specified as two parts, so that each can be planned, built, tested and delivered as a
separate change. Neither needs the other.

| | Part A: floors of the building | Part B: levels within a floor |
| --- | --- | --- |
| Answers | "My house has an upper floor and a basement" | "My living room is two steps lower than my kitchen" |
| On the plan | One plan per floor, one shown at a time | One plan, with parts at different heights |
| Relation | One above the other | Side by side |
| Stories | 1, 2, 3 | 4, 5 |
| Requirements | FR-001 to FR-020, FR-046 | FR-021 to FR-036 |

Story 6 and FR-037 to FR-045 apply to each part when it is delivered. Part A comes first, because more homes need it.

## Clarifications

### Session 2026-12-31

- Q: Can a part of a floor have its own ceiling height, different from the rest of that floor? → A: Yes, optionally. A level follows the ceiling of its floor unless the user types a ceiling height for it.
- Q: What should Archi do when furniture, a door or a window is too tall for the ceiling above it? → A: Allow it, and mark it in amber with the reason, as for furniture in front of a window.
- Q: When the user moves an outside wall, what should happen to the same wall on the other floors? → A: Nothing, but the plan makes it clear. Outside walls that line up look like one wall. Once they are apart,
  both are drawn, and the one of the other floor has the name of its floor. This only changes the drawing: no wall is cut.

### Session 2027-01-02

- Q: When the floor under a window or a door is raised or lowered, does the window or door move with it? → A: No. Windows and doors keep their place in the wall. Only furniture moves with the floor. This replaces the first version of
  FR-033 and FR-034.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add the other floors of my home (Part A, Priority: P1)

Someone has drawn the ground floor of their house. They add an upper floor that starts with the same outside walls, then a basement, and go from one to the other.

**Why this priority**: A house with an upper floor can't be described today. Everything else about floors needs this.

**Independent Test**: Draw a ground floor with partitions, a door and furniture. Add a floor above with the same outside walls and a blank one below, rename one, switch between
the three, save, reopen, and undo everything.

**Acceptance Scenarios**:

1. **Given** a new project, **When** it opens, **Then** it has one floor, named "Ground floor", and drawing works exactly as before this feature.
2. **Given** a ground floor with outside walls, partitions, openings and furniture, **When** the user adds a floor above with the same outside walls, **Then** the new floor is shown, is
   named "Floor 1", and has only those outside walls, at the same place and with the same thickness, all unlocked.
3. **Given** that new floor, **When** the user moves one of its walls, **Then** the ground floor doesn't change, and the reverse.
4. **Given** a ground floor, **When** the user adds a blank floor below, **Then** it is named "Basement", is empty, and is shown.
5. **Given** several floors, **When** the user picks another one, **Then** its plan replaces the one shown, at the same zoom and position, and this isn't an undo step.
6. **Given** a project with three floors, **When** it is saved and reopened, **Then** every floor is back with its name, order, heights and content.

---

### User Story 2 - Line up a floor with the one below (Part A, Priority: P1)

While drawing the upper floor, the user sees the ground floor faded under it, and puts a partition exactly above a wall of the ground floor.

**Why this priority**: Walls that carry the house, stairs and pipes usually line up from floor to floor. Without this, users would have to measure and retype.

**Independent Test**: On the upper floor, draw a partition that snaps to two walls of the ground floor, try to select a ground floor wall, then hide the ground floor.

**Acceptance Scenarios**:

1. **Given** the user is on Floor 1, **When** the ground floor is shown underneath, **Then** its walls and openings are faded, and can't be mistaken for those of Floor 1.
2. **Given** Snap is on, **When** a wall is drawn near a wall or corner of the faded floor, **Then** it is attracted to it, with a guide, and isn't attached to it.
3. **Given** the faded floor, **When** the user clicks or drags one of its walls, **Then** nothing on that floor is selected or moved.
4. **Given** the faded floor, **When** the user hides it, **Then** only the current floor is shown, nothing snaps to the other one any more, and this isn't an undo step.
5. **Given** a ground floor and a Floor 1 with the same outside walls, **When** the user looks at either of them, **Then** each outside wall looks like one wall, without the name of the other floor.
6. **Given** those floors, **When** the user drags an outside wall of the ground floor 50 cm outwards, **Then** the wall of Floor 1 appears faded at its place during the drag, with the name "Floor 1" and the distance
   of 50 cm, and Floor 1 doesn't change. **When** the wall is dragged back, **Then** they look like one wall again.

---

### User Story 3 - Set heights, rename and delete floors (Part A, Priority: P2)

The user gives the basement its real ceiling height, calls the top floor "Attic", and deletes a floor they added to try something.

**Why this priority**: The usual heights and names are good enough to start with.

**Independent Test**: In a project with three floors, change a ceiling height, rename a floor, delete the middle one, and undo each change.

**Acceptance Scenarios**:

1. **Given** a floor, **When** the user opens its settings, **Then** they can change its name, its ceiling height and the thickness up to the floor above, and they see the height at which the
   floor lies.
2. **Given** three floors, **When** the ceiling of the ground floor gets 10 cm higher, **Then** the floors above lie 10 cm higher and their plans don't change.
3. **Given** a floor with walls and furniture, **When** the user deletes it, **Then** it goes without a question, a message says which floor was deleted and offers to undo, and one
   undo brings back everything on it.
4. **Given** a project with one floor, **When** the user looks at deleting it, **Then** this isn't possible, and Archi says that a home needs at least one floor.

---

### User Story 4 - Draw a platform or a sunken part (Part B, Priority: P1)

The user has a large room with a living area that is 30 cm lower than the rest. They draw a line across the room and give the lower side its height.

**Why this priority**: This is what the second notion is about, and it is useful in a home with a single floor.

**Independent Test**: In the starting room, draw a step from one wall to another, set one side to -30 cm, drag the step, draw a closed platform elsewhere, and undo.

**Acceptance Scenarios**:

1. **Given** a room, **When** the user draws a step from one wall to another, **Then** the room is divided into two levels without a wall between them, the smaller one is selected, and
   its height can be typed at once.
2. **Given** a room, **When** the user draws a step that comes back to its start, **Then** the inside of that line is a level of its own.
3. **Given** two levels in one room, **When** the user looks at the plan, **Then** they see which one is higher and by how much, also without colour.
4. **Given** a room with a step, **When** its height or place changes, **Then** the room keeps one name, one area and the same wall sizes.
5. **Given** a step, **When** the user drags it, **Then** both levels change shape continuously, without a dialog, and one undo restores the plan.
6. **Given** a step, **When** the user deletes it, **Then** the two levels become one, at the height of the larger one, and one undo brings both back.

---

### User Story 5 - Give a whole room its own height (Part B, Priority: P2)

In an old house, the kitchen lies 15 cm lower than the hall. The user sets the height of the kitchen, and the door between them shows that there is a step.

**Why this priority**: Common in real homes, and it takes less than drawing a step.

**Independent Test**: In a plan with two rooms and a door between them, set one room to -15 cm, then put a chest of drawers under a window of that room.

**Acceptance Scenarios**:

1. **Given** a room without steps, **When** the user sets its height to -15 cm, **Then** the whole room is at that height, and nothing had to be drawn.
2. **Given** two rooms at different heights with a door between them, **When** the plan is shown, **Then** the door shows that there is a step and its height.
3. **Given** a window that starts 90 cm above the floor and a chest of drawers of 80 cm under it, **When** the level they are in is raised by 20 cm, **Then** the window keeps its place in the wall, its settings say 70 cm above the floor, the
   chest of drawers is 20 cm higher, and both are marked. **When** the level goes back, **Then** the mark disappears.
4. **Given** a low window beside a platform, **When** a piece that fits under it on the main height is moved onto the platform and becomes too high, **Then** the window and the piece are marked, as for furniture today.
5. **Given** a floor with a 250 cm ceiling and a level at +135 cm, **When** the user gives that level a ceiling height of 250 cm, **Then** its settings show 250 cm up to the ceiling instead of 115 cm, and
   neither the rest of the floor nor the floors above move.
6. **Given** a wardrobe of 215 cm under a ceiling of 250 cm, **When** the level it stands on is raised to +60 cm, **Then** the level is raised, the wardrobe is marked, and its settings say that it is 215 cm high
   with 190 cm up to the ceiling. **When** the level goes back to +30 cm, **Then** the mark disappears.
7. **Given** a door between two rooms at the main height, **When** both rooms are lowered by 30 cm, **Then** the door keeps its place, and its settings say that it is 30 cm above the floor. **When** the user types 0 there, **Then** it stands on
   the lower floor.

---

### User Story 6 - Let an assistant work on any floor and level (Parts A and B, Priority: P2)

The user asks: "Add an upper floor with two bedrooms, and make the living room 30 cm lower."

**Why this priority**: An assistant must be able to do what the editor can. It follows from the parts themselves.

**Independent Test**: With a test assistant, read a home with three floors and a platform, change a floor that isn't shown, delete a floor, get one refusal, and undo in Archi.

**Acceptance Scenarios**:

1. **Given** a connected assistant, **When** it reads the plan, **Then** it gets every floor with its name, order, heights and content, every level with its height, and which floor the user sees.
2. **Given** the user is on the ground floor, **When** the assistant changes Floor 1, **Then** the user stays on the ground floor, and the message says what changed and on which floor.
3. **Given** the assistant adds a floor and its rooms in one change, **When** the user undoes once, **Then** all of it goes.
4. **Given** the assistant tries to delete the only floor, **When** Archi refuses, **Then** the answer gives the reason and nothing has changed.

---

### Edge Cases

**Floors**

- The floor below has no closed room: "Same outside walls" isn't offered, and Archi says why. A blank floor can still be added.
- The floor to copy has several separate outlines, such as a house and a garage: the outside walls of all of them are copied.
- Two outside walls line up over a part of their length only, because one floor is smaller: they look like one wall there, and the rest is drawn separately. Neither wall is cut.
- Two outside walls have the same outside face and another thickness, as when an upper floor has thinner walls: they line up.
- The current floor is deleted: the one below is shown, or the one above if there is none below.
- The ground floor is deleted: the floor above becomes the ground floor. If there is none above, the highest basement does.
- A floor with locked walls is deleted: it goes too, as when starting again from a rectangle, because one undo restores it with its locks.
- Undo or redo concerns a floor that isn't shown: Archi shows that floor, so that the user sees what happened.
- The user starts again from a rectangle, an L-shape or blank: only the current floor is replaced.
- A floor is smaller or larger than the one below, or lies beside it: this is allowed. Archi doesn't check what carries it.
- The user switches floors while drawing a chain of walls: the chain ends, and what was already drawn stays.
- An assistant deletes the floor that the user is looking at: another one is shown as above, and the message says so.

**Levels**

- A step is left unfinished, with Escape or by changing tool: nothing is added.
- A wall is drawn across a step, or is dragged over one: this is allowed. Each side of the wall keeps its levels.
- A partition where a step ends is deleted: the step keeps a free end. It no longer divides the room, and looks different until it is attached again.
- Rooms at different heights become one because a wall is deleted: the new room gets the height of the larger one, unless steps still divide it.
- An outside wall is deleted, so that the room is open: its heights disappear, like its name, and come back when it is closed again.
- Both sides of a step have the same height: the step stays and shows no difference, until the user changes a height or deletes it.
- A piece of furniture stands across a step: this is allowed. It rests on the highest level under it.
- A door or window touches two levels, on one side of the wall or on both: its height above the floor counts from the highest one.
- A level is raised past the lower edge of a door or window: this is allowed. Its settings give a height below 0, and it isn't marked for that.
- A door or window is dragged to a part at another height: it keeps its height in the wall there too, until the user types another one.
- A step is dragged under a piece: the piece stays at its place and rests on the level that is now under it.
- A level with its own ceiling height is raised or lowered: its ceiling moves with it, and the height up to it stays the same.
- The ceiling of a floor would come down to a level that follows it, or below: this isn't possible, and Archi names the level.
- The top of a piece or an opening is exactly at the ceiling: nothing is marked.
- A piece or an opening is under two ceilings, because it touches two levels: the lowest one counts.
- A piece is both too tall for the ceiling and in front of a window: it has one mark, and its settings give both reasons.
- A piece stands outside every room, such as on a terrace: it has no ceiling, and isn't marked for it.
- A level is lower than the thickness of the floor: this is allowed, also above another floor. Archi doesn't check the space that is left below.

## Requirements *(mandatory)*

### Functional Requirements

**Part A: floors of the building**

*Adding and choosing*

- **FR-001**: A project MUST have at least one floor and at most 20. A new project MUST have one, the ground floor, which starts as before this feature.
- **FR-002**: Users MUST be able to add a floor above the highest one and below the lowest one, as one undo step. The new floor MUST be shown.
- **FR-003**: When adding a floor, users MUST be able to choose between the same outside walls as the floor next to it and a blank one, without a dialog. When there are no outside walls to copy,
  Archi MUST say why that choice isn't possible.
- **FR-004**: Copying outside walls MUST take the walls between a room and the outside, with their place and thickness. It MUST NOT take partitions between rooms, openings, names, furniture, levels or locks.
  Later changes on one floor MUST NOT change another.
- **FR-005**: Users MUST be able to see all floors in their order from top to bottom, and to show another one with at most two clicks. This MUST keep the zoom and position, and MUST NOT be an
  edit or an undo step.
- **FR-006**: Only the current floor MUST be editable on the plan. Changing floor MUST clear the selection.
- **FR-007**: Opening a project MUST show its ground floor.

*Names, heights and deleting*

- **FR-008**: A floor that the user hasn't named MUST be named after its position: "Ground floor", "Floor 1", "Floor 2" and so on above, "Basement", "Basement 2" and so on below. Users MUST be
  able to give another name of at most 60 characters. An empty name MUST bring back the usual one.
- **FR-009**: Every floor MUST have a ceiling height, from 100 to 1,000 cm and 250 cm at first, and a thickness up to the floor above, from 0 to 100 cm and 20 cm at first.
- **FR-010**: Floors MUST be stacked without gaps: each lies above the one below by the ceiling height and thickness of that one. The ground floor MUST lie at 0. These heights MUST follow by themselves
  and be shown in the settings.
- **FR-011**: Users MUST be able to delete any floor but the last one, without a confirmation. The others MUST close the gap, with the ground floor still at 0, and one undo MUST restore everything, locks included.
- **FR-012**: After a floor is deleted, a message MUST name it and offer to undo.

*Lining up*

- **FR-013**: Archi MUST be able to show another floor faded under the current one: the floor below for floors above the ground, and the floor above for basements. On the ground floor, no whole floor is shown, only the walls
  of FR-046.
- **FR-014**: Users MUST be able to hide and show the faded floor. It MUST be shown at first. This MUST NOT be an edit or an undo step.
- **FR-046**: An outside wall of the current floor and one of the floor directly above or below *line up* where their outside faces are at the same place, to the millimetre. There, they MUST look like one wall.
  Everywhere else, the outside walls of those floors MUST be drawn faded, each with the name of its floor, also during a gesture. While an outside wall is dragged or selected, the distance to the nearest parallel
  one of each of those floors MUST be shown, from outside face to outside face, unless they line up. This MUST NOT change, cut, move or attach a wall on any floor. FR-014 to FR-016 apply to these walls too.
- **FR-015**: The faded floor MUST show its walls and openings, except where its outside walls line up with those of the current floor (FR-046), without sizes, names of rooms or furniture. It MUST NOT react to clicks and drags.
- **FR-016**: With Snap on, drawing and dragging walls MUST also be attracted to the corners and wall faces of the faded floor. This MUST NOT attach anything to that floor.

*Areas and undo*

- **FR-017**: The top bar MUST show the total area of the current floor. With several floors, the list of floors MUST show the area of each and of the whole home.
- **FR-018**: All floors MUST share one undo history. Before undoing or redoing a change on another floor, Archi MUST show that floor.
- **FR-019**: Starting again from a rectangle, an L-shape or a blank plan MUST only replace the current floor.
- **FR-020**: With a single floor, no edit of the earlier features MUST take more actions than before.

**Part B: levels within a floor**

*Drawing and heights*

- **FR-021**: Users MUST be able to draw a step as a chain of straight lines inside a room, from a wall or another step to a wall or another step, or back to its own start. Lengths can be typed, and Snap and
  Alt work as for walls. A whole chain MUST be one undo step, and an unfinished one MUST NOT be kept.
- **FR-022**: Every space enclosed by walls and steps MUST be able to have its own height, compared with the main height of its floor. A room without steps MUST be able to have one too, without drawing.
- **FR-023**: A height MUST be between -300 and +300 cm and, for a level that follows the ceiling of its floor, stay below that ceiling. 0 is the main height. Users MUST be able to type it, to the millimetre.
- **FR-024**: After a step is drawn, the smaller side MUST be selected and 15 cm higher than before, ready for another height to be typed. If the ceiling leaves no space for that, it MUST keep its height.
- **FR-025**: The settings of a level MUST show its height, its area and the height up to its ceiling. A level MUST follow the flat ceiling of its floor unless the user types a ceiling height for it, from
  100 to 1,000 cm above that level. Users MUST be able to go back to the ceiling of the floor. The ceiling of a level MUST NOT change where any floor lies.

*What it looks like*

- **FR-026**: The plan MUST show the height of every level that isn't at the main height, and for every step which side is lower. This MUST NOT rely on colour alone, and a step MUST NOT look like a wall.
- **FR-027**: A door or plain opening between two heights MUST show that there is a step, and its height.
- **FR-028**: Steps and levels MUST NOT change the name or area of a room, the total area, or any size of a wall.

*Changing*

- **FR-029**: Users MUST be able to drag a step sideways, drag its corners, type its distance to the nearest wall on either side, and delete it, as for a partition. A step MUST NOT have a lock.
- **FR-030**: The end of a step on a wall MUST follow that wall. Walls and steps MAY cross. Two steps MUST NOT cross each other.
- **FR-031**: When an edit of a step or a wall isn't possible because of a step, the drag MUST stop at the last possible plan with a short reason, without a dialog.
- **FR-032**: When a level is divided, both parts MUST keep its height and its own ceiling height, if it has one. When levels become one, the result MUST have both from the larger one. During one drag, this MUST be worked out from the plan
  before the drag, so that dragging back restores it.

*Openings and furniture*

- **FR-033**: The height above the floor of an opening MUST be shown and typed from the highest level that touches it, on either side of its wall. That of a piece of furniture MUST count from the highest level under it. A new opening MUST have
  its usual height above that level. Doors and plain openings MUST have this setting too where a level beside them, or their lower edge, isn't at the main height.
- **FR-034**: Changing a level or a step MUST NOT move an opening in its wall, up or down included: its height above the floor changes instead. A piece of furniture MUST keep its height above the floor, and so moves up or down with its level.
  Neither MUST move on the plan.
- **FR-035**: Whether a piece covers an opening MUST be decided with the real heights of both, levels included. The rest of that rule stays as in the furniture feature.
- **FR-036**: Steps MUST NOT stop or push aside furniture or openings.

**Both parts**

*Too tall for the ceiling*

- **FR-045**: A piece of furniture or an opening whose top is higher than the lowest ceiling above it MUST be marked in the same way as a piece that covers an opening, also during a gesture. A short label MUST say why during the
  gesture, and its settings MUST give both heights afterwards. This MUST NOT prevent, stop or change any edit, or ask a question. The mark MUST disappear once it fits, and MUST NOT be saved. An assistant's change
  that causes it MUST be applied, with a warning in the answer.

*Edits, files and assistants*

- **FR-037**: Every change to a floor, a step or a level MUST be one of the shared commands, with the same checks and undo history from the screen and from an assistant.
- **FR-038**: An assistant that reads the plan MUST get all floors with their names, order, heights, areas and content, all steps and levels with their heights, and which floor the user sees.
- **FR-039**: An assistant MUST be able to change any floor without changing which one the user sees. The message in Archi MUST name the floor when it isn't the one shown. A change that leaves
  open which floor it concerns MUST be refused.
- **FR-040**: "Look only" MUST prevent all these changes, and deleting a floor MUST be announced to the assistant as deleting.
- **FR-041**: A project file MUST record every floor, step and level, so that reopening it gives the same home to within 0.1 mm. The faded floor and the current floor MUST NOT be saved.
- **FR-042**: Each part MUST give project files a new format version. Archi MUST refuse earlier files with a clear message and leave them unchanged.
- **FR-043**: Everything in this specification MUST work without the internet, and in the same way in the downloaded and the online Archi.

*Screen*

- **FR-044**: The screen MUST keep the zones of the approved mockup. The mockup and `design/README.md` MUST show the controls of a part, and be approved, before that part is built:

| Zone | Part A | Part B |
| --- | --- | --- |
| Top bar | The name of the current floor, in the place planned for it. It opens the list of floors: choosing, adding, areas, showing the faded floor, settings | None |
| Left panel | Settings of a floor: name, ceiling height, thickness, height at which it lies, delete | Build: the step tool. Settings of a level: height, area, height up to the ceiling, its own ceiling height |
| Canvas | The faded floor, outside walls of other floors that don't line up, each with the name of its floor, guides to all of these, and the marks of FR-045 | The marks of FR-045, steps, their handles and sizes, the heights of levels, and the sign in openings |
| By the selection | None | Step toolbar (delete) and the existing size field |

### Key Entities

- **Building**: the ordered stack of floors of a project. One of them is the ground floor.
- **Floor**: one storey. It has a name, a ceiling height and a thickness up to the floor above, and its own walls, openings, rooms, furniture, steps and levels. The height at which it lies follows from the
  floors between it and the ground.
- **Current floor**: the one that is shown and can be edited. It belongs to the view, not to the project.
- **Step**: a chain of straight lines on one floor, where two levels meet. It has no height of its own: that is the difference between its two sides.
- **Level**: a space enclosed by walls and steps, inside a room, with a height compared with the main height of its floor, and possibly a ceiling height of its own. A room has one or several.

### Effects on the Rest of Archi

- **2D view**: delivered by this feature, one floor at a time.
- **3D view**: not delivered yet. The heights of floors and levels recorded here are what it will need to stack them.
- **Saved projects**: the format changes with each part. As the constitution requires before Archi 1.0, there is no migration, so projects saved before can't be opened.
- **MCP tools**: new ones to add, change and delete floors, and to draw, move and delete steps and set heights. Those that exist have to say which floor they concern, and their descriptions say so.
- **Export**: not delivered yet. It will have to contain every floor and level with its heights.

## Success Criteria *(mandatory)*

### Measurable Outcomes

**Part A**

- **SC-001**: At least 4 out of 5 people new to Archi add an upper floor with the same outside walls, draw a partition exactly above a wall of the ground floor, and go back to the ground floor, in under
  3 minutes and without help.
- **SC-002**: In a home with floors of 270, 270 and 300 cm from the ground up, thickness included, the floors lie at 0, 270 and 540 cm, and stay correct after any height is changed or any floor is deleted.
- **SC-012**: At least 4 out of 5 people new to Archi, after moving an outside wall of the ground floor, can say without help that the upper floor hasn't moved, and by how much the two are apart.
- **SC-003**: With 5 floors of 50 walls, 30 openings and 60 pieces each, another floor is shown within 200 milliseconds, and the plan keeps up with the pointer as it does with one floor: each movement is shown
  within 50 milliseconds.

**Part B**

- **SC-004**: At least 4 out of 5 people new to Archi make a part of a room 30 cm lower and say correctly, from the plan alone, which side is lower and by how much, in under 2 minutes and without help.
- **SC-005**: In 100% of tested combinations of level, opening and furniture heights, Archi marks exactly the pieces and openings that FR-035 and FR-045 describe, whichever of the heights was changed last.
- **SC-006**: In 100% of tested plans, adding, moving and deleting steps leaves all wall sizes, room names and areas as they were.

**Both parts**

- **SC-007**: After 10,000 random edits on several floors with steps, the plan of each floor follows all the rules, edits of one floor have changed no other, the number of locks that the user didn't ask for is 0, and
  no error has occurred.
- **SC-008**: One undo always restores the exact home from before an edit, also after a floor has been deleted.
- **SC-009**: 100% of saved projects reopen with the same floors, steps and levels, with the internet disconnected.
- **SC-010**: Asked to add an upper floor with two bedrooms and a corridor to a given house, an assistant gets it right in at least 9 out of 10 tries, without help.
- **SC-011**: The project owner, comparing the result side by side with the updated mockup, confirms that it feels the same, and that a home with a single floor at a single height feels as it did before.

## Assumptions

- The assumptions of the first features about the user, the screen, the language and the units still apply.
- **From the first iteration**: this keeps its stacked floors, copied outside walls, faded floor with snapping, usual heights and independent floors. It leaves out changing the order of floors,
  migration, files with attachments and 3D display. Deleting a floor asks no question any more, because undo restores it, as for walls.
- **A mezzanine or gallery**, with usable space underneath, is a floor of its own that covers only a part of the one below. It isn't a level, because levels never lie one above the other.
- **A house in split level**, whose halves are half a floor apart, is drawn as floors with a level of, for example, +135 cm that
  has its own ceiling height, on each floor.
- 250 cm, 20 cm and 15 cm are starting values for the ceiling, the thickness and a new level. The limits are proposals too.
- The ceiling of a floor is flat, and counts from its main height. That of a level with its own is flat too, and counts from that level. The ceiling under a sunken part of the floor above isn't lowered.
- Archi gives the height up to the ceiling, and marks furniture and openings that are too tall for it, but doesn't check whether people can stand or pass there.
- Steps have straight lines, as walls do. Ramps and slopes aren't levels.
- **Constitution**: IX needs the approved mockup of FR-044 before each part is built. Principles that don't apply yet: the 3D parts of I and II, and the export part of VI.
- **Stairs are the feature that follows this one**, as the owner decided on 2026-12-31: between floors, with the hole they need in the floor above, and between levels of a floor. Until then, the
  plan shows floors and levels without the way from one to the other.
- **Out of scope**: stairs, 3D, roofs and sloping ceilings, ramps, changing the order of floors, inserting a floor between two others, copying a whole floor, showing several floors side by side, holes in a floor, checking what
  carries what, building rules, terrain and the height of the ground outside, printing and export.
