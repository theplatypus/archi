# Feature Specification: Rooms and Partitions

**Feature Branch**: `009-rooms-and-partitions`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `walls-and-rooms` capability of OpenSpec change
`mcp-first-plan-editor`: draw walls, partitions, and invisible separations with a chosen
alignment, and detect named rooms with floor areas that keep their identity across edits.
Extends the walls, partitions, attachments, and splits of features 001 to 003 and uses the
command layer of feature 007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See rooms and their areas appear automatically (Priority: P1)

As someone laying out a home, I want every enclosed space to become a room that shows its
floor area, and I want to name each room, so I can check the size of the bedroom or the
living room while I draw.

**Why this priority**: Room names and areas are the first figures people compare when they
plan a home, and they replace manual area calculations.

**Independent Test**: With networking disabled, draw a closed rectangle of 400 × 500 cm
inside the walls, rename the room, move its label, then save, close, and reopen the project.

**Acceptance Scenarios**:

1. **Given** walls that form a 400 × 500 cm inside rectangle, **When** the last wall closes
   the outline, **Then** a room appears with its floor area of 20.00 m² at its centre, and
   the level total shows 20.00 m².
2. **Given** a new room, **When** I look at its label, **Then** it shows that the room has
   no name yet together with its area. **When** I rename it "Bedroom", **Then** the label
   shows "Bedroom" and 20.00 m².
3. **Given** a room label, **When** I drag it to another point inside the room, **Then** the
   label stays there after later edits that keep that point inside the room.
4. **Given** an L-shaped room, **When** its label is at the default position, **Then** the
   label lies inside the room, never in the notch outside it.
5. **Given** an outline that is not closed, **When** I look at the plan, **Then** no room
   or area is shown for it and the level total excludes it.
6. **Given** named rooms with moved labels, **When** I save, close, and reopen the project
   offline, **Then** the rooms, names, label positions, and areas are restored.

---

### User Story 2 - Divide space with partitions and keep room names (Priority: P1)

As someone refining a layout, I want to draw a thin partition across a room and get two
rooms, with the existing name staying on the larger part, so my earlier work is not lost.

**Why this priority**: Splitting and merging rooms is the most frequent layout change, and
losing names on every edit would make rooms unusable.

**Independent Test**: In a 400 × 500 cm room named "Living", draw a 7 cm partition between
the two long walls with its centreline 200 cm from one short inside face. Check the names
and areas, delete the partition, and undo the deletion.

**Acceptance Scenarios**:

1. **Given** the partition tool, **When** I draw between two walls, **Then** a 7 cm
   partition is created and joined to both walls, which split according to feature 003.
2. **Given** a room named "Living" divided by the partition above, **When** detection runs,
   **Then** the 11.86 m² region keeps the name "Living" and the 7.86 m² region becomes a
   new unnamed room. The level total shows 19.72 m².
3. **Given** the two rooms, **When** I delete the partition, **Then** one room of 20.00 m²
   remains with the name "Living", and the other room is reported as removed.
4. **Given** the deletion, **When** I undo once, **Then** both rooms return with their
   previous names, identities, and areas.
5. **Given** a partition that only touches a wall without being joined to it, **When**
   detection runs, **Then** it does not close a room. Joining its end to the wall closes
   the room.

---

### User Story 3 - Separate open-plan zones without building walls (Priority: P2)

As someone planning an open kitchen and living area, I want to draw an invisible separation
to get two named rooms with their own areas, without adding a wall to the 3D view.

**Why this priority**: Open-plan homes still need named zones and areas, but a physical
partition would misrepresent the space.

**Independent Test**: In a 400 × 500 cm room, draw an invisible separation between the two
long walls 200 cm from one short inside face, name both rooms, and inspect the 3D view.

**Acceptance Scenarios**:

1. **Given** an open-plan room, **When** I draw an invisible separation across it, **Then**
   the space is divided into two rooms in 2D, and no wall appears in the 3D view.
2. **Given** the separation 200 cm from one short inside face of a 400 × 500 cm room,
   **When** the areas are computed, **Then** the rooms show 8.00 m² and 12.00 m² and the
   level total stays at 20.00 m².
3. **Given** an invisible separation, **When** I try to place a door or window in it,
   **Then** the editor explains that a separation cannot host an opening and keeps the plan.
4. **Given** an invisible separation, **When** I look at the 2D plan, **Then** it is drawn
   as a line that is clearly distinct from walls and partitions.

---

### User Story 4 - Choose wall kind, thickness, and alignment (Priority: P2)

As someone drawing along a real wall face, I want to choose whether the line I draw is the
centreline or one of the faces, and to set the default thickness of walls and partitions
before drawing, so the plan matches the faces I measured.

**Why this priority**: Measurements are taken on wall faces. Drawing on the wrong reference
shifts every dimension by half a thickness.

**Independent Test**: Set the partition default to 10 cm, draw a partition on its left
face, change its thickness, and switch a second partition to centreline alignment.

**Acceptance Scenarios**:

1. **Given** default thicknesses of 30 cm for walls and 7 cm for partitions, **When** I
   change the partition default to 10 cm before drawing, **Then** the next partition is
   10 cm thick and existing elements keep their thickness.
2. **Given** a partition drawn on its left face, **When** its thickness changes from 7 cm
   to 10 cm, **Then** its left face stays in place and its right face moves by 3 cm.
3. **Given** a partition with centreline alignment, **When** its thickness changes from
   7 cm to 10 cm, **Then** each face moves by 1.5 cm away from the centreline.
4. **Given** a room boundary wall, **When** I change its thickness without changing its
   alignment, **Then** its room-side face and the inside dimensions stay in place, as in
   feature 001.
5. **Given** an alignment or thickness change that would move a face carrying a recorded
   or locked inside dimension, **When** I apply it, **Then** the confirmation, lock, and
   compensation rules of features 001 and 002 apply before anything changes.
6. **Given** a selected partition, **When** I change its kind to wall or to invisible
   separation, **Then** its reference line stays in place and it takes the thickness of the
   new kind. A change to invisible separation is rejected if the element hosts openings.

---

### User Story 5 - Work with whole rooms (Priority: P2)

As someone adjusting a room, I want to select it as a whole and change its height and name
in one action, so I do not have to edit each bounding wall separately.

**Why this priority**: People think in rooms. Room-level actions save repetitive edits and
are the target for floor, ceiling, and wall finishes later.

**Independent Test**: Click inside a room away from its walls, set its height to 270 cm,
review the listed walls, confirm, and undo.

**Acceptance Scenarios**:

1. **Given** a plan with several rooms, **When** I click inside a room away from any
   element, **Then** the room is selected and highlighted with its boundary, name, and area.
2. **Given** a selected room, **When** I set its height to 270 cm, **Then** the editor lists
   the bounding walls and partitions, including walls shared with neighbouring rooms, before
   applying. Confirming sets all of them to 270 cm as one undoable edit.
3. **Given** a selected room, **When** later features add floor, ceiling, and wall face
   materials, **Then** they apply to this room's faces only, as the room-level actions of
   feature 015 define.

---

### User Story 6 - Read and divide rooms through MCP (Priority: P2)

As someone using an assistant, I want it to read my rooms with their names and areas,
rename them, and split a room with a partition, with the same rules as the editor.

**Why this priority**: Rooms are the vocabulary people use with an assistant ("make the
bedroom bigger", "split the living room").

**Independent Test**: Read the rooms resource of a level with two rooms. Call the split
room intent tool on one room, rename the new room through `archi_apply`, and undo in the
editor.

**Acceptance Scenarios**:

1. **Given** a level with two closed rooms, **When** an agent reads the rooms resource,
   **Then** it receives both rooms with identifiers, names, boundary element identifiers,
   and floor areas in square metres, and the level total.
2. **Given** a room named "Living" and an edit grant, **When** the agent calls the split
   room intent tool with a partition position, **Then** one partition is added and joined
   to both opposite walls as one edit, and the result lists the partition, the split wall
   segments, and both room identifiers. "Living" stays on the larger room.
3. **Given** a split request whose partition would cross an opening, **When** the agent
   calls the tool, **Then** it is rejected with the reason from feature 003 and the plan is
   unchanged.
4. **Given** a subscribed agent, **When** I rename a room in the editor, **Then** the agent
   is notified that the rooms resource changed.

### Edge Cases

- A region enclosed by elements of any of the three kinds becomes a room. Mixed boundaries
  of walls, partitions, and separations are allowed.
- When an edit splits a room into parts of equal area, the part containing the room's
  label position keeps the identity. If neither contains it, the first part in plan order
  keeps it.
- When an edit merges rooms, the merged region keeps the identity and name of the previous
  room with the largest overlap. Ties go to the room created first. The edit result names
  every removed room so the user can rename the merged one.
- Names change only when the user or an agent renames a room. Detection never invents a
  name or moves a name to a room created by the edit.
- A room label whose position falls outside its room after an edit returns to the room's
  default label position.
- An invisible separation that coincides with a wall or partition, or a zero-length
  element, is rejected as an invalid overlap.
- While a non-physical draft is unresolved, rooms and areas reflect the last validated plan
  and are marked as such, following feature 002.
- Deleting every wall leaves no rooms and a level total of 0.00 m².
- With networking disabled, drawing, room detection, naming, areas, saving, reopening,
  exporting, and MCP room reads and edits all work.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support three linear element kinds: wall, with a default
  thickness of 30 cm; partition, with a default thickness of 7 cm; and invisible
  separation, with zero thickness, used only to bound rooms. Users MUST be able to change
  the wall and partition defaults before drawing.
- **FR-002**: Walls and partitions MUST have an editable thickness from 1 cm to 200 cm and
  an editable height from 60 cm to 600 cm, the bounds of feature 008. The drawing,
  splitting, endpoint, attachment, deletion, and lock behaviors of features 001 to 003 MUST
  apply to every kind.
- **FR-003**: Invisible separations MUST be drawn in 2D with a distinct line style, MUST
  NOT appear in 3D, and MUST NOT host openings. Users MUST be able to change an element's
  kind. A change to invisible separation MUST be rejected while the element hosts openings.
- **FR-004**: When drawing or editing a wall or partition, users MUST be able to choose
  whether its reference line is the centreline, the left face, or the right face, relative
  to its drawing direction. A thickness change MUST keep the reference line in place. A room
  boundary wall MUST use its room-side face as reference unless the user changes it.
- **FR-005**: An alignment, thickness, or kind change that would move a face carrying a
  recorded or locked inside dimension MUST follow the confirmation, lock, and compensation
  rules of features 001 and 002.
- **FR-006**: The system MUST detect every closed region bounded by joined walls,
  partitions, or invisible separations on a level and maintain it as a room. Detection MUST
  run as part of every accepted edit, undo, and redo, so the editor and MCP reads always
  agree. Elements that touch without a junction MUST NOT close a region.
- **FR-007**: When an edit splits or merges regions, the system MUST match each new region
  to the previous room with the largest overlap. The largest part keeps the identity and
  name, smaller parts become new unnamed rooms, and a merged region keeps the identity of
  its largest predecessor. The edge cases above settle ties.
- **FR-008**: Each room MUST show its name, or an indication that it has no name, and its
  floor area in square metres with two decimals at its label position in 2D. The floor area
  MUST be measured to inside faces, net of wall and partition footprints. The level MUST show
  its total floor area as the sum of its rooms.
- **FR-009**: Users MUST be able to rename a room and move its label inside the room. The
  default label position MUST lie inside the room.
- **FR-010**: Users MUST be able to select a room by clicking inside it away from other
  elements. Setting a room's height MUST set every bounding wall and partition to that
  height as one edit, after listing the affected elements, including those shared with
  other rooms. The room MUST be the selection target for the room-level material actions
  delivered by feature 015.
- **FR-011**: Element kind, thickness, alignment, and height changes, room renames, label
  moves, and room height changes MUST be commands in the catalog of feature 007, and each
  accepted one MUST be undoable as one edit. Undo MUST restore room identities and names.
- **FR-012**: The MCP server MUST expose a rooms resource and read tool per level with each
  room's identifier, name, boundary element identifiers, and floor area in square metres,
  and the level total. It MUST provide the split room intent tool, which adds one joined
  partition across a room as one atomic batch, supports dry run, and returns the partition,
  split segments, and room identifiers. Room-level actions MUST be available through
  `archi_apply`.
- **FR-013**: The 2D view MUST show element kinds, room labels, and the level total. The
  3D view MUST show walls and partitions at their thickness and height and omit invisible
  separations. Saving MUST record each element's kind and alignment and each room's name
  and label position, and reopening MUST derive room boundaries and areas from the
  geometry. Exports MUST include element kinds, thicknesses, alignments, and rooms with
  names, boundary element identifiers, and areas.
- **FR-014**: Projects saved before this feature MUST reopen. Existing walls MUST become
  walls and existing partitions MUST become partitions, keeping their thickness, with
  room-side face alignment for room boundary walls and centreline alignment for
  partitions. Closed outlines MUST appear as unnamed rooms. The format change MUST follow
  the constitution's migration rule.

### Key Entities *(include if feature involves data)*

- **Linear element**: A wall, partition, or invisible separation with endpoints, kind,
  thickness, height, and alignment.
- **Alignment**: Which line of a linear element is its reference: centreline, left face,
  or right face.
- **Room**: A closed region of a level with a stable identity, optional name, label
  position, boundary elements, and derived floor area.
- **Level total**: The sum of the floor areas of the rooms of a level.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A 400 × 500 cm inside rectangle reports 20.00 m². Split by a 7 cm partition
  200 cm from one short inside face, it reports 11.86 m² and 7.86 m² with a 19.72 m² total.
  Split by an invisible separation instead, it reports 12.00 m² and 8.00 m² with a
  20.00 m² total.
- **SC-002**: Across a test corpus of at least 20 split, merge, and move edits, 100% of
  room names land on the room predicted by the largest-overlap rule, and one undo restores
  every name and identity.
- **SC-003**: A left-face partition changed from 7 cm to 10 cm keeps its left face within
  1 mm and moves its right face by 30 mm.
- **SC-004**: For the reference plans, the 2D labels, the rooms resource, the reopened
  project, and the export agree on every room's name and area to 0.01 m².
- **SC-005**: In a usability check with five first-time users, at least four divide a
  prepared room with a partition and name both rooms within two minutes without assistance.
- **SC-006**: In the 3D view of the invisible separation fixture, zero walls are added by
  the separation, and both rooms are listed through MCP.

## Assumptions

- Room areas are floor areas at floor level, measured to the inside faces of bounding
  elements. Column, stair, and floor opening deductions arrive with feature 016.
- Persistent per-user defaults for thickness and height are delivered by the preferences
  of feature 020. This feature lets the user change the defaults for the current session.
- Room-level floor, ceiling, and wall face materials are delivered by feature 015. This
  feature provides room selection and room height.
- Until multiple levels exist (feature 013), each project has one level and one level total.
- An unnamed room shows a neutral placeholder such as "Room" in its label. The placeholder
  is never stored as the room's name.
