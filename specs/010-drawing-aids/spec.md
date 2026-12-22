# Feature Specification: Drawing Aids

**Feature Branch**: `010-drawing-aids`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `plan-2d-editing` capability and the display units of the
`preferences` capability of OpenSpec change `mcp-first-plan-editor`: dimension chains with
typed editing, snapping and typed drawing, the element toolbar, selection and locks,
measuring, annotations, navigation, and display units. Extends the inside dimensions, locks,
and snapping of features 001 to 003 and uses the command layer of feature 007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read and type every dimension on the plan (Priority: P1)

As someone checking a plan against the real house, I want to see inside and outside wall
dimensions and the position of every door and window from the wall ends, and to correct
any of them by typing a value, so the plan matches my tape measure.

**Why this priority**: Opening positions and outside lengths are the measurements people
check most often after inside lengths, and typing is faster and more precise than dragging.

**Independent Test**: Place a 90 cm window on a 1000 cm inside wall face. Read the four
offsets, type 150 cm into the left inside offset, change an outside dimension, and undo.

**Acceptance Scenarios**:

1. **Given** a closed outline, **When** I view the 2D plan, **Then** every wall side shows
   its inside and outside dimension.
2. **Given** a 90 cm window on a 1000 cm inside wall face, **When** I view its dimensions,
   **Then** both inside offsets and both outside offsets appear, and the inside offsets plus
   the window width equal the inside wall length.
3. **Given** that window, **When** I type 150 cm into the left inside offset, **Then** the
   window moves so that its left edge is 150 cm from the left inside wall end, and the right
   inside offset becomes 760 cm.
4. **Given** an outside dimension, **When** I type a new value and choose which end stays
   fixed, **Then** the wall changes under the fixed-end, measurement, lock, and compensation
   rules of features 001 and 002, and the inside dimensions update.
5. **Given** a typed offset that would push the opening past a wall end or into another
   opening, **When** I confirm it, **Then** the editor explains the conflict and keeps the
   plan.
6. **Given** the view controls, **When** I hide the outside dimension family, **Then** only
   outside dimensions disappear, and the project revision is unchanged.

---

### User Story 2 - Draw precisely with snapping and typed lengths (Priority: P1)

As someone drawing a plan, I want points to snap to walls, alignments, angles, and the grid,
to see the target before I release, to switch snapping off for one gesture, and to type the
length of the segment I am drawing.

**Why this priority**: Precise and fast drawing is the core of a planner. It builds on the
snapping of feature 003 and extends it to every drawing gesture.

**Independent Test**: With snapping on, start a wall, type 420 and press Enter, continue at
a right angle, then drag a corner onto the horizontal line of another corner. Repeat one
drag while holding the inversion modifier.

**Acceptance Scenarios**:

1. **Given** the drawing tool, **When** I start a wall, type 420, and press Enter, **Then**
   the segment is committed with a 420 cm length in the current drawing direction, and the
   next segment starts at its end.
2. **Given** a segment in progress, **When** I look at it, **Then** its current length and
   angle are displayed. **When** I type an angle, **Then** the segment takes that angle.
3. **Given** snapping is on, **When** I drag a corner near the horizontal line of another
   corner, **Then** an alignment guide appears, and releasing places the corner on that line.
4. **Given** snapping is on, **When** I draw near a wall end, wall face, wall midpoint, a
   right or 45 degree angle, or a grid point, **Then** the single active snap target is
   highlighted before release, and the committed point matches it.
5. **Given** the magnet toggle, **When** I turn it off, **Then** no gesture snaps. **When**
   I hold the inversion modifier during a gesture, **Then** snapping is inverted for that
   gesture only, and the toggle keeps its state.
6. **Given** a typed length while snapping is on, **When** I press Enter, **Then** the typed
   length wins over any snap target along the segment direction.

---

### User Story 3 - Act on a selection with the element toolbar (Priority: P2)

As someone editing elements, I want a toolbar next to the selection with properties,
duplicate, mirror, lock, and delete, and I want to select several elements and act on them
at once.

**Why this priority**: Contextual actions cut the number of steps for frequent edits and
make each element's parameters discoverable.

**Independent Test**: Select a window and duplicate it. Open a wall's properties, change a
value, and reset it. Lock a furniture item and try to drag it. Rectangle-select three items
and delete them, then undo.

**Acceptance Scenarios**:

1. **Given** a selected element, **When** the toolbar appears, **Then** it offers
   properties, duplicate, mirror, lock, and delete. An action that does not apply to the
   element is shown as unavailable with the reason.
2. **Given** a selected element, **When** I choose properties, **Then** a panel lists its
   editable parameters with units and valid ranges. **When** I reset to defaults, **Then**
   each parameter returns to its default value as one edit.
3. **Given** a selected window, **When** I choose duplicate, **Then** an identical window
   is placed on the same wall at the nearest free valid position, or the editor reports that
   no position fits.
4. **Given** a selected door or furniture item, **When** I choose mirror, **Then** the door
   swaps its hinge side or the item is mirrored about its own axis, in place.
5. **Given** a furniture item that I locked, **When** I try to drag it, **Then** it does
   not move and the editor indicates that it is locked. Its properties and delete action
   are unavailable until I unlock it.
6. **Given** several elements selected by modifier click or by a selection rectangle,
   **When** I move, duplicate, lock, or delete them, **Then** the action applies to all of
   them as one edit, and one undo reverts it.

---

### User Story 4 - Furnish without disturbing the structure (Priority: P2)

As someone placing furniture in a finished layout, I want to lock all walls, openings, and
other structure of the level at once, so I cannot move a wall by accident.

**Why this priority**: Accidental wall moves while furnishing silently break measured
layouts.

**Independent Test**: Turn structure lock on, drag a sofa across a wall, then try to drag a
wall end. Turn it off and drag the wall end again.

**Acceptance Scenarios**:

1. **Given** structure lock is on, **When** I drag across a wall to place a sofa, **Then**
   the sofa moves and the wall is not selected or moved.
2. **Given** structure lock is on, **When** I click a wall or window, **Then** it is not
   selected for editing, and the editor indicates that the structure is locked.
3. **Given** structure lock is on, **When** an MCP client submits a command that changes a
   wall, **Then** it is rejected with a reason naming the structure lock and the plan is
   unchanged.

---

### User Story 5 - Work in my preferred units (Priority: P2)

As someone who measures in metres or in feet and inches, I want every length and area shown
in my unit and to type values with or without a unit suffix.

**Why this priority**: Users read and type dozens of values per session. Converting by hand
causes errors.

**Independent Test**: Switch the display unit through millimetres, centimetres, metres,
and feet and inches, and type values with and without suffixes into a wall length.

**Acceptance Scenarios**:

1. **Given** the display unit is centimetres, **When** I type "3.2m" into a wall length,
   **Then** the wall length becomes 320 cm, and the stored value is 3200 mm.
2. **Given** the display unit is metres, **When** I type 4.2 without a suffix, **Then** the
   value is read as 4.2 m.
3. **Given** a plan, **When** I switch the display unit to feet and inches and the area unit
   to square feet, **Then** every dimension, offset, property, and room area updates, and
   the project revision, undo history, and stored values are unchanged.
4. **Given** an unparseable value or an unknown suffix, **When** I confirm it, **Then** the
   field explains the accepted forms and keeps its previous value.
5. **Given** the display unit is feet and inches, **When** I type 10.5 without a suffix,
   **Then** it is read as 10.5 inches and stored as 267 mm. Typing 10' or 10'6" is read
   as 10 feet or 10 feet 6 inches.

---

### User Story 6 - Measure and annotate (Priority: P3)

As someone discussing a plan, I want to measure any distance without changing the plan and
to add text labels, free dimension lines, and arrows that stay with the level.

**Why this priority**: Measuring answers frequent "will it fit" questions, and annotations
carry notes for builders and family members.

**Independent Test**: Measure the diagonal of a 400 × 300 cm room, add a text label and an
arrow, save, reopen, and read the annotations through MCP.

**Acceptance Scenarios**:

1. **Given** a 400 × 300 cm room, **When** I measure from one inside corner to the opposite
   inside corner, **Then** the tool shows 500 cm, and the project revision is unchanged.
2. **Given** the annotation tools, **When** I add a text label, a free dimension line, and
   an arrow, **Then** each is saved with the level, shown in 2D, and undoable as one edit.
3. **Given** a free dimension line, **When** I look at it, **Then** it shows the distance
   between its own two points and does not drive any geometry.

---

### User Story 7 - Navigate the plan and undo quickly (Priority: P3)

As someone working on a large plan, I want to pan, zoom, fit the plan on screen, undo and
redo from the keyboard, and see which way is north.

**Why this priority**: Navigation and undo are used constantly, and orientation matters for
light and site discussions.

**Independent Test**: Zoom with the wheel, a pinch, and the slider, fit to screen, delete a
wall and undo it with the shortcut, and rotate the north indicator.

**Acceptance Scenarios**:

1. **Given** the 2D view, **When** I pan, zoom with the wheel, a pinch, or the slider, or
   zoom to fit, **Then** the view changes and the project revision is unchanged.
2. **Given** a deleted wall, **When** I press the undo shortcut, **Then** the wall is
   restored. The redo shortcut and the top bar buttons do the same as their actions.
3. **Given** the north indicator, **When** I rotate it to 30 degrees, **Then** the project
   orientation is recorded as one undoable edit and the plan geometry does not move.

---

### User Story 8 - Use the same drawing aids through MCP (Priority: P2)

As someone using an assistant, I want it to set opening offsets, lock elements, add
annotations, and check the dimensions in a snapshot, with the same rules as the editor.

**Why this priority**: Every editing capability must be reachable through MCP, and agents
need dimensions in their snapshots to check their work.

**Independent Test**: Through `archi_apply`, move a window by its left inside offset, lock
an item, add a text label, and try to move the locked item. Take a 2D snapshot with
dimensions shown.

**Acceptance Scenarios**:

1. **Given** a 90 cm window on a 1000 cm inside wall face, **When** an agent sets its left
   inside offset to 1500 mm, **Then** the result matches the same typed edit in the editor.
2. **Given** an element locked by the user, **When** an agent submits a command that moves
   it, **Then** the call is rejected with a reason naming the locked element and the plan
   is unchanged.
3. **Given** annotations on a level, **When** an agent reads the level, **Then** it receives
   each annotation with its kind, position, and text in millimetres.
4. **Given** a 2D snapshot request with dimension layers visible, **When** it is returned,
   **Then** the image shows the inside, outside, and opening dimensions in the display unit
   it states. Element data returned to agents is always in millimetres.

### Edge Cases

- Several snap targets within range resolve to one highlighted target by priority: points
  (wall ends, midpoints) before lines (faces, alignment guides), then angles, then the grid,
  the nearest first within each class.
- Snap range is a fixed on-screen distance, so it does not change with zoom.
- Turning the magnet toggle on or off during a drag follows feature 003. The inversion
  modifier only affects the gesture in progress.
- An opening offset is measured to the ends of its host segment on that face. After a split
  from feature 003, offsets refer to the segment that hosts the opening.
- Outside dimensions are shown only for sides of a closed outline. Open walls show their
  own length.
- An edit that would move a locked element, including through a shared corner or a room
  height change, is rejected with a reason naming the locked element. Element locks are
  distinct from the measurement and angle padlocks of feature 002 and use their own
  indicator.
- A selection rectangle selects elements that lie entirely inside it. With structure lock
  on, it never selects structural elements.
- Undo and redo shortcuts act on the text inside a field while a text field has focus, and
  on the plan otherwise.
- A comma or a point is accepted as the decimal separator. Typed values are stored to the
  nearest millimetre, so typing 1 in stores 25 mm and displays as the nearest representable
  value.
- With networking disabled, every drawing aid, the units, saving, reopening, exporting, and
  the MCP commands and snapshots work.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The 2D plan MUST automatically display inside and outside dimensions for
  every wall side of a closed outline, and, for each opening, the distances from both edges
  to the ends of its host segment on both faces of the wall. The inside offsets plus the
  opening width MUST equal the inside segment length to the displayed precision.
- **FR-002**: Users MUST be able to edit an inside, outside, or opening dimension by typing
  a value. Wall dimension edits MUST follow the fixed-end, measurement, lock, compensation,
  and draft rules of features 001 and 002. Opening offset edits MUST move the opening along
  its host and follow the opening rules of features 001 and 003.
- **FR-003**: Users MUST be able to hide and show each dimension family (inside, outside,
  opening offsets) from the view controls. Hiding a family MUST NOT change the project
  revision or undo history.
- **FR-004**: A magnet toggle MUST turn snapping on and off for every drawing and dragging
  gesture, and a modifier key MUST invert snapping for the gesture in progress. While
  snapping is on, gestures MUST snap to wall ends, wall faces, wall midpoints, horizontal
  and vertical alignment with existing points, right and 45 degree angles, and the grid.
  The active target MUST be identified before release, and the committed point MUST match
  it.
- **FR-005**: While drawing, the current segment length and angle MUST be displayed and
  editable by typing. A typed value MUST be committed with Enter and discarded with Escape.
- **FR-006**: Users MUST be able to show the grid and set its spacing from 1 cm to 500 cm.
  The grid MUST be a snap target only while it is shown.
- **FR-007**: Selecting an element MUST show a contextual toolbar with properties,
  duplicate, mirror, lock, and delete. An unavailable action MUST state why. The property
  panel MUST list the element's editable parameters with units, valid ranges, and a reset to
  defaults action.
- **FR-008**: Duplicate MUST place an identical copy at the nearest free valid position:
  on the same host wall for an opening, and near the original for a furniture item or an
  annotation. If no position fits, the editor MUST report it and change nothing. Mirror MUST
  swap a door's hinge side and mirror a furniture item or arrow about its own axis in place.
  Delete MUST follow feature 003.
- **FR-009**: Users MUST be able to lock and unlock any element. A locked element MUST show
  a locked-element indicator, and every edit that would move, change, or delete it MUST be
  rejected with a reason naming it, whatever its origin.
- **FR-010**: Users MUST be able to multi-select with a modifier click or a selection
  rectangle, and to move, duplicate, lock, unlock, or delete the selection as one edit.
  Walls joined to moved elements MUST stay joined.
- **FR-011**: A structure lock toggle MUST protect all structural elements of the active
  level (walls, partitions, invisible separations, openings, and, once they exist, stairs)
  from selection for editing and from every edit of any origin, while furniture,
  decoration, and annotations remain editable. Turning it on or off MUST be an undoable
  command.
- **FR-012**: Users MUST be able to measure the distance between any two points, with
  snapping, without changing the project, its revision, or its undo history.
- **FR-013**: Users MUST be able to add, edit, move, and delete text labels, free
  dimension lines, and arrows on a level. Annotations MUST be shown in 2D, omitted from 3D,
  saved, included in exports and 2D outputs, and readable through MCP.
- **FR-014**: The 2D view MUST support pan, zoom with the mouse wheel, pinch, and a
  slider, and zoom to fit. Navigation MUST NOT change the revision or undo history. Undo
  and redo MUST be available from the top bar and from the standard keyboard shortcuts.
- **FR-015**: A north indicator MUST show the project orientation, and users MUST be able
  to rotate it. The orientation MUST be saved, exported, and readable through MCP, and
  changing it MUST NOT move the plan geometry.
- **FR-016**: Users MUST be able to display lengths in millimetres, centimetres, metres, or
  feet and inches, and areas in square metres or square feet. The display unit MUST apply
  to dimensions, typed fields, property panels, the measure tool, and room areas. Stored
  values MUST remain in millimetres.
- **FR-017**: Typed values MUST be read in the display unit unless they carry an explicit
  suffix (mm, cm, m, ft or ', in or ", or a combined feet and inches value), and MUST be
  stored to the nearest millimetre. An unparseable value MUST be rejected with the accepted
  forms and leave the field's previous value. In feet and inches mode, a bare number
  MUST be read as inches, as in common CAD tools. Feet MUST be typed with ft or '.
- **FR-018**: Element duplicate, mirror, lock, and unlock, multi-element actions, typed
  dimension and offset edits, typed segments, structure lock, annotations, and north
  orientation MUST be commands in the catalog of feature 007. Each accepted one MUST be one
  undo step and reachable through `archi_apply` with inputs in millimetres and degrees.
- **FR-019**: MCP reads MUST report element locks, structure lock, annotations, and north
  orientation. `archi_snapshot` MUST let callers show or hide each dimension family and
  annotations, and MUST label dimensions in the stated display unit. The display unit MUST
  NOT change MCP inputs or outputs.
- **FR-020**: The 3D view MUST reflect accepted geometry edits and MUST NOT show
  dimensions, guides, or annotations. Saving and reopening MUST restore element locks,
  structure lock, annotations, and north orientation. Projects saved before this feature
  MUST reopen with no element locks, structure lock off, no annotations, and north at the
  top of the plan.
- **FR-021**: The display unit MUST be a per-user preference that is not stored in the
  project. Changing it MUST NOT change the project, its revision, or its undo history.

### Key Entities *(include if feature involves data)*

- **Dimension chain**: The inside, outside, or opening offset dimensions derived from the
  plan for display and typed editing. It is not stored.
- **Snap target**: The single point, line, angle, or grid point a gesture will snap to.
- **Element lock**: A per-element flag that protects it from every edit until unlocked.
- **Structure lock**: A per-level flag that protects all structural elements of the level.
- **Annotation**: A text label, free dimension line, or arrow with a position on a level.
- **North orientation**: The project's angle between plan up and true north.
- **Display unit**: The per-user unit for lengths and areas in the interface.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every opening in the reference plans, the inside offsets plus the opening
  width equal the inside segment length to 1 mm. Typing 150 cm into the left inside offset
  of the reference window places its left edge 1500 mm from the left inside wall end.
- **SC-002**: Typing 420 while drawing in centimetres stores a 4200 mm segment, and typing
  "3.2m" in centimetres stores 3200 mm. A corpus of at least 30 typed inputs with and
  without suffixes in each display unit parses to the expected millimetre values in 100%
  of cases.
- **SC-003**: In 100% of scripted snapping gestures, the active target is highlighted
  before release, and the committed point equals the highlighted target.
- **SC-004**: Measuring the diagonal of the 400 × 300 cm reference room shows 500 cm and
  leaves the revision unchanged.
- **SC-005**: Every toolbar action, multi-element action, structure lock change, and
  annotation edit is reverted by exactly one undo in the editor and is reachable through
  `archi_apply`. An edit on a locked element is rejected through both with zero changes.
- **SC-006**: In a usability check with five first-time users, at least four draw a
  420 × 300 cm room with typed lengths and right-angle snapping and place a window 150 cm
  from a corner within three minutes without assistance.
- **SC-007**: With networking disabled, element locks, structure lock, annotations, and
  north orientation survive save and reopen, appear in the export, and are reported by an
  MCP read.

## Assumptions

- Default display precision is 1 mm in millimetres, 0.1 cm in centimetres, 0.001 m in
  metres, 1/16 in in feet and inches, and 0.01 for areas in either unit. The default grid
  spacing is 10 cm.
- The view controls that hide dimension families and the grid move into the right view
  menu delivered by feature 012. Their visibility is view state, persisted under the view
  rules of that feature.
- Duplicate and mirror are not offered for walls, partitions, and invisible separations in
  this feature. Door and window families with richer mirroring arrive with feature 011.
- Language and persistent editor defaults, including the snapping state and grid spacing,
  are delivered by feature 020. This feature delivers the display unit preference.
- Annotations appear in 2D snapshots and the structured export now, and in the SVG and PDF
  exports when feature 018 delivers them.
