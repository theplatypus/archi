# Feature Specification: Stairs, Roofs and Structure

**Feature Branch**: `016-stairs-roofs-structure`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `stairs`, `roofs` and `structural-elements` capabilities of OpenSpec
change `mcp-first-plan-editor`: parametric stairs that connect levels, roofs generated
over level outlines with attics and roof windows, and columns, beams, floor openings,
niches and boxings. This feature builds on the levels of 013, the rooms of 009 and the
command layer and MCP tools of 007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add a stair between two levels (Priority: P1)

As someone planning a two-storey house, I want to place a straight, L, U or spiral stair,
set its parameters, read its riser height and run length, and have the matching opening
cut in the floor above, so the levels are connected without drawing the opening myself.

**Why this priority**: A multi-level project (013) is not usable as a home without a way
to go between levels. Stairs are also the most constrained element to size by hand.

**Independent Test**: In a project with a ground floor and level 1 at a 270 cm
floor-to-floor height, place a straight stair with 15 steps, read its derived values, move
it by 50 cm, change its type to L, then check level 1 in 2D and the whole house in 3D.

**Acceptance Scenarios**:

1. **Given** the Build catalog, **When** I open the stairs category, **Then** I can choose a
   straight, quarter-turn (L), half-turn (U) or spiral stair, each with a preview.
2. **Given** a ground floor with a level above at a 270 cm floor-to-floor height, **When** I
   place a straight stair, **Then** its total rise defaults to 270 cm and a floor opening
   matching the stair appears on level 1.
3. **Given** a straight stair with a 270 cm total rise, **When** I set 15 steps and a 25 cm
   going, **Then** the panel shows an 18 cm riser height and a 350 cm run length.
4. **Given** an L or U stair, **When** I set its landing configuration, rotation direction
   and railing sides, **Then** the 2D symbol and the 3D model show the landing or winders,
   the turn direction and the railings.
5. **Given** a spiral stair, **When** I set its width, centre column diameter and rotation
   direction, **Then** the stair is drawn around its column, and its going is measured on
   the walking line shown in 2D.
6. **Given** a placed stair, **When** I move it by 50 cm on the ground floor, **Then** the
   floor opening on level 1 moves by the same amount in the same edit, and one undo moves
   both back.
7. **Given** a stair that follows its level, **When** the floor-to-floor height changes to
   280 cm, **Then** the stair's total rise becomes 280 cm and its riser height and
   warnings are recomputed.

---

### User Story 2 - Get comfort warnings for a stair (Priority: P1)

As someone sizing a stair in a small house, I want to be warned when the stair is
uncomfortable or steep, without being prevented from keeping it, so I can make an
informed trade-off.

**Why this priority**: Comfort rules are what makes a stair parametric rather than a
picture. The warnings must not block the user, who may knowingly accept a steep stair.

**Independent Test**: Set a stair with a 23 cm riser, then a 20 cm going, then values that
satisfy every rule, and read the warnings in the panel, in 2D and through MCP.

**Acceptance Scenarios**:

1. **Given** a stair with a 23 cm riser height, **When** the edit is accepted, **Then** the
   stair is flagged with a comfort warning naming the 16 to 21 cm riser height range, and
   the stair is kept.
2. **Given** a stair with a 20 cm going, **When** the edit is accepted, **Then** it is
   flagged with a warning naming the 24 to 32 cm going range.
3. **Given** a stair whose riser height and going are each in range but whose twice the
   riser plus the going is 67 cm, **When** the edit is accepted, **Then** it is flagged
   with a warning naming the 60 to 65 cm Blondel range.
4. **Given** a flagged stair, **When** I change its values so that every rule is met,
   **Then** all its comfort warnings clear.

---

### User Story 3 - Cover a level with a roof (Priority: P1)

As someone designing a house, I want to add a roof over a level, choose its form, and set
its pitch, overhang and height, and I want the roof to follow when I change the walls
underneath, so the 3D view shows the house as it will be built.

**Why this priority**: Without a roof, the 3D view of a house is incomplete, and attic
levels cannot be planned.

**Independent Test**: Add a 35 degree hip roof with a 50 cm overhang over a rectangular
level, change it to gable and then per-edge, lengthen a covered wall by 200 cm, then make
an edit that the roof form cannot support.

**Acceptance Scenarios**:

1. **Given** a rectangular level, **When** I add a 35 degree hip roof with a 50 cm
   overhang, **Then** a hip roof with four sloped faces, extending 50 cm beyond the outer
   wall faces, appears in 3D.
2. **Given** a roof, **When** I switch its form to flat, mono-pitch, gable, hip or per-edge,
   **Then** the roof regenerates in 3D with its overhang, eave or ridge height and
   thickness preserved. With per-edge, I can set each outline edge to sloped or gable,
   and each sloped edge can have its own pitch.
3. **Given** a roof over a level, **When** I lengthen a covered wall by 200 cm, **Then** the
   roof extends over the new outline in 3D, keeping its form and parameters, in the same
   edit as the wall change.
4. **Given** a roof, **When** I make a wall edit after which the outline can no longer
   support the roof's form, **Then** the wall edit is accepted, the editor reports the
   roof conflict, and the previous roof is kept until the outline supports the form again
   or I change the form.
5. **Given** a level whose outer outline is not rectilinear, **When** I try to add a roof,
   **Then** the request is rejected with a reason that names the unsupported outline, and
   the project is unchanged.
6. **Given** a roof, **When** I view the covered level in 2D, **Then** the roof outline,
   ridges and hips are shown as a faded overlay that cannot be selected from the plan.

---

### User Story 4 - Plan an attic with roof windows (Priority: P2)

As someone converting an attic, I want the walls under the roof to be trimmed to its
underside, the gable walls to reach the roof, the usable floor area to be reported, and
roof windows to be placed on the slopes.

**Why this priority**: Attics are a common renovation, and their usable area is what the
user needs to know before planning rooms.

**Independent Test**: Add an attic level under a 45 degree gable roof, read the total and
usable area of its room, and place a 78 × 98 cm roof window on one roof face.

**Acceptance Scenarios**:

1. **Given** a level under a sloped roof, **When** I view it in 3D, **Then** its walls and
   partitions are trimmed to the roof underside, and its gable walls extend up to the
   roof.
2. **Given** an attic level under a 45 degree gable roof, **When** I read its room, **Then**
   the room reports its total floor area and, separately, its area with at least 180 cm of
   clear height, in 2D and in the MCP rooms read.
3. **Given** a sloped roof face, **When** I place a 78 × 98 cm roof window on it, **Then** an
   opening is cut in that roof face in 3D at the chosen position, and the window is shown
   in 2D on the level under the roof.
4. **Given** a roof window, **When** I set a position or size that crosses the edge of its
   face, a ridge, a hip or another roof window, **Then** the change is rejected with a
   reason and the window is unchanged.

---

### User Story 5 - Add columns, beams and floor openings (Priority: P2)

As someone surveying an existing house, I want to add the columns, beams and floor
openings that are part of the structure, so the plan, the 3D view and the room areas
match reality.

**Why this priority**: Structural elements change the usable area of rooms and the 3D
appearance, but many simple plans do not need them.

**Independent Test**: Place a 30 × 30 cm column in a 20.00 m² room, draw a beam between
two walls, and draw a 100 × 100 cm floor opening on level 1, checking 2D, 3D and room
areas after each step.

**Acceptance Scenarios**:

1. **Given** a 20.00 m² room, **When** I place a 30 × 30 cm column inside it, **Then** the
   room area becomes 19.91 m², and the column appears in 2D and in 3D at the level height.
2. **Given** a round column, **When** I set its diameter and height, **Then** both views
   update and the room area excludes its footprint.
3. **Given** two points in the plan, **When** I draw a beam between them with a section
   and an elevation, **Then** the beam appears in 3D at that elevation and in 2D with a
   dashed outline.
4. **Given** level 1, **When** I draw a 100 × 100 cm floor opening, **Then** level 1 shows
   the opening in 2D, the 3D slab has a hole at that position, and the room area excludes
   it.
5. **Given** a floor opening created by a stair, **When** I try to edit or delete it
   directly, **Then** the editor explains that it is controlled by its stair and offers to
   select the stair.

---

### User Story 6 - Add niches and boxings to walls (Priority: P3)

As someone planning built-in storage or hiding pipes, I want to add niches recessed into a
wall face and boxings that project from it, and have them follow their wall.

**Why this priority**: Niches and boxings refine the plan but are not needed for a first
layout.

**Independent Test**: Add a niche and a boxing to a wall, move the wall, change its
thickness, and check both elements in 2D and 3D.

**Acceptance Scenarios**:

1. **Given** a wall face, **When** I add a niche with a width, height, depth and elevation,
   **Then** a recess appears in that face in 3D and its outline appears in 2D.
2. **Given** a wall that hosts a niche, **When** I move the wall, **Then** the niche keeps
   its offset along the wall and its depth into the wall face.
3. **Given** a wall face, **When** I add a boxing such as a duct casing, **Then** a raised
   volume of the given width, height, depth and elevation appears on that face and
   follows the wall like an opening.
4. **Given** a niche, **When** I set a depth equal to or greater than the wall thickness,
   or reduce the wall thickness below the niche depth, **Then** the edit is rejected with a
   reason and the plan is unchanged.

---

### User Story 7 - Build stairs, roofs and structure through MCP (Priority: P2)

As someone working with an assistant, I want it to add a stair, a roof and structural
elements, read their derived values, warnings and conflicts, and check the result in a
snapshot, so it can complete a house that I sketched.

**Why this priority**: These elements are part of the command catalog, and MCP parity
requires that agents can create and check them like users can.

**Independent Test**: With networking disabled, authorize a local client for a two-level
project. Dry-run and commit a stair, read its riser height and warnings, add a hip roof,
request a 3D snapshot, then undo both edits in the editor.

**Acceptance Scenarios**:

1. **Given** a client with edit access, **When** it dry-runs a stair creation through
   `archi_apply`, **Then** the result lists the stair and its floor opening on the level
   above as created, with the derived riser height, run length and comfort warnings, and
   the project revision is unchanged.
2. **Given** the committed stair, **When** the client reads the level, **Then** it receives
   the stair's parameters, derived values, comfort warnings and linked opening, with
   lengths in the canonical unit.
3. **Given** a client with edit access, **When** it adds a hip roof over a rectilinear
   level, **Then** the roof is created as one edit identified as coming from that client.
   A request for a roof over a non-rectilinear outline is rejected with an error code and
   the reason, and the project is unchanged.
4. **Given** a roof, **When** the client requests a 3D snapshot and an editor tab is
   connected, **Then** it receives an image that shows the roof at the current revision.
   Without a connected tab, it receives `VIEW_UNAVAILABLE` naming the 2D alternative.
5. **Given** the rooms read, **When** the client reads an attic room or a room with a
   column, **Then** it receives the net floor area and, for the attic, the area with at
   least 180 cm of clear height.
6. **Given** the stair and roof edits, **When** I undo each once in the editor, **Then**
   each disappears with everything it created, and the next MCP read no longer contains
   them.

### Edge Cases

- A stair on the top level has no level above. Its total rise defaults to its level's
  floor-to-floor height and it creates no floor opening. Adding a level above it later
  creates the stair's opening in the same edit.
- A stair edit, or a stair move, whose floor opening would intersect a wall or another
  floor opening on the level above is rejected with a reason naming that element.
  Touching a wall face is allowed.
- Deleting a stair deletes its linked floor opening. Deleting the level above asks for
  confirmation under 013, removes the opening, and keeps the stair with its rise.
- A stair overlapping a wall or an item on its own level is flagged with a non-blocking
  warning, as for furniture overlaps in 014.
- On an L, T or U outline the gable form needs no picking: each wing ends in a gable.
  Users who want another arrangement switch to per-edge, which starts from that result.
- Setting a custom total rise stops the stair from following its level. Users can
  restore the link, which resets the rise to the floor-to-floor height.
- When a wall edit causes a roof conflict, the dry run of that edit reports the conflict
  as a warning. The conflict is saved with the project and reported by MCP reads until it
  is resolved.
- A roof window that no longer fits its face after the roof regenerates makes the roof
  keep its previous geometry with a conflict, as for an unsupported outline.
- A level with several separate outer outlines, such as a house and a detached garage,
  can have one roof per outline.
- A floor opening drawn across a wall, or with fewer than three distinct points, is
  rejected. A floor opening on the lowest level is allowed, for example a cellar hatch.
- A column taller than its level height, or a niche or boxing that overlaps an opening or
  crosses a wall junction, is rejected with a reason.
- When a wall that hosts niches or boxings is split (003), each one follows the segment
  that contains it. Deleting the wall lists them in the confirmation and removes them.
- The structure lock from 010 protects stairs, roofs, columns, beams, floor openings,
  niches and boxings, as it protects walls and openings.
- With networking disabled, every element in this feature can be created, edited, viewed
  in 2D and 3D, saved, reopened, exported and reached through the local MCP tools.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide straight, quarter-turn (L), half-turn (U) and spiral
  stairs. Each stair MUST have a width, a total rise, a number of steps, a going, a
  landing configuration, a rotation direction and railing sides. Spiral stairs MUST also
  have a centre column diameter.
- **FR-002**: The editor MUST display each stair's derived riser height (total rise
  divided by the number of steps) and run length, and update them after every accepted
  edit.
- **FR-003**: A stair placed on a level MUST by default rise to the level above, with a
  total rise equal to the floor-to-floor height, and MUST follow changes to that height
  until the user sets a custom rise.
- **FR-004**: A stair that reaches a level above MUST create a matching floor opening on
  that level. The opening MUST stay in sync when the stair moves or changes, in the same
  edit, and MUST be editable only through its stair.
- **FR-005**: The editor MUST warn without blocking when a stair's riser height is
  outside 16 to 21 cm, its going is outside 24 to 32 cm, or twice its riser height plus
  its going is outside 60 to 65 cm. Each warning MUST name the rule and range, and MUST
  clear when the stair meets it.
- **FR-006**: Users MUST be able to add a roof over a level's outer outline with one of
  these forms: flat, mono-pitch, gable, hip or per-edge. Each roof MUST have a pitch per
  sloped edge, an overhang, a ridge or eave height and a thickness.
- **FR-007**: The first delivery MUST support every roof form on rectilinear outlines,
  where all corners are right angles. A roof over any other outline MUST be rejected with
  a reason rather than produce wrong geometry. On any rectilinear outline, the gable form
  MUST put a gable at the outer end of each wing, or on the two shorter edges of a
  rectangle, and the mono-pitch form MUST put its high edge on the longest outline edge.
  Where two candidate edges are equal, the edge parallel to the plan's horizontal axis
  MUST win. Switching a roof to per-edge MUST start from the current automatic choices so
  the user can change any edge.
- **FR-008**: A roof MUST regenerate, in the same edit, when the walls it covers change,
  while keeping its form and parameters. If the outline can no longer support the form,
  the edit MUST report the conflict and keep the previous roof until the conflict is
  resolved.
- **FR-009**: Walls and partitions on the level directly under a sloped roof MUST be
  trimmed to the roof underside in 3D. Gable walls MUST extend up to the roof.
- **FR-010**: An attic level's rooms MUST report their total floor area and, separately,
  their area with at least 180 cm of clear height between the finished floor and the roof
  underside.
- **FR-011**: Users MUST be able to place roof windows with a width, height and position
  on a sloped roof face. A roof window MUST stay within its face and not overlap another
  roof window. It MUST cut the roof face in 3D and appear in 2D on the level under the
  roof.
- **FR-012**: Users MUST be able to place rectangular and round columns with a section
  and a height that defaults to the level height, and beams drawn between two points with
  a section, a length and an elevation. Both MUST appear in 2D and in 3D.
- **FR-013**: Columns and beams MUST count as room obstacles when room areas are
  computed. A column's footprint MUST be subtracted from the floor area of the room that
  contains it. A beam above the floor MUST NOT reduce the floor area. It MUST be reported
  as a headroom obstacle with its clear height below.
- **FR-014**: Users MUST be able to draw a polygonal opening in a level's floor slab.
  Manual and stair-linked floor openings MUST be shown in 2D, cut the slab in 3D and be
  excluded from room areas. A floor opening MUST NOT intersect a wall.
- **FR-015**: Users MUST be able to add niches and boxings to a wall face, each with a
  width, height, depth and elevation. They MUST follow their host wall like an opening.
  A niche MUST be shallower than its wall. A boxing that starts at the floor MUST be
  subtracted from the room area like a column.
- **FR-016**: Creating, editing or deleting a stair, roof, roof window, column, beam,
  floor opening, niche or boxing MUST be a named command with the same validation from
  the editor and MCP, and MUST be one undoable edit together with everything it updates,
  such as a linked opening or a regenerated roof.
- **FR-017**: MCP reads MUST report each element's parameters and derived values, stair
  comfort warnings, linked floor openings, roof conflicts, and the total and usable areas
  of attic rooms. The command catalog MUST include every command in this feature.
- **FR-018**: The 2D view MUST show stairs with a walking line and a direction arrow, the
  linked opening on the level above, roof outlines with ridges and hips as a faded
  overlay, roof windows, columns, beams with a dashed outline, floor openings, niches and
  boxings. The 3D view MUST show all of them at true scale, including trimmed and gable
  walls.
- **FR-019**: Saving and reopening MUST restore every stair, roof, roof window and
  structural element with its parameters, links, warnings and conflicts. The structured
  export MUST include them with their parameters and generated geometry.

### Key Entities *(include if feature involves data)*

- **Stair**: A parametric element on a level with a type, width, total rise, number of
  steps, going, landing configuration, rotation direction, railing sides, derived values,
  comfort warnings and a link to its floor opening.
- **Roof**: A project-level element over one outer outline of a level, with a form,
  per-edge settings and pitches, overhang, eave or ridge height, thickness, generated
  faces and any current conflict.
- **Roof window**: An opening in a sloped roof face with a width, height and position.
- **Column**: A rectangular or round vertical element with a section and a height.
- **Beam**: A horizontal element between two points with a section and an elevation.
- **Floor opening**: A polygonal hole in a level's slab, either manual or linked to a
  stair.
- **Niche** and **boxing**: Wall-hosted recesses and projections with a width, height,
  depth, elevation and offset along their host wall.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A straight stair with a 270 cm total rise, 15 steps and a 25 cm going shows
  an 18 cm riser height and a 350 cm run length, with no comfort warning. Moving it by
  50 cm moves its opening on level 1 by 50 cm, and one undo restores both.
- **SC-002**: In the stair fixtures, each of the three comfort rules triggers exactly one
  warning when broken and none when met, in the editor and in MCP reads. No warning
  prevents an edit.
- **SC-003**: A 35 degree hip roof with a 50 cm overhang over the reference rectangular
  level has four sloped faces whose eaves lie 50 cm outside the outer wall faces to the
  displayed precision. After a covered wall is lengthened by 200 cm, the regenerated roof
  covers the new outline. An unsupported outline produces a rejection or conflict in
  100% of the fixtures, and never a malformed roof.
- **SC-004**: An attic level with a 1000 × 800 cm inside floor, whose roof underside is
  100 cm above the floor at the inside faces of the long walls and rises at 45 degrees,
  reports a total floor area of 80.00 m² and an area of 64.00 m² with at least 180 cm of
  clear height.
- **SC-005**: A 30 × 30 cm column in a 20.00 m² room reduces the room area to 19.91 m², and
  a 100 × 100 cm floor opening in a room on level 1 reduces its area by 1.00 m², in 2D and
  in the MCP rooms read.
- **SC-006**: In a usability check with at least five first-time users, at least four add
  a stair between two levels and a gable roof over the upper level, without assistance,
  within 5 minutes.
- **SC-007**: With networking disabled, a reference house with a stair, a roof with one
  roof window, a column, a beam, a floor opening, a niche and a boxing reopens with every
  element and parameter restored, and the export lists all of them. The MCP verification
  records one accepted stair creation undone in the editor and one rejected roof request.

## Assumptions

- The number of steps counts risers. The run length of a straight flight is the going
  multiplied by the number of steps minus one, because the top step is the floor above.
- The going of turning and spiral stairs is measured on the walking line, which runs at
  the centre of the stair width unless the user moves it.
- A roof covers the level whose outline it follows. Its eave height defaults to the top of
  that level's outer walls. Users set either the eave height or the ridge height, and the
  other is derived from the pitches and the outline.
- Roof pitches range from 1 to 75 degrees and overhangs from 0 to 150 cm. These bounds are
  shown in the property panel and can be revised during planning.
- Materials on roof faces, columns, beams, niches and boxings use the surfaces of 015.
  Quantities and the glTF export of these elements are delivered by feature 018.
- Chimneys can be represented with boxings and columns. Dedicated chimney and slab
  elements, curved or non-rectilinear roofs, dormers and structural calculations are out
  of scope for this delivery.
