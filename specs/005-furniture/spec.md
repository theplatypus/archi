# Feature Specification: Furniture

**Feature Branch**: `005-furniture`

**Created**: 2026-12-27

**Status**: Approved on 2026-12-27, with its mockup

**Input**: User description: "Furniture ; if it is the right moment to add height parameters to openings and furnitures (e.g if a window is 70cm height, we cannot put a 90cm height furniture underneath), consider it in the specs"

**Builds on**: [Draw and Reshape a Floor Plan](../001-draw-and-reshape/spec.md), called "the first feature" below,
[Doors and Windows](../002-doors-and-windows/spec.md), called "the openings feature", and
[MCP Server](../003-mcp-server/spec.md), called "the assistant feature". Their requirements still apply.

**Words used here**: a *piece* is one item of furniture or equipment in the plan, such as a bed, a fridge or a bath. Its
*back* is the side that usually stands against a wall. Its *top* is its height above the floor plus its own height. An
*opening* is a door, a window or a plain opening. A piece *stands against* an opening when it is less than 10 cm from the
face of the wall there, and in front of any part of the opening's width. It *covers* the opening when it also shares some
height with it, as FR-010 defines.

## Clarifications

### Session 2026-12-27

- Q: How should Archi treat a piece that is too high for a window? → A: Only warn. The user can go on, and both the piece and
  the window are clearly marked.
- Q: How should the furniture be offered? → A: By type of room, with the usual sizes of each piece. For example, kitchen
  elements come in widths of 60, 80, 100 and 120 cm.

## Why Heights Belong Here

It is the right moment. Openings already record their height, and windows their height above the floor, but nothing uses
them yet. Once pieces have heights too, Archi can tell a chest of drawers that fits under a window from one that covers it.
Adding heights later would change the project file and the tools for assistants a second time.

In the example of the request, the 70 cm are read as the window's *height above the floor*, not the height of its glass.

Walls and ceilings still have no height. That only matters once there is a 3D view, and is left to it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Furnish a room (Priority: P1)

The walls, doors and windows are there. The user opens Furnish, chooses Bedroom, picks a bed in the size they want, sees it
in the plan to scale, and clicks where it goes.

**Why this priority**: Everything else in this feature needs a piece in the plan.

**Independent Test**: In the starting room, place a bed against a wall and a table in the middle, delete one, and undo until
the plan is back to the start.

**Acceptance Scenarios**:

1. **Given** the Bedroom list is open, **When** the user picks Double bed and points into a room, **Then** a bed of
   160 × 200 cm is shown there to scale, with its distances to the walls around it.
2. **Given** a piece is being placed and Snap is on, **When** it comes near a wall, **Then** it turns its back to the wall
   and touches it.
3. **Given** a piece is shown at a possible place, **When** the user clicks, **Then** it is placed and selected, the tool
   ends, and one undo removes it.
4. **Given** a piece is being placed, **When** the user points where there is no space for it nearby, **Then** a short label
   says so, and clicking adds nothing.
5. **Given** a piece is being placed, **When** the user presses Escape, **Then** the tool ends and the plan is unchanged.
6. **Given** a selected piece, **When** the user deletes it with the button or the keyboard, **Then** it is gone without a
   question, and one undo brings it back.

---

### User Story 2 - Try another layout by dragging (Priority: P1)

The user wonders whether the sofa would be better on the other side. They drag it there, turn it, and look.

**Why this priority**: Trying layouts is the reason to furnish a plan.

**Independent Test**: Drag a sofa from one wall to another, turn it, move it to the next room, and undo three times.

**Acceptance Scenarios**:

1. **Given** a piece, **When** the user drags it, **Then** it follows the pointer and its distances to the walls update.
2. **Given** Snap is on, **When** a dragged piece comes near a wall or lines up with another piece, **Then** it lands exactly
   there and a guide shows why.
3. **Given** a piece is being dragged, **When** the pointer goes through a wall into another room, **Then** the piece first slides
   along the wall, and is on the other side once that is nearer to the pointer.
4. **Given** a selected piece, **When** the user presses the turn button, **Then** it makes a quarter turn. Dragging its turn
   handle gives any angle.
5. **Given** a selected chair, **When** the user presses the copy button, **Then** an identical chair is placed beside it and
   selected.
6. **Given** any of these drags, **When** the user presses Escape, **Then** the plan returns to its state before the drag and
   no undo step is added.

---

### User Story 3 - See what doesn't fit under a window (Priority: P1)

The kitchen window starts at 70 cm above the floor. The user puts a 90 cm high cabinet under it. Archi lets them, but marks
both the cabinet and the window and says why. The user decides: a lower cabinet, a higher window, or leave it.

**Why this priority**: It is what the user asked for, and a plan seen from above can't show this mistake.

**Independent Test**: Set a window to 70 cm above the floor. Put a piece of 90 cm under it, then change it to 70 cm, and
compare.

**Acceptance Scenarios**:

1. **Given** a window at 70 cm above the floor, **When** the user drags a piece 90 cm high in front of it, **Then** the piece
   goes there, both are marked at once, and a label says that the piece is 90 cm high and the window starts at 70 cm.
2. **Given** that piece is let go there, **When** the user goes on with something else, **Then** no question is asked, and both
   stay marked.
3. **Given** the same window, **When** a piece 70 cm high or less stands under it, **Then** nothing is marked.
4. **Given** a marked piece and window, **When** the user lowers the piece to 70 cm, raises the window to 90 cm, or moves
   one of them away, **Then** both marks disappear.
5. **Given** a marked piece or window, **When** the user selects either, **Then** its settings give the reason, with the
   name of the other one and both heights.
6. **Given** a tall piece against a wall, **When** the user places or slides a window or a door behind it, **Then** the opening
   goes there, and both are marked.
7. **Given** a wall cabinet whose underside is above the top of a door, **When** the user places it over the door,
   **Then** nothing is marked.

---

### User Story 4 - Keep reshaping a furnished home (Priority: P1)

With the furniture in place, the user still drags walls and partitions as freely as before.

**Why this priority**: If furniture got in the way of dragging walls, the plan would feel locked.

**Independent Test**: Place a wardrobe against the right wall, drag that wall inwards and back in one gesture, and compare
the plan with the start.

**Acceptance Scenarios**:

1. **Given** a piece against a wall, **When** the wall is dragged away from it, **Then** the piece stays at the same place in
   the home.
2. **Given** a piece, **When** a wall, a corner or a partition reaches it, **Then** the piece is moved aside by no more than
   needed, and keeps its angle and sizes.
3. **Given** a piece that was moved aside during a drag, **When** the user drags back in the same gesture, **Then** it returns
   to its place.
4. **Given** a partition, **When** it is dragged to the other side of a piece, **Then** the piece ends up at its own place,
   which is now in the other room.
5. **Given** a piece that has no possible place left in the home, **When** the drag continues, **Then** the plan stays at the last
   possible shape and a label says there is no space for that piece.

---

### User Story 5 - Keep furniture in the project file (Priority: P1)

The user saves the plan and finds every piece as they left it another day.

**Why this priority**: Nobody furnishes a plan in a tool that loses it.

**Independent Test**: Place one piece of each kind, change every setting, save, reopen offline, and compare.

**Acceptance Scenarios**:

1. **Given** a furnished plan, **When** it is saved and reopened, **Then** each piece has the same kind, name, place, angle
   and sizes, including its heights, and the same pieces and openings are marked.
2. **Given** a file with an impossible piece, for example inside a wall, **When** the user opens it, **Then**
   Archi refuses it as damaged, and the current plan and the file stay unchanged.
3. **Given** a project saved before this feature, **When** the user opens it, **Then** Archi says that its format isn't
   supported, and the current plan and the file stay unchanged.

---

### User Story 6 - Use real sizes (Priority: P2)

The user has measured their wardrobe. They type its width, depth and height, and its distance to the corner.

**Why this priority**: A layout is only worth trusting with real sizes, but usual ones already help.

**Independent Test**: Type the three sizes of a wardrobe and its distance to a wall, and check them on the plan.

**Acceptance Scenarios**:

1. **Given** the settings of a piece, **When** the user changes its width, depth, height, height above the floor, angle or name, **Then**
   the value is kept as one undoable step.
2. **Given** a selected piece, **When** the user drags the handle of one side, **Then** that side moves and the opposite one
   doesn't. It stops at the smallest size and at a wall.
3. **Given** a selected piece, **When** the user clicks a distance to a wall and types 50, **Then** the piece moves to exactly
   50 cm from that wall, and its sizes don't change.
4. **Given** a base cabinet of 60 cm, **When** the user picks 80 cm among its usual sizes in the settings, **Then** it becomes
   80 cm wide in one undoable step.
5. **Given** nothing in the list is right, **When** the user picks Other, **Then** a plain box is placed, which they can name
   and size.

---

### User Story 7 - Let an assistant furnish (Priority: P2)

The user asks their assistant to furnish the bedroom. It places a bed, two bedside tables and a wardrobe that leaves the
window free.

**Why this priority**: Furnishing takes many small steps, which an assistant does well, but it needs everything above.

**Independent Test**: From an assistant, place a low piece under a window, then a high one, and undo both in Archi.

**Acceptance Scenarios**:

1. **Given** a connected assistant that may change the plan, **When** it places, moves, changes or deletes a piece, **Then**
   the change shows in Archi, is named as the assistant's, and one undo takes it back.
2. **Given** a window at 70 cm above the floor, **When** the assistant places a piece 90 cm high under it, **Then** the change
   is applied, both are marked in Archi, and the answer warns the assistant with the names and both heights.
3. **Given** a furnished plan, **When** the assistant reads it, **Then** it gets every piece with its room, place, angle and
   sizes, what covers what, and the kinds it can add with their usual sizes.

### Edge Cases

- The top of a piece is exactly at the height where the window starts: nothing is marked.
- A tall piece stands 10 cm or more from the wall in front of a window: nothing is marked. The warning is about pieces against
  the window, not about light or view.
- A piece stands against a wall at a corner, beside a window in the other wall: each wall is checked on its own.
- A piece at an angle has one corner less than 10 cm from an opening: it stands against it if that part is in front of the
  opening.
- A window is in an inside partition: pieces on both sides are checked.
- A wall drag brings a window or a door to a piece that is too high for it: the piece stays, and both are marked.
- A piece covers two windows, or two pieces cover the same one: all of them are marked, and each gives all its reasons.
- An opening that is marked is deleted, or its wall is: the mark of the piece disappears with it.
- A piece overlaps another one, such as a chair under a table: this is allowed. Archi doesn't check it.
- A door swings over a piece: this is allowed, as for door swings in the openings feature.
- A piece is outside every room, such as a table on a terrace or on a blank plan: this is allowed.
- A new partition is drawn through a piece: the piece is moved aside. If it has no space, the partition can't be placed there
  and the label says why.
- A wall is split, locked or deleted: the pieces beside it stay as they are.
- The user starts again from a rectangle, an L-shape or blank: the pieces go with the old plan, and one undo brings everything
  back.
- A copy has no space beside the original: it goes to the nearest possible place. If there is none, a label says so and
  nothing is added.
- Several pieces are under the pointer, such as a wall cabinet over a base cabinet: a click selects the highest one, and
  clicking again selects the next one below.
- A piece covers the name of a room: the name stays readable, and the piece can still be dragged.

## Requirements *(mandatory)*

### Functional Requirements

**Placing and deleting**

- **FR-001**: Users MUST be able to add the pieces of the [list by room](#pieces-by-room), which come with Archi.
- **FR-002**: The Furnish panel MUST offer the pieces by type of room: Kitchen, Living room, Dining room, Bedroom, Bathroom,
  Office, Entrance and laundry, and Other. A piece that is usual in several rooms MUST be in each of them.
- **FR-003**: Each piece MUST show its usual sizes, and picking one MUST start placing the piece in that size. Picking the
  piece itself MUST use its first choice.
- **FR-004**: The type of room only sorts the list. Users MUST be able to put any piece in any room.
- **FR-005**: Before the click, Archi MUST show the piece to scale under the pointer, with its distances to the walls.
- **FR-006**: Placing a piece MUST select it and end the tool. When it can't go where the user points, a short label MUST say
  why, and clicking MUST add nothing.
- **FR-007**: Users MUST be able to copy the selected piece, and to delete it with its toolbar or the keyboard, without a
  confirmation.

**What is possible**

- **FR-008**: A piece MUST NOT overlap a wall. It MAY be in a room or outside, and MAY overlap other pieces.
- **FR-009**: The width and depth of a piece MUST be between 10 and 1,000 cm, its height between 1 and 1,000 cm, and its height
  above the floor between 0 and 1,000 cm.
- **FR-010**: A piece *covers* an opening when it stands against it and is neither entirely below nor entirely above it. For a
  window, below means that its top is not higher than the window's height above the floor. For any opening, above means that its
  underside is not lower than the top of the opening. Touching heights don't count as covering.
- **FR-011**: Covering an opening MUST NOT prevent, stop or change any edit, and MUST NOT ask a question. While it lasts, the
  piece and the opening MUST both be clearly marked on the plan, including during a gesture, whichever of them was edited last. The mark MUST NOT rely
  on colour alone, and MUST disappear from each of them as soon as nothing
  concerns it any more.
- **FR-012**: While a gesture makes a piece cover an opening, a short label MUST say why. Afterwards, the settings of both MUST give
  the reason: the name of the other one and the two heights that don't go together. For a door or a plain opening, naming it is enough.
- **FR-013**: Pieces MUST NOT change the area, the name or the limits of a room, or any size of a wall.

**Moving, turning and resizing**

- **FR-014**: Dragging a piece MUST move it with the pointer, or to the possible place nearest to it, as openings do. When that is
  clearly away from the pointer, the piece MUST stay at the last possible place with a short reason, and follow again as soon as it can.
- **FR-015**: With Snap on, a piece that is placed or dragged MUST be attracted to walls, turning its back to them, and to the sides
  of nearby pieces, with a guide. If it leaves the wall in the same gesture, it MUST return to its earlier angle. Turning
  Snap off or holding Alt MUST stop this.
- **FR-016**: Snapping MUST NOT attach a piece to a wall or to another piece.
- **FR-017**: Users MUST be able to turn a piece by a quarter turn with one action, which moves it aside if a wall is in the way, and to any angle with a handle. With Snap on, the
  handle MUST be attracted to every 15° and to the directions of the nearest wall.
- **FR-018**: The selected piece MUST have a handle on each side, which changes its width or depth and leaves the opposite side in
  place. It MUST stop at the last possible size, with a short reason.
- **FR-019**: The plan MUST show the width and depth of the selected piece, and its distance to the nearest wall straight in front of each side where
  there is one. Users MUST be able to click each of them and type a new value. A distance moves the piece without resizing it.
- **FR-020**: Users MUST be able to change the width, depth, height, height above the floor, angle and name of any piece in
  its settings, and to pick another of its usual sizes there. A width or depth changed there MUST keep the middle of the piece in place, or its back if it touches a wall.
- **FR-021**: Typed values MUST follow the first feature's rules for typed sizes. A value that isn't possible MUST be refused
  with its reason.

**When walls change**

- **FR-022**: A piece MUST stay at the same place in the home when walls change, unless it would overlap a wall there.
- **FR-023**: Otherwise it MUST go to the nearest possible place to where it was before the change, with the same angle and
  sizes. A piece that was in a room MUST end up in a room. During one drag, this MUST be worked out from the plan
  before the drag, so that dragging back restores it.
- **FR-024**: When there is no such place, the change MUST stop at the last possible plan, or be refused if it isn't a drag, with
  a short reason that names the piece.
- **FR-025**: Openings MUST be pushed aside by walls as in the openings feature, before pieces are. Pieces MUST NOT
  limit where an opening can be, and an edit of an opening MUST NOT move a piece.

**Edits, undo, files and assistants**

- **FR-026**: Each placement, copy, drag, turn, typed size, setting and deletion MUST be one undo step, and MUST NOT open a dialog.
- **FR-027**: Pieces MUST NOT have a lock. Locking a wall MUST NOT prevent any edit of the pieces beside it.
- **FR-028**: Every change to a piece MUST be one of the shared commands, with the same checks and undo history from the screen
  and from an assistant.
- **FR-029**: An assistant that reads the plan MUST get every piece with its kind, name, room, place, angle and sizes, which one is
  selected, which openings each one covers, and the kinds that exist with their usual sizes. A change that makes a piece cover an
  opening MUST be applied, with a warning in its answer.
- **FR-030**: A project file MUST record every piece with its kind, name, place, angle and all sizes, so that reopening it gives
  the same plan to within 0.1 mm.
- **FR-031**: Files with furniture MUST have a new format version. Archi MUST refuse earlier project files with a clear message
  and leave them unchanged. It MUST refuse a file whose pieces break FR-008 or FR-009, and MUST open one whose
  pieces cover openings. Marks MUST NOT be saved, because they follow from the plan.

**Screen**

- **FR-032**: The plan MUST show each kind of piece with its usual floor plan sign, to scale, so that its back can be told from its
  front. A piece that isn't on the floor MUST look different, with a dashed outline.
- **FR-033**: Only one piece can be selected at a time. Selecting a piece MUST clear the selection of walls and
  openings, and the reverse.
- **FR-034**: The screen MUST keep the zones of the approved mockup. The mockup and `design/README.md` MUST be updated with these
  controls and approved before they are built:

| Zone | New controls in this feature |
| --- | --- |
| Left rail | Furnish, in the place reserved for it |
| Left panel | Furnish: the types of room, their pieces and usual sizes. Settings of the selected piece: name, usual sizes, width, depth, height, height above the floor, angle, and what it covers. Settings of an opening: what covers it |
| Canvas | Pieces, their handles, sizes and guides, the piece being placed, and the marks of FR-011 |
| By the selection | Piece toolbar (settings, turn, copy, delete) and the existing size field |

### Pieces by Room

Sizes in centimetres, as width × depth. The size in **bold** is the first choice.

**Kitchen**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Base cabinet | 30, 40, 45, 50, **60**, 80, 90, 100, 120 × 60 | 90 | 0 |
| Drawer unit | 40, **60**, 80, 90, 100, 120 × 60 | 90 | 0 |
| Sink unit | 60, **80**, 100, 120 × 60 | 90 | 0 |
| Wall cabinet | 30, 40, 45, 50, **60**, 80, 90, 100, 120 × 35 | 70 | 145 |
| Tall cabinet | 30, 40, 45, **60** × 60 | 215 | 0 |
| Cooker | 50, **60**, 90 × 60 | 90 | 0 |
| Extractor hood | **60**, 90, 120 × 50 | 60 | 155 |
| Dishwasher | 45, **60** × 60 | 85 | 0 |
| Fridge | 55, **60**, 70, 90 × 65 | 185 | 0 |
| Kitchen island | 120, 150, **180**, 200, 240 × 90 | 90 | 0 |
| Washing machine | **60** × 60 | 85 | 0 |

**Living room**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Sofa | 140, 160, 180, **200**, 220, 240 × 90 | 85 | 0 |
| Armchair | 70, **80**, 90, 100 × 85 | 85 | 0 |
| Coffee table | 60 × 60, 90 × 50, **110 × 60**, 120 × 70 | 40 | 0 |
| TV unit | 120, 140, **160**, 180, 200 × 40 | 50 | 0 |
| Bookcase | 40, 60, **80**, 100, 120 × 30 | 200 | 0 |
| Sideboard | 120, **160**, 180, 200 × 45 | 80 | 0 |

**Dining room**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Table | 80 × 80, 120 × 80, 140 × 90, **160 × 90**, 180 × 90, 200 × 100, 240 × 100 | 75 | 0 |
| Chair | **45** × 50 | 90 | 0 |
| Bench | 100, **120**, 140, 160 × 35 | 45 | 0 |
| Sideboard | 120, **160**, 180, 200 × 45 | 80 | 0 |

**Bedroom**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Double bed | 140 × 190, 140 × 200, **160 × 200**, 180 × 200, 200 × 200 | 50 | 0 |
| Single bed | 80 × 200, 90 × 190, **90 × 200**, 120 × 200 | 50 | 0 |
| Cot | **60** × 120 | 90 | 0 |
| Bedside table | 40, **45**, 50, 60 × 40 | 50 | 0 |
| Wardrobe | 80, 100, 120, **150**, 200, 250 × 60 | 200 | 0 |
| Chest of drawers | 60, 80, **100**, 120, 160 × 50 | 90 | 0 |
| Desk | 100, 120, **140**, 160, 180 × 70 | 75 | 0 |

**Bathroom**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Washbasin | 40, 50, **60** × 50 | 85 | 0 |
| Vanity unit | 60, **80**, 100, 120, 140 × 50 | 85 | 0 |
| Mirror cabinet | 60, **80**, 100, 120 × 15 | 70 | 120 |
| Bath | 150 × 70, 160 × 70, 170 × 70, **170 × 75**, 180 × 80 | 60 | 0 |
| Shower | 80 × 80, **90 × 90**, 100 × 80, 120 × 80, 120 × 90, 140 × 90, 160 × 90 | 200 | 0 |
| Toilet | **40** × 70 | 80 | 0 |
| Bathroom tall cabinet | 30, **40** × 35 | 170 | 0 |
| Washing machine | **60** × 60 | 85 | 0 |
| Tumble dryer | **60** × 60 | 85 | 0 |

**Office**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Desk | 100, 120, **140**, 160, 180 × 70 | 75 | 0 |
| Office chair | **60** × 60 | 100 | 0 |
| Bookcase | 40, 60, **80**, 100, 120 × 30 | 200 | 0 |
| Filing cabinet | **40** × 60 | 70 | 0 |

**Entrance and laundry**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Shoe cabinet | 60, **80**, 100 × 30 | 100 | 0 |
| Bench | 100, **120**, 140, 160 × 35 | 45 | 0 |
| Wardrobe | 80, 100, 120, **150**, 200, 250 × 60 | 200 | 0 |
| Washing machine | **60** × 60 | 85 | 0 |
| Tumble dryer | **60** × 60 | 85 | 0 |

**Other**

| Piece | Usual sizes | Height | Height above the floor |
| --- | --- | --- | --- |
| Other | **100** × 50 | 90 | 0 |

### Key Entities

- **Piece**: an item of furniture or equipment. It has a kind, a place, an angle, a width, a depth, a height and a height above
  the floor, and may have a name. It belongs to the plan, not to a wall or a room. The room it is in follows from its place.
- **Kind of piece**: what it is, such as Sofa or Fridge, with the types of room it is listed in, its sign on the plan
  and its usual sizes. The list comes with Archi.
- **Opening**: as in the openings feature. Its sizes don't change, but its heights now decide whether a piece
  covers it.

### Effects on the Rest of Archi

- **2D view**: delivered by this feature.
- **3D view**: not delivered yet. The heights and angles recorded here are what it will need for pieces. Walls still have no
  height, so Archi can't check that a piece or an opening fits under the ceiling.
- **Saved projects**: the format changes and gets a new version. As the constitution requires before Archi 1.0, there is no
  migration, so projects saved before this feature can't be opened.
- **MCP tools**: assistants can place, move, change, copy and delete pieces, and read them. The existing tools for openings and walls
  can now also warn that a piece covers an opening, move a piece aside, or refuse a change when a piece has no space left, and their descriptions and answers say so.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Someone new to Archi furnishes a bedroom with a bed, two bedside tables and a wardrobe, all against walls, in
  under 2 minutes and without help.
- **SC-002**: Placing a piece takes at most two clicks once the list of its room is open, whichever usual size is
  wanted.
- **SC-003**: At least 4 out of 5 people who put a 90 cm piece under a window at 70 cm notice the marks, can say what is wrong, and
  can make them disappear, without help.
- **SC-004**: In 100% of tested combinations of piece and opening heights, including equal ones, Archi marks exactly the pieces and
  openings that FR-010 describes, whether the piece or the opening is edited, and from the screen or an assistant.
- **SC-005**: No gesture on a piece, or on a wall with pieces beside it, opens a dialog, and one undo always restores the exact plan from before
  it.
- **SC-006**: After 10,000 random edits that mix walls, openings and pieces, every piece still follows FR-008 and FR-009, the
  marks are those of FR-010, no piece has disappeared unless it or its plan was removed, the number of locks that the user didn't ask for is 0, and no error has occurred.
- **SC-007**: With a plan of 50 walls, 30 openings and 60 pieces, the plan visibly keeps up with the pointer: each movement is
  shown within 50 milliseconds.
- **SC-008**: 100% of saved projects reopen with the same pieces, with the internet disconnected.
- **SC-009**: Asked to furnish a bedroom with a low window, an assistant places a bed, a wardrobe and a chest of drawers
  without covering the window or the door in at least 9 out of 10 tries, without help.
- **SC-010**: Someone new to Archi lines up a kitchen of a sink unit, a cooker, a dishwasher, a fridge and three base cabinets of
  given widths along one wall, without gaps, in under 3 minutes and without help.
- **SC-011**: The project owner, comparing the result side by side with the updated mockup, confirms that the gestures feel the
  same, and that dragging walls in an empty plan feels as it did before this feature.

## Assumptions

- The assumptions of the first feature about the user, the screen, the language and the units still apply.
- The warning also covers doors and plain openings, although the request only mentions windows. They start at the floor, so any
  piece that stands on the floor against them is marked.
- 10 cm is a starting value: more than the usual gap behind a piece, and less than a passage.
- For Archi, a piece is a box: its height is the same over its whole width and depth. A desk therefore counts as 75 cm high
  everywhere.
- Pieces may overlap one another because chairs go under tables and wall cabinets over base cabinets. Warning about pieces in the way
  of each other can come later.
- The list, its types of room and its usual sizes come with Archi and can't be configured yet.
- The sizes follow what is commonly sold in Europe, as general knowledge and without checking a catalogue. They are starting
  values, and any other size can be typed.
- Kitchen heights include the worktop: 90 cm for base cabinets. Wall and tall cabinets end at the same height, 215 cm.
- One tool places one piece, as for openings. Copy is there for several of the same.
- This feature is built after the chat, which changes some of the same parts of Archi. It doesn't need the chat.
- Out of scope: 3D, height of walls and ceilings, sloping ceilings, rugs, lamps, plants and other decoration, materials and
  colours, round or L-shaped pieces, products of real brands, importing models, custom lists, selecting or grouping several pieces, locking a piece,
  checking door swings, passages or building rules, water and electricity connections, shopping lists, several levels, printing and export.
- Constitution: IX needs the approved mockup of FR-034 before building. Principles that don't apply yet: the 3D parts of I and II,
  and the export part of VI.
