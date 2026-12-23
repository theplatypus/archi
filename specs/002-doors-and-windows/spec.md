# Feature Specification: Doors and Windows

**Feature Branch**: `002-doors-and-windows`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Doors, windows and plain openings in walls, following the approved mockup (design/README.md rules 12 to 18 and design/mockup/index.html). Place them from the Build panel with a preview and distances; slide them along a wall or onto another; resize with handles or by typing; door types single, double and sliding, with hinge and opening side; width, height and height above the floor; they keep their place when walls move, are pushed aside when needed, and stop a move when there is no space; splitting, deleting and locking walls; undo, saving and reopening. Out of scope: 3D, furniture, decoration, networks, several levels, printing, export, the MCP server itself."

**Design reference**: the approved mockup, [design/mockup/index.html](../../design/mockup/index.html),
and rules 12 to 18 of its notes, [design/README.md](../../design/README.md). Where this specification
and the mockup differ, this specification applies.

**Builds on**: [Draw and Reshape a Floor Plan](../001-draw-and-reshape/spec.md), called "the first
feature" below. Its requirements still apply.

**Words used here**: an *opening* is a door, a window or a plain opening. A *plain opening* is a gap in
a wall with nothing in it. The screen calls it "Opening". The *free space* of an opening is the
stretch of its wall between its nearest neighbours: a corner, an attached wall or another opening.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Place doors and windows (Priority: P1)

The outline of the home is ready. The user picks a door or a window, points at a wall, sees exactly
where it will go, and clicks.

**Why this priority**: Everything else in this feature needs an opening in a wall.

**Independent Test**: From the starting room, place a door, a window and a plain opening, delete one,
and undo until the plan is back to the start.

**Acceptance Scenarios**:

1. **Given** the Build panel is open, **When** the user picks Door and points at a wall, **Then** a door
   90 cm wide is shown in that wall, with its width and its distance to each neighbour.
2. **Given** a door is shown, **When** the user moves the pointer to the other side of the wall or
   nearer its other end, **Then** the door opens towards the pointer, with its hinges on the side of
   the nearest neighbour.
3. **Given** a door is shown, **When** the user clicks, **Then** it is placed there and selected, the tool
   ends, and one undo removes it.
4. **Given** the door tool, **When** the pointer isn't near a wall, **Then** a short label asks the user to
   point at a wall, and clicking adds nothing.
5. **Given** the door tool, **When** the user points at a wall that has no space for it, **Then** a short
   label says so, and clicking adds nothing.
6. **Given** the door tool, **When** the user presses Escape, **Then** the tool ends and the plan is
   unchanged.
7. **Given** a selected opening, **When** the user deletes it with the button or the keyboard, **Then** the
   wall is whole again, without a question, and one undo brings the opening back.

---

### User Story 2 - Move and resize by dragging (Priority: P1)

The door isn't quite in the right place. The user slides it along the wall, makes it wider, or moves
it to another wall.

**Why this priority**: Adjusting by dragging is the feeling Archi is built around.

**Independent Test**: Slide a door along a wall, widen it with one handle, move it to another wall, and
undo three times.

**Acceptance Scenarios**:

1. **Given** an opening, **When** the user drags it, **Then** it slides along its wall, its distances
   update, and it never leaves the wall or overlaps a neighbour.
2. **Given** Snap is on, **When** an opening comes near the middle of its free space, **Then** it lands
   exactly there and a guide shows why.
3. **Given** an opening is being dragged, **When** the pointer clearly leaves its wall and reaches another
   wall with enough space, **Then** the opening moves to that wall. A door then opens towards the
   pointer.
4. **Given** an opening is being dragged, **When** the pointer goes past a neighbour with enough space
   beyond it, **Then** the opening continues on the other side.
5. **Given** a selected opening, **When** the user drags one of its two handles, **Then** its width
   changes and its other edge doesn't move. It stops at 30 cm and at the next neighbour.
6. **Given** any of these drags, **When** the user presses Escape, **Then** the plan returns to its state
   before the drag and no undo step is added.

---

### User Story 3 - Keep reshaping the home (Priority: P1)

With doors and windows in place, the user still drags walls, corners and partitions as freely as
before. The openings stay where they belong.

**Why this priority**: If openings got in the way of dragging walls, the plan would feel locked again.

**Independent Test**: Place a window in the top wall, drag the right wall into it and back in one
gesture, and compare the plan with the start.

**Acceptance Scenarios**:

1. **Given** a window in the top wall, **When** the left wall is dragged outwards, **Then** the window
   stays at the same place in the home and only its distance to the left corner changes.
2. **Given** a wall with an opening, **When** that wall is dragged sideways, **Then** the opening goes with
   it.
3. **Given** a window near a corner, **When** the corner or an attached partition reaches it, **Then** the
   window is pushed along its wall. It pushes the next opening if they touch.
4. **Given** a window pushed during a drag, **When** the user drags back in the same gesture, **Then** the
   window returns to its place.
5. **Given** a window that can't be pushed any further, **When** the drag continues, **Then** the plan stays
   at the last possible shape and a label by the pointer says there is no space for the window.
6. **Given** a partition attached beside a window, **When** the partition is dragged to the other side of
   the window, **Then** the window ends up at its own place, which is now in the other room.
7. **Given** a wall with an opening, **When** one of its corners is dragged so that the wall turns,
   **Then** the opening stays in the wall and keeps its distance to the end that didn't move, as long
   as there is space.

---

### User Story 4 - Keep openings in the project file (Priority: P1)

The user saves the plan, and finds every door and window as they left it another day.

**Why this priority**: Nobody places doors and windows in a tool that loses them.

**Independent Test**: Place one opening of each kind and type, change every setting, save, reopen
offline, and compare.

**Acceptance Scenarios**:

1. **Given** a plan with openings, **When** it is saved and reopened, **Then** each opening has the same
   wall, place, kind, type, sizes, hinges and opening side.
2. **Given** a file with an impossible opening, for example outside its wall or over another one,
   **When** the user opens it, **Then** Archi refuses it as damaged, and the current plan and the file
   stay unchanged.
3. **Given** a project saved before this feature, **When** the user opens it, **Then** Archi says that its
   format isn't supported, and the current plan and the file stay unchanged.

---

### User Story 5 - Get openings exactly right (Priority: P2)

The user has measured a window and its distance to the corner. They click those sizes and type the
real values.

**Why this priority**: The plan must match the real home, but a dragged opening is already useful.

**Independent Test**: Type the width of a window and its distance to a corner, and check both on the
plan.

**Acceptance Scenarios**:

1. **Given** a selected opening, **When** the user looks at the plan, **Then** its width and its distance to
   each neighbour are shown and can be clicked.
2. **Given** the width is clicked, **When** the user types 140 and chooses a side, **Then** the plan updates
   while they type and only the chosen edge moves. With "Both", the middle stays in place.
3. **Given** a distance is clicked, **When** the user types 50, **Then** the opening moves to exactly 50 cm
   from that neighbour and its width doesn't change.
4. **Given** the size field is open, **When** the typed value isn't possible, **Then** the field says why
   and how much space there is, the plan keeps its state, and the value can't be applied.

---

### User Story 6 - Choose the right door or window (Priority: P2)

The user makes the entrance a double door, turns the bathroom door so that it opens outwards, and
sets the height of the kitchen window.

**Why this priority**: These details make the plan true to the home once the openings are placed.

**Independent Test**: Turn one door into each type, flip its hinges and side, and change all sizes of a
window.

**Acceptance Scenarios**:

1. **Given** a selected single or sliding door, **When** the user presses the hinge button, **Then** the
   hinges, or the direction it slides, change to the other side.
2. **Given** a selected door, **When** the user presses the side button, **Then** it opens to the other side
   of the wall.
3. **Given** the settings of a door, **When** the user chooses Single, Double or Sliding, **Then** the plan
   shows the usual sign for that type.
4. **Given** a single door that still has its usual 90 cm, **When** it becomes a double door, **Then** it
   takes the usual 140 cm if there is space, and keeps 90 cm otherwise. A width the user has changed
   is always kept.
5. **Given** the settings of a window, **When** the user changes its width, height or height above the
   floor, **Then** the value is kept as one undoable step.
6. **Given** a value that isn't possible, **When** the user confirms it in the settings, **Then** the
   settings say why and the opening doesn't change.

---

### User Story 7 - Split, lock and delete walls with openings (Priority: P2)

The user keeps using the wall tools on walls that have doors and windows.

**Why this priority**: The wall tools already exist and must stay predictable.

**Independent Test**: Split a wall between two windows, lock one half, slide its window, and delete the
other half.

**Acceptance Scenarios**:

1. **Given** a wall with openings, **When** the user splits it between them, **Then** every opening stays at
   its place, in the part where it is.
2. **Given** the split tool, **When** the user points at an opening, **Then** no cut is offered there.
3. **Given** a locked wall, **When** the user adds, slides, changes or deletes an opening in it, **Then** it
   works, and the wall stays locked and doesn't move.
4. **Given** a wall with openings, **When** the user deletes the wall, **Then** its openings go with it,
   without a question, and one undo brings everything back.

### Edge Cases

- A connecting wall that would disappear holds an opening: it stays, and the drag stops when the opening
  has no more space.
- An attached partition slides along a locked wall and reaches an opening in it: the opening is pushed as
  in any other wall, because the lock holds the wall and not its openings.
- A new partition ends on an opening: the opening is pushed aside. If it has no space, the partition
  can't be placed there and the label says why.
- A thicker neighbouring wall takes space from an opening: the opening is pushed aside, or the
  thickness is refused with the reason.
- A thickness change of the wall itself: its openings go through the new thickness and keep their
  place.
- Two openings touch, with 0 cm between them: this is allowed.
- A door swings over another door, a wall or a corner: this is allowed. Archi doesn't check it.
- The user starts again from a rectangle, an L-shape or blank: the openings go with the old plan, and
  one undo brings everything back.
- A drag of an opening is let go outside the window or interrupted by the system: the first feature's
  rule for walls applies.
- Sizes are hidden: the sizes of the selected opening are still shown.
- A door near the edge of the window leaves no space for its toolbar: the toolbar goes to the other
  side of the wall, and never covers the open panel.
- The padlock of a locked wall would sit on an opening: it is shown beside the opening, when the wall
  has space for it.

## Requirements *(mandatory)*

### Functional Requirements

**Placing and deleting**

- **FR-001**: Users MUST be able to place doors, windows and plain openings in any wall or partition,
  locked or not.
- **FR-002**: New openings MUST have these usual sizes:

  | Kind | Width | Height | Height above the floor |
  | --- | --- | --- | --- |
  | Door, single | 90 cm | 210 cm | 0 cm |
  | Window | 120 cm | 120 cm | 90 cm |
  | Plain opening | 90 cm | 210 cm | 0 cm |

- **FR-003**: Before the click, Archi MUST show the opening in the wall under or near the pointer, with
  its width and its distance to each neighbour.
- **FR-004**: A new door MUST be a single door that opens to the pointer's side of the wall, with its
  hinges on the side of the nearest neighbour.
- **FR-005**: Placing an opening MUST select it and end the tool.
- **FR-006**: When an opening can't be placed where the user points, a short label MUST say why and
  clicking MUST add nothing.
- **FR-007**: Users MUST be able to delete the selected opening with its toolbar or the keyboard,
  without a confirmation.

**What is possible**

- **FR-008**: An opening MUST always be entirely inside the straight part of one wall, where the wall
  has its full thickness. It MUST NOT overlap another opening or the place where another wall is
  attached.
- **FR-009**: The width and the height of an opening MUST be between 30 and 1,000 cm, and its height
  above the floor between 0 and 1,000 cm. Only windows have a height above the floor that can be
  changed.
- **FR-010**: Openings MUST NOT change the area, the name or the limits of a room, or any size of a
  wall. Two rooms joined by a plain opening stay two rooms.

**Moving and resizing**

- **FR-011**: Dragging an opening MUST slide it along its wall to the possible place nearest to the
  pointer, including past its neighbours.
- **FR-012**: Dragging an opening clearly away from its wall and onto another one MUST move it there if
  it fits. Otherwise it MUST keep sliding along the wall it is in.
- **FR-013**: While an opening is placed or slides, it MUST land on whole centimetres from a neighbour
  and, with Snap on, be attracted to the middle of its free space, with a guide. Turning Snap off or
  holding Alt MUST stop the attraction to the middle.
- **FR-014**: The selected opening MUST have a handle on each edge. Dragging it MUST change the width
  and leave the other edge in place.
- **FR-015**: Users MUST be able to click the width of the selected opening, type a new one, and choose
  which edge moves: left, both or right, or up, both or down.
- **FR-016**: Users MUST be able to click the distance between the selected opening and a neighbour, and
  type a new one, which moves the opening without changing its width.
- **FR-017**: Typed sizes of openings MUST follow the first feature's rules for typed sizes: result shown
  while typing, precision, separators, Enter and Escape. A value that isn't possible MUST be refused
  with its reason and, when space is missing, how much there is.

**Doors and settings**

- **FR-018**: A door MUST be single, double or sliding. Users MUST be able to change its type, the side it
  opens to and, for single and sliding doors, the side of its hinges or the direction it slides.
- **FR-019**: Changing the type of a door MUST change its width to the usual width of the new type (90 cm
  single, 140 cm double, 90 cm sliding) only if it had the usual width of its old type and there is
  space.
- **FR-020**: Users MUST be able to change the width and height of any opening, and the height above the
  floor of a window, in its settings. A width changed there MUST keep the middle of the opening in
  place.
- **FR-021**: The plan MUST show each kind of opening and each type of door with its usual floor plan
  sign, including the swing and the side of a door.

**When walls change**

- **FR-022**: When a wall changes length without turning, its openings MUST stay at the same place in the
  home. When a wall moves sideways, they MUST move with it.
- **FR-023**: When a wall turns because one end moves, its openings MUST keep their distance to the end
  that didn't move. When both ends move, they MUST keep their distance to one of them.
- **FR-024**: When a corner, an attached wall or a thickness takes the place of an opening, the opening
  MUST be pushed along its wall by no more than needed, and push the next one in turn. An attached wall
  MUST push it to the side where the middle of the opening was before the change. During one drag,
  this MUST be worked out from the plan before the drag, so that dragging back restores it.
- **FR-025**: When an opening can't be pushed any further, the change MUST stop at the last possible plan,
  or be refused if it isn't a drag, with a short reason that names the door, window or opening.
- **FR-026**: Splitting a wall MUST keep every opening at its place, and MUST NOT be possible through an
  opening.
- **FR-027**: Deleting a wall MUST delete its openings in the same undo step.
- **FR-028**: Openings MUST NOT have a lock. Locking a wall MUST NOT prevent adding, moving, changing or
  deleting its openings.

**Edits, undo and files**

- **FR-029**: Each placement, drag, typed size, setting and deletion MUST be one undo step, and MUST NOT
  open a dialog.
- **FR-030**: Every change to an opening MUST follow the same checks and the same undo history whether it
  comes from the screen or, later, from an agent.
- **FR-031**: A project file MUST record every opening with its wall, place, kind, sizes and, for a door,
  its type, hinges and opening side, so that reopening it gives the same plan to within 0.1 mm.
- **FR-032**: Files with openings MUST have a new format version. Archi MUST refuse earlier project files
  with a clear message and leave them unchanged.
- **FR-033**: Archi MUST refuse a file whose openings break FR-008 or FR-009.

**Screen**

- **FR-034**: The screen MUST keep the zones of the approved mockup. The new controls are:

| Zone | New controls in this feature |
| --- | --- |
| Left panel | Build: door, window, opening. Settings of the selected opening: door type, width, height, height above the floor |
| Canvas | Openings, their handles, sizes and guides, and the opening being placed |
| By the selection | Opening toolbar (settings, hinges, side, delete) and the existing size field |

- **FR-035**: Only one opening can be selected at a time. Selecting an opening MUST clear the selection of
  walls, and the reverse.

### Key Entities

- **Opening**: a door, a window or a plain opening. It belongs to exactly one wall and can't exist
  without it. It has a place along that wall, a width, a height and a height above the floor.
- **Door**: an opening with a type (single, double or sliding), a side it opens to and, unless it is
  double, a side for its hinges or the direction it slides.
- **Wall**: as in the first feature. It may now hold any number of openings that fit.

### Effects on the Rest of Archi

- **2D view**: delivered by this feature.
- **3D view**: not delivered yet. Heights and heights above the floor are recorded now so that 3D can use
  them. Walls have no height yet, so Archi can't check that an opening fits under the ceiling.
- **Saved projects**: the format changes and gets a new version. As the constitution requires before
  Archi 1.0, there is no migration, so projects saved before this feature can't be opened.
- **MCP tools**: not delivered yet. Placing, moving, changing and deleting openings must be described in the
  shared commands, so that the MCP server can offer them without new rules.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Someone new to Archi adds a door and two windows to the starting room, with a given
  distance to a corner for each, in under 2 minutes and without help.
- **SC-002**: Placing an opening takes at most two clicks once the Build panel is open.
- **SC-003**: No gesture on an opening, or on a wall with openings, opens a dialog, and one undo always
  restores the exact plan from before it.
- **SC-004**: After 10,000 random edits that mix walls and openings, every opening still follows FR-008
  and FR-009, none has disappeared unless it, its wall or its plan was removed, the number of locks
  that the user didn't ask for is 0, and no error has occurred.
- **SC-005**: With a plan of 50 walls and 30 openings, the plan visibly keeps up with the pointer: each
  movement is shown within 50 milliseconds.
- **SC-006**: 100% of saved projects reopen with the same openings, with the internet disconnected.
- **SC-007**: The project owner, comparing the result side by side with the approved mockup, confirms
  that the gestures of rules 12 to 18 feel the same, and that dragging walls without openings
  feels as it did before this feature.

## Assumptions

- The assumptions of the first feature about the user, the screen, the language and the units still
  apply.
- Openings go straight through their wall. Their sizes are those of the hole in the wall, without
  frames.
- The distance to a neighbour is the same on both faces of the wall, because it is measured along the
  part of the wall with its full thickness.
- One tool places one opening. Placing several means picking the tool again, as in the approved mockup.
- The usual sizes in FR-002 and FR-019 are starting values and can't be configured yet.
- Out of scope: French windows, bay windows, folding, pocket and garage doors, roof windows, how a window
  opens, frames, shutters, materials and colours, copying openings, selecting several at once, checking
  building rules or door swings, 3D, furniture, decoration, networks, several levels, printing, export,
  and the MCP server itself.
- Constitution principles that don't apply yet: III and the MCP parts of IV and VII, because there is no
  MCP server; the 3D parts of I and II; and the export part of VI.
