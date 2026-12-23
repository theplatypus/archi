# Feature Specification: Draw and Reshape a Floor Plan

**Feature Branch**: `001-draw-and-reshape`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Draw and reshape a floor plan in 2D, following the approved mockup (design/README.md and design/mockup/index.html). First slice of Archi: start from a rectangle, an L-shape or a blank plan; draw walls and partitions; drag walls and corners; see and type inside and outside sizes; split a wall and drag one half; lock, change thickness and delete; name rooms and see their areas; undo and redo; save the project to a local file and reopen it. Out of scope: doors, windows, 3D, furniture, decoration, networks, several levels, printing, export, MCP."

**Design reference**: the approved mockup, [design/mockup/index.html](../../design/mockup/index.html),
and its notes, [design/README.md](../../design/README.md). Where this specification and the mockup
differ, this specification applies.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Shape a home by dragging walls (Priority: P1)

Someone planning their home opens Archi and finds a simple rectangular room. They drag walls and
corners until the outline looks like their home. They see the sizes change as they drag, and nothing
stops them or asks them a question.

**Why this priority**: This is the feeling Archi is built around, and the reason for starting over.
Without it, nothing else matters.

**Independent Test**: Open Archi, turn the starting rectangle into an irregular outline using only
drags, and undo back to the rectangle.

**Acceptance Scenarios**:

1. **Given** Archi has just opened, **When** the user looks at the plan, **Then** it shows a room of
   1,000 × 800 cm inside with 30 cm walls, its sizes and its area (80.0 m²), and no wall, corner,
   angle or size is locked.
2. **Given** the starting room, **When** the user drags the left wall 100 cm to the right, **Then** the
   wall moves sideways, the top and bottom walls get shorter and keep their direction, and the inside
   width reads 900 cm.
3. **Given** the starting room, **When** the user drags a corner, **Then** it follows the pointer in any
   direction, the angle is shown, and the inside sizes of the walls that don't touch it stay the same.
4. **Given** a drag in progress, **When** the pointer reaches a place that would make the plan
   impossible, **Then** the plan stays at the last possible shape, a short label by the pointer says
   why, and the drag continues as soon as the pointer returns to a possible place.
5. **Given** a drag in progress, **When** the user presses Escape, **Then** the plan returns to its shape
   before the drag and no undo step is added.
6. **Given** a finished drag, **When** the user undoes once, **Then** the plan returns to its shape before
   the drag.

---

### User Story 2 - Get the sizes exactly right (Priority: P1)

The user has measured their home. They read the sizes on the plan, click the ones that are wrong, and
type the real value.

**Why this priority**: A plan is only useful when its sizes match the real home. Dragging gives the
shape, typing gives the accuracy.

**Independent Test**: Starting from the rectangle, type the four sizes of a real room and compare the
plan with the measurements.

**Acceptance Scenarios**:

1. **Given** a plan, **When** nothing is selected, **Then** each wall has its inside and outside sizes on
   the plan, except that two equal and opposite inside sizes of a room may be shown once.
2. **Given** a plan, **When** the user selects a wall, **Then** all sizes of that wall are shown and
   highlighted.
3. **Given** the starting room, **When** the user clicks the 1,000 cm inside size, types 850 and keeps
   "Right", **Then** the plan updates while they type, the right wall moves, the left wall stays, and
   the angles don't change.
4. **Given** the size field is open, **When** the user chooses the other side or both sides, **Then** the
   walls on the chosen side move instead.
5. **Given** the size field is open, **When** the user turns off "Keep the angles", **Then** only the end
   of that wall moves and the neighbouring wall changes direction.
6. **Given** the size field is open, **When** the typed length isn't possible, **Then** the field says why,
   the plan keeps its shape, and the size can't be applied.

---

### User Story 3 - Split a wall to make a recess (Priority: P1)

The home isn't a plain rectangle. The user cuts a wall in two and drags one part to make a recess, an
extension or an L-shape.

**Why this priority**: Splitting and dragging turns a rectangle into any real outline without
redrawing it.

**Independent Test**: From the rectangle, make an L-shape with one split and one drag.

**Acceptance Scenarios**:

1. **Given** a selected wall, **When** the user chooses Split and points at the wall, **Then** the cut
   point and the length on each side of it are shown.
2. **Given** the cut point is shown, **When** the user clicks, **Then** the wall becomes two walls, both
   stay selected, and the split tool ends.
3. **Given** a wall split in two, **When** the user drags one half sideways, **Then** a connecting wall
   appears between the halves and the room stays closed.
4. **Given** two halves joined by a connecting wall, **When** the user drags one half back in line,
   **Then** the connecting wall disappears.

---

### User Story 4 - Keep my work (Priority: P1)

The user saves the plan as a file on their own computer and opens it again another day, without an
account or an internet connection.

**Why this priority**: Nobody draws their home in a tool that loses it.

**Independent Test**: Draw a plan, save it, close Archi, disconnect from the internet, open the file
and compare.

**Acceptance Scenarios**:

1. **Given** a changed plan, **When** the user saves it, **Then** a project file is written where they
   chose and Archi shows that everything is saved.
2. **Given** a saved project file, **When** the user opens it, **Then** walls, sizes, thicknesses, room
   names and locks are exactly as they were saved.
3. **Given** unsaved changes, **When** the user closes Archi or opens another project, **Then** Archi
   warns them before anything is lost.
4. **Given** a file that is damaged, isn't an Archi project or has an unsupported format version,
   **When** the user opens it, **Then** Archi says so clearly, keeps the current plan, and leaves the
   file unchanged.

---

### User Story 5 - Divide the home into rooms (Priority: P2)

The user draws partitions inside the outline, sees each room's area straight away, and names the
rooms.

**Why this priority**: Rooms and areas make the outline a home. The outline comes first.

**Independent Test**: Divide the starting rectangle into three named rooms and check their areas.

**Acceptance Scenarios**:

1. **Given** the starting room, **When** the user draws a partition from the top wall to the bottom
   wall, **Then** there are two rooms, each with its own inside sizes and area, and the outer walls
   remain whole.
2. **Given** a partition that ends on a wall, **When** that wall is dragged, **Then** the partition stays
   attached and gets longer or shorter.
3. **Given** a partition between two rooms, **When** it is dragged, **Then** both rooms' sizes and areas
   change while the outline stays the same.
4. **Given** a room, **When** the user clicks its name and types another, **Then** the new name is shown,
   and the room keeps it when its walls are moved.
5. **Given** a room split by a new partition, **When** the partition is finished, **Then** one of the two
   rooms keeps the name and the other has the default name.

---

### User Story 6 - Draw from a blank plan (Priority: P2)

The user prefers to draw. They start from a blank plan or an L-shape and draw wall after wall, clicking
or typing each length.

**Why this priority**: It suits people who have a sketch in hand, but the rectangle already covers
most homes.

**Independent Test**: From a blank plan, draw a closed room of 400 × 300 cm measured along the middle
of its walls, typing at least one length.

**Acceptance Scenarios**:

1. **Given** the wall tool, **When** the user clicks a start point and moves the pointer, **Then** the
   wall being drawn, its length, its angle to the previous wall and any alignment are shown.
2. **Given** a wall being drawn, **When** the user types 400 and presses Enter, **Then** a wall of exactly
   400 cm is placed in the direction shown and the next wall starts from its end.
3. **Given** a chain of walls, **When** the user clicks its first corner, **Then** the room closes, gets a
   name and an area, and the chain ends.
4. **Given** a wall being drawn, **When** it would cross or overlap another wall, **Then** the user sees
   why and clicking adds nothing.
5. **Given** a wall being drawn, **When** the user presses Escape, **Then** the chain ends and finished
   walls stay. Pressing Escape again leaves the tool.
6. **Given** any plan, **When** the user starts again from a rectangle, an L-shape or blank, **Then** the
   plan is replaced without a question and one undo brings the old one back.

---

### User Story 7 - Adjust a single wall (Priority: P3)

The user changes the thickness of a wall, locks one that is certain, or deletes one.

**Why this priority**: Useful finishing touches once the shape is right.

**Independent Test**: Change one wall's thickness, lock another, try to move it, unlock it, and delete
a partition.

**Acceptance Scenarios**:

1. **Given** the left wall of the starting room is selected, **When** its thickness changes from 30 to 20 cm, **Then** the inside
   sizes of the room stay the same and the outside sizes shrink.
2. **Given** a wall, **When** the user clicks the padlock, **Then** the wall shows a padlock, and the same
   button unlocks it.
3. **Given** a locked wall, **When** the user drags it, or drags something that would move it, **Then**
   nothing moves and its padlock is highlighted, without a dialog.
4. **Given** a partition between two rooms, **When** the user deletes it, **Then** it disappears without a
   question, the rooms become one, and one undo brings it back.

### Edge Cases

- An outer wall is deleted: the room is open, so its name and area disappear. When it is closed again
  or the deletion is undone, the name comes back.
- A partition's host wall is deleted: the partition stays where it is with a free end, which can be
  dragged and attached again.
- Dragging a wall would squeeze a room to nothing, turn it inside out, or push a wall through another:
  the drag stops at the limit.
- Part of a wall is dragged past the point where a partition is attached: the drag stops there.
- A drag is let go outside the window, or is interrupted by the system: the plan returns to its shape
  before the drag. Coming back into the window without letting go continues it.
- The user undoes while drawing a chain: the last wall disappears, the chain ends, the tool stays on.
- Two rooms with names become one: one of the two names stays.
- The plan is blank: the area reads 0.0 m², and Save and Open still work.
- Saving fails, for example because the disk is full: Archi says so, the plan is still marked as
  unsaved, and an earlier version of the file isn't damaged.
- A size is typed with a comma, a point or spaces ("1 250,5"): all are understood.
- A very small room has no space for its name or sizes: they are hidden until the user zooms in or
  selects the wall.

## Requirements *(mandatory)*

### Functional Requirements

**Starting and drawing**

- **FR-001**: A new project MUST open with one closed rectangular room, 1,000 × 800 cm inside, with
  30 cm walls.
- **FR-002**: Users MUST be able to start again from a rectangle, an L-shape or a blank plan as one
  undoable step.
- **FR-003**: Users MUST be able to draw walls (30 cm thick by default) and partitions (7 cm by default)
  as a chain of clicks, or by typing a length and pressing Enter. The length of a wall being drawn is
  measured along its middle.
- **FR-004**: While a wall is drawn, Archi MUST show the wall, its length, its angle to the wall it
  starts from, and the alignments in use.
- **FR-005**: Drawing MUST be able to start and end on an existing corner or anywhere along an existing
  wall, and joining an existing corner or wall MUST end the chain.
- **FR-006**: A wall that ends along another wall MUST NOT cut it, and MUST stay attached to it when
  either is moved.

**Reshaping**

- **FR-007**: Dragging a wall MUST move it sideways only. Neighbouring walls MUST keep their direction
  and change length.
- **FR-008**: Dragging a corner MUST move it freely and show its angle. A corner attached along a wall
  MUST slide along that wall. The free end of a wall MUST be attachable to a corner or wall.
- **FR-009**: Moving walls and corners MUST NOT change the inside sizes of outline walls that don't touch
  what moved.
- **FR-010**: Users MUST be able to split a wall at a chosen point, with the length on each side shown
  before confirming.
- **FR-011**: Dragging a wall that is in line with its neighbour MUST add a connecting wall between them.
  A connecting wall whose length returns to zero MUST disappear.
- **FR-012**: The plan MUST always be possible: no wall shorter than 8 cm, no walls crossing, and no
  walls overlapping, thickness included, except where they are joined.
- **FR-013**: When a drag reaches an impossible position, the plan MUST stay at the last possible one and
  show a short reason by the pointer.

**Snapping and locks**

- **FR-014**: With Snap on, drawing and dragging MUST be attracted to alignments with other corners, and
  drawing MUST also be attracted to right and 45° angles. Guides MUST show what attracts.
- **FR-015**: Users MUST be able to turn Snap off, or suspend it by holding Alt during a gesture.
- **FR-016**: Snapping MUST NOT create a lock or any rule that affects later edits.
- **FR-017**: Nothing MUST be locked unless the user locks it. Users MUST be able to lock and unlock a
  wall, which fixes its position, length and thickness and prevents splitting and deleting it. Other walls attached along
  a locked wall MAY still slide along it.
- **FR-018**: An edit that a lock prevents MUST leave the plan unchanged and highlight the padlock that
  prevents it, without a dialog.

**Sizes**

- **FR-019**: Archi MUST show the inside and outside sizes of every wall next to it, updated during
  every gesture. Two equal and opposite inside sizes of a room MAY be shown once.
- **FR-020**: Users MUST be able to hide all sizes except those of the selected wall.
- **FR-021**: Users MUST be able to click any size and type a length, choose which side moves (left,
  both, right, or up, both, down), and choose whether neighbouring walls keep their angles, which is on
  by default.
- **FR-022**: The plan MUST show the result while a size is typed. Enter MUST apply it as one undoable
  step and Escape MUST leave the plan unchanged.
- **FR-023**: Lengths MUST be shown in whole centimetres on the plan and accepted to the millimetre when
  typed, up to 10,000 cm. The size field MUST show the length to the millimetre.

**Walls and rooms**

- **FR-024**: Users MUST be able to change the thickness of a wall from 1 to 200 cm. For an
  outline wall, the inside face MUST stay in place. For other walls, the middle MUST stay in place.
- **FR-025**: Users MUST be able to delete the selected walls without a confirmation.
- **FR-026**: Every closed space MUST be recognised as a room, with a name and its floor area between the
  inside faces of its walls, in m² with one decimal. The total area MUST be shown at all times.
- **FR-027**: Users MUST be able to rename a room on the plan. The name MUST stay with the room when its
  walls move.

**Undo, view and keyboard**

- **FR-028**: Every completed edit MUST be one undo step. Users MUST be able to undo and redo every edit
  made since the project was opened.
- **FR-029**: Escape MUST cancel, in this order, the current gesture or field, the current tool, the open
  panel, and the selection.
- **FR-030**: Users MUST be able to zoom at the pointer, move around the plan, and fit it on screen.
  Changing the view MUST NOT count as an edit.
- **FR-031**: Undo, redo, delete, save and open MUST have the usual keyboard shortcuts of the user's
  operating system.

**Project files**

- **FR-032**: Users MUST be able to create, save, save under another name, and open a project as a file
  on their own computer, without an account or an internet connection.
- **FR-033**: A project file MUST record its format version, its length unit, and all walls, thicknesses,
  locks and room names, so that reopening it gives the same plan to within 0.1 mm.
- **FR-034**: Archi MUST refuse a damaged file, a file that isn't a project, and an unsupported format
  version, with a clear message. The current plan and the file MUST stay unchanged.
- **FR-035**: Archi MUST show whether there are unsaved changes, and MUST warn before closing or opening
  another project would lose them.
- **FR-036**: A failed save MUST NOT damage an existing file.

**Screen**

- **FR-037**: The screen MUST follow the approved mockup. No control may be placed outside the zones
  below, and no zone may move when the selection changes.

| Zone | Controls in this feature |
| --- | --- |
| Top bar | Project menu (new, open, save, save as) opened from the name on the left, unsaved mark, undo, redo, Snap, Sizes, total area |
| Left rail | Build |
| Left panel | Build: wall, partition, start again from a rectangle, L-shape or blank. Wall settings: thickness |
| Canvas | The plan, its sizes, room names and areas, scale |
| View bar | Zoom, Fit |
| By the selection | Wall toolbar (settings, split, lock, delete) and size field |

### Key Entities

- **Project**: the plan and what is needed to reopen it: format version, length unit, name.
- **Corner**: a point where walls meet or end. It may be attached along a wall.
- **Wall**: a straight wall between two corners. It has a kind (wall or partition), a thickness, a face
  or middle line that stays in place when the thickness changes, and may be locked.
- **Outline wall**: a wall of a starting rectangle or L-shape, including the parts it is split into and
  the connecting walls between them. It is positioned by its inside face, so inside sizes stay stable.
  Walls the user draws are positioned by their middle.
- **Room**: a space enclosed by walls. Its area and sizes follow from the walls and are never entered
  separately. Only its name is given by the user.

### Effects on the Rest of Archi

- **2D view**: delivered by this feature.
- **3D view and MCP tools**: not delivered yet. The project must hold everything they will need about
  walls and rooms, without relying on what the 2D screen shows.
- **Saved projects**: this feature defines the first project format. Before Archi 1.0 it may change
  without a migration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the starting rectangle, someone new to Archi makes an L-shaped home with given outside
  sizes in under 2 minutes, without help.
- **SC-002**: Someone new to Archi reproduces a measured home of 4 rooms, with every inside size within
  1 cm, in under 10 minutes.
- **SC-003**: In every plan made only by drawing, dragging, typing, splitting or starting again, the
  number of locks is 0.
- **SC-004**: No drag, whatever its path, opens a dialog, and one undo always restores the exact plan
  from before it.
- **SC-005**: With a plan of 50 walls, the plan visibly keeps up with the pointer: each movement is shown
  within 50 milliseconds.
- **SC-006**: After 10,000 random edits, the plan is still possible as defined in FR-012 and no error
  has occurred.
- **SC-007**: 100% of saved projects reopen with the same walls, sizes, names and locks, with the
  internet disconnected.
- **SC-008**: The project owner, comparing the result side by side with the approved mockup, confirms
  that every gesture in "Behaviour to keep" feels the same.

## Assumptions

- Archi is used by one person at a time, on a computer with a mouse or trackpad and a keyboard, in a
  window at least 760 pixels wide. Touch screens and phones come later.
- The interface is in English, with lengths in centimetres and areas in square metres.
- The name in the top bar is the project's file name, or "Untitled" before the first save.
- Undo history isn't saved in the project file.
- There is no automatic saving in this feature. The warning about unsaved changes protects the work.
- The mockup shows Furnish, Decorate, Networks and 3D as placeholders. Archi shows each one only when
  its feature is delivered, so that no button leads nowhere. Their places in the rail and view bar stay
  reserved.
- The mockup lets separate walls overlap by their thickness. That is a limit of the mockup, not a
  wanted behaviour (see FR-012).
- The mockup's code isn't reused.
- Out of scope: doors, windows, 3D, furniture, decoration, networks (electricity and plumbing), several
  levels, printing, export, MCP, curved walls, and importing the first iteration's files.
- Constitution principles that don't apply yet: III and the MCP parts of IV and VII, because there is no
  MCP server; the 3D parts of I and II; and the export part of VI.
