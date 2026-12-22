# Feature Specification: Edit an Existing Floor Plan

**Feature Branch**: `main` (current branch)

**Created**: 2026-12-11

**Status**: Draft

**Input**: Let users delete walls and doors at any stage of editing, add walls after the
initial room is drawn and split existing walls at new joins, and drag wall ends with
optional snapping and visible hover feedback.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Delete a wall or door (Priority: P1)

As someone revising a floor plan, I want to remove a wall or door as soon as I realize I
do not need it, so I can keep editing the same plan.

**Why this priority**: Removing an unwanted element is a basic correction at every stage
of drawing.

**Independent Test**: Delete a door from a wall, then delete a perimeter wall from the
same room. Check that the wall stays intact after door deletion and that the remaining
walls can still be edited after the perimeter opens.

**Acceptance Scenarios**

1. **Given** a door in a wall, **when** I select and delete the door, **then** the door and
   its opening disappear and the host wall becomes continuous at that location.
2. **Given** an existing wall with no hosted openings, **when** I delete it while the
   initial outline is open or after a room has been closed, **then** that wall disappears
   and I can continue editing the remaining walls, even if the room boundary is now open.
3. **Given** a wall that hosts openings or supports another wall, **when** I request
   deletion, **then** I see which openings will be removed and which walls will be
   detached. Confirming removes the wall and its hosted openings together and leaves
   the attached walls standing at their current positions. Cancelling leaves the plan intact.
4. **Given** an in-progress drawing or dragging gesture, **when** I cancel the gesture,
   **then** I can select and delete an existing wall or door without completing the gesture.
5. **Given** an accepted wall or door deletion, **when** I undo once, **then** the
   deleted elements and their prior connections are restored.

### User Story 2 - Add a wall and split an existing wall (Priority: P1)

As someone who has drawn an initial room, I want to add an interior wall and join it to
an existing wall between its ends, so I can subdivide the space and edit either side
of that junction.

**Why this priority**: Room layouts often change after the perimeter is drawn.

**Independent Test**: Reopen a saved room, draw a wall from the middle of one perimeter
wall to the middle of another, and select each of the resulting perimeter segments
individually.

**Acceptance Scenarios**

1. **Given** a completed room, including a reopened room, **when** I finish drawing a
   wall with one end on the interior of an existing wall segment and the other at a
   valid free location or existing junction, **then** the existing wall becomes two
   independently selectable segments meeting the new wall at a shared junction.
2. **Given** a new partition joining the interior of a different existing wall at each
   end, **when** I commit it, **then** both hosts split at their respective joins in the
   same edit. Each pair of segments covers the original host's span and retains its
   thickness and height.
3. **Given** a hosted opening or another wall connection away from the split point,
   **when** the host splits, **then** the opening or connection stays in the same
   place and is associated with the segment that contains it.
4. **Given** a join at an existing endpoint, **when** I commit the new wall, **then**
   the editor uses that endpoint. If a proposed join would cut through an opening or
   place the partition across an opening, the editor explains the conflict before
   applying any part of the edit, and I can choose a different location.
5. **Given** an accepted wall addition that split one or both hosts, **when** I undo
   once, **then** the new wall disappears and the original hosts, openings, and
   connections return to their prior state.

### User Story 3 - Drag a wall end with or without snapping (Priority: P1)

As someone adjusting a layout, I want to see which wall end I can grab and choose between
snapping to a nearby wall and placing the end freely, so I can make connected and
independent placements with the same direct interaction.

**Why this priority**: Users need to see what they are grabbing and where it will land
before they commit a geometry change.

**Independent Test**: Hover over a wall end, drag it near another wall and release with
snapping enabled, undo, then repeat with snapping disabled and release nearby.

**Acceptance Scenarios**

1. **Given** an editable endpoint in the 2D plan, **when** I hover over it, **then**
   a visible indicator identifies the endpoint before I click. When I move away
   without starting a drag, the hover indicator clears.
2. **Given** snapping is enabled, **when** I drag a wall end near an eligible wall end
   or a point along another wall, **then** I see the proposed join and resulting wall
   position during the drag. Releasing at that preview joins the walls. Joining
   between the target wall's endpoints follows the same split rules as adding a wall.
3. **Given** a drag near an eligible snap target, **when** I turn snapping off before
   release, **then** the snap indicator clears and the preview follows the pointer.
   Releasing at a valid free point places the end there without creating a join to the
   nearby wall. I can turn snapping back on during a drag.
4. **Given** a corner already shared by walls, **when** I drag it to a valid position,
   **then** its connected walls stay joined at the moved corner and the preview shows
   the affected walls. I can undo the committed move in one step.
5. **Given** a drag preview, **when** I cancel it, **then** the plan returns to its
   pre-drag appearance with no edit to undo. If I release at an invalid position, the
   editor explains the conflict and preserves the prior plan.

### Edge Cases

- Deleting the last wall leaves an editable empty plan. Deleting a wall from a closed
  room removes measurements that depend on the missing boundary. Remaining walls can
  be edited and reconnected.
- A junction at an existing endpoint creates no extra wall segment. A join that would
  produce a zero-length segment or invalid overlap is rejected as one edit.
- Multiple nearby snap targets resolve to one highlighted target. Releasing commits
  the highlighted join if it is valid.
- A move that would leave an opening outside its host or violate an existing geometry
  lock follows the existing constraint rules. A split that would invalidate a lock
  requires the user to unlock the affected value first.
- With connectivity disabled, each accepted edit can be inspected in 3D, exported,
  and saved and reopened. An authorized local MCP plan read shows the same accepted
  wall geometry and opening references. An existing MCP door move can use a surviving
  door's new host after a split and rejects a request to move a deleted door.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** Users MUST be able to select and delete an existing wall or door in the 2D
  editor during initial layout and later editing, including in reopened plans. An
  in-progress draw or drag MUST be cancellable so the user can delete an existing
  element immediately afterward.
- **FR-002** Deleting a door MUST close its opening. Wall deletion MUST remove any
  hosted openings and detach surviving connected walls at their current positions.
  The editor MUST identify these effects before committing when other elements are
  affected and allow the user to confirm or cancel.
- **FR-003** Wall deletion MUST support open boundaries and empty plans. Any displayed
  measurement that depends on a closed boundary MUST be removed when that boundary
  opens. The remaining walls MUST stay editable.
- **FR-004** Users MUST be able to draw additional walls after completing the initial
  room. A new wall end joined to a point between the endpoints of an existing wall
  MUST split that wall into two independently selectable segments meeting at the join.
  A join at an existing endpoint MUST reuse that junction.
- **FR-005** A split MUST preserve the host's span, thickness, and height, and keep each
  opening and connection at its previous position on the appropriate segment. If a
  join coincides with another wall connection at the split point, that connection
  MUST meet the shared junction. A split that would cut or obstruct an opening MUST
  be rejected with a reason.
- **FR-006** The editor MUST visually identify the endpoint under the pointer before a
  drag and clear that hover indicator when the pointer leaves it. While dragging,
  the editor MUST preview the proposed endpoint and affected walls before release.
- **FR-007** Users MUST be able to switch snapping on and off during a wall-end drag.
  With snapping on, the preview MUST identify one eligible target when within snap
  range, and a valid release MUST join the wall to that target. Snapping to the interior
  of another wall MUST follow FR-004 and FR-005. With snapping off, the end MUST follow
  the pointer and accept valid free positions without a proximity-based join. Walls
  that already share the dragged endpoint MUST stay connected in either mode.
- **FR-008** Each accepted deletion, wall addition with its splits, or wall-end move
  MUST be undoable as one edit. Cancelled or rejected edits MUST preserve the prior
  plan and undo history. Rejections MUST identify the conflict and accepted geometry
  MUST follow the existing opening, attachment, and geometry lock rules.
- **FR-009** The workflow MUST work offline. The 2D editor and 3D preview MUST show the
  same accepted geometry and openings. Saving and reopening MUST restore the accepted
  geometry, wall connections, and opening hosts, and exports MUST reflect them.
  Authorized MCP plan reads MUST report the same accepted state. The existing MCP
  door move MUST validate against the door's current host and reject moves targeting
  a deleted door.

### Key Entities *(include if feature involves data)*

- **Wall segment** — A straight wall between two endpoints with a thickness and height.
- **Wall junction** — An endpoint shared by connected walls. A wall split creates a
  junction between the two resulting segments and the wall joined to them.
- **Wall-hosted opening** — A door or window located within its host wall segment.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** In a usability check with at least five first-time users, at least 80%
  delete a door and a wall from a prepared plan without assistance within 30 seconds.
- **SC-002** In a prepared room with one door clear of the join locations, adding one
  partition between the interiors of two existing walls produces exactly four
  perimeter segments from those two walls and one new partition. The door retains
  its position and one undo restores the original room.
- **SC-003** In the same usability check, at least 80% of users can identify the
  draggable endpoint and complete both a snapped move and a free move without
  assistance within 60 seconds. In both cases the committed endpoint matches the
  final valid preview.
- **SC-004** For all three reference edits (deletion, split, and endpoint move), the 2D
  and 3D views, reopened project, structured export, and authorized MCP plan read
  agree on the accepted geometry, opening positions, and host relationships to the
  plan's displayed precision.

## Assumptions

- The editing surface is the existing 2D floor-plan editor. Deletion covers walls
  and doors, with hosted windows included when their wall is deleted.
- A wall deletion can intentionally open a room boundary. Room-only measurements
  require a closed boundary.
- A snapped placement creates a wall connection. Existing shared endpoints move as a
  corner, and disabling snapping controls new joins during that drag.
- This workflow uses the existing local save, export, undo, and authorized MCP
  operations. Wall deletion, addition, and dragging are editor interactions.
