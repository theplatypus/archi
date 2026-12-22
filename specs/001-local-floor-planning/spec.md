# Feature Specification: Local Floor Planning MVP

**Feature Branch**: `main` (current branch)
**Created**: 2026-12-10
**Status**: Draft
**Input**: Define a fully local MVP for 2D floor planning, 3D preview, MCP integration, and open plan data export.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn a room sketch into a measured 2D plan (Priority: P1)

As someone measuring a room with a laser distance meter, I want to sketch its outline with
the right number of wall segments, then enter the inside measurements one by one. For each
measurement, I want to choose which corner stays fixed. I also want to enter wall and
partition thicknesses and have their connections follow the plan as I refine it. Once the
room matches my measurements, I can place doors, windows, and furniture with confidence.

**Why this priority**: A quick sketch captures the shape of the room before the user has to
enter exact dimensions. Using inside-face measurements lets them transfer readings taken in
the room directly into the plan.

**Independent Test**: With networking disabled, sketch a rough four-wall room using the
right-angle drawing aid. Refine the rectangle to 4,000 × 5,000 mm inside the walls, choosing
each end of a segment as the fixed end in separate edits. Change a wall and partition
thickness, verify their connections, then save, close, and reopen the plan.

**Acceptance Scenarios**:

1. **Given** a blank project, **When** I sketch and close a rough outline with four walls or
   an L-shaped outline with six walls, **Then** the editor shows a closed contour with the
   corresponding number of connected segments and an editable inside dimension on each side.
   The right-angle drawing aid lets me keep corners square as I refine the sketch.
2. **Given** a selected inside dimension, **When** I type my laser reading and choose either
   end as the fixed one, **Then** that inside corner stays at the same position, the other
   end moves to satisfy the reading, and the connected walls follow the moved corner.
3. **Given** a room with an earlier measured dimension, **When** a new edit would change
   that dimension, **Then** the editor shows which value would change before applying it.
   I can cancel and retain both the earlier dimension and the existing geometry.
4. **Given** a measured perimeter wall, **When** I change its thickness, **Then** the room-side
   face and the inside dimensions stay in place and the opposite face moves.
5. **Given** a partition attached to a chosen wall face, **When** I change either thickness
   or move the host wall, **Then** the partition stays joined at its attachment. If the
   attachment can no longer be maintained, the editor flags it and keeps the previous plan.
6. **Given** a placed opening and a furniture item, **When** I resize the opening, rotate the
   furniture, and remove an item, **Then** the drawing reflects each accepted edit.
7. **Given** an edited plan, **When** I save, close, and reopen it offline, **Then** its
   element positions, inside dimensions, thicknesses, and attachments are restored.
8. **Given** a plan with several walls, **When** I select one perimeter wall, **Then** I can
   identify the selection and read its inside dimension directly on the drawing.

### User Story 2 - Inspect the same plan in 3D (Priority: P2)

As a home planner, I want to inspect my plan from several angles so I can see how the walls,
openings, and furniture relate in space.

**Why this priority**: A 3D view makes the spatial effects of a layout visible.

**Independent Test**: Open a saved sample plan, rotate and zoom the 3D view, change a wall
dimension in 2D, and inspect the same project again in 3D.

**Acceptance Scenarios**:

1. **Given** a plan with walls, doors, windows, and furniture, **When** I open its 3D view and rotate
   or zoom, **Then** I can see those elements in the positions and proportions defined by the plan.
2. **Given** a project with unsaved edits, **When** I switch from 2D to 3D or back, **Then** both
   views reflect the current edits without requiring a save.

### User Story 3 - Read and edit an authorized plan through MCP (Priority: P2)

As someone using a local MCP client, I want it to inspect a plan and make a supported change
so I can use an assistant alongside the editor.

**Why this priority**: Local MCP access brings plan inspection and editing into the user's
existing assistant workflow.

**Independent Test**: With networking disabled, authorize a local client for a sample project,
discover the available operations, read the plan, move a door, and undo the change in Archi.

**Acceptance Scenarios**:

1. **Given** a client authorized to read the open project, **When** it discovers the available
   operations, **Then** it can identify their documented inputs, results, and effects. A read
   returns the current level, elements, positions, units, and dimensions, including valid unsaved
   edits.
2. **Given** a client authorized to edit the open project, **When** it moves a door to a valid
   position on its wall, **Then** the editor shows the new position and identifies the MCP edit.
   When I undo that edit in the editor, both views and the next MCP read show the original position.
3. **Given** a client without write access, or a proposed move beyond the wall's end, **When**
   the client requests the move, **Then** it receives a rejection and the plan remains unchanged.
4. **Given** a project edited via MCP, **When** I save and reopen it locally, **Then** the reopened
   project contains the accepted changes in both views and subsequent authorized reads.

### User Story 4 - Export plan data for use elsewhere (Priority: P2)

As the owner of a plan, I want to export its data to a local file that another tool can read
so I can reuse the geometry and dimensions outside Archi.

**Why this priority**: A structured export lets users take their plan data with them.

**Independent Test**: Export the sample project offline and read the output with an independent
tool using the published format documentation.

**Acceptance Scenarios**:

1. **Given** a plan with one level, walls, openings, furniture, and valid unsaved edits, **When**
   I export it to a local file, **Then** an independent tool can recover the current level,
   units, dimensions, geometry to scale, element positions, and links between openings and walls.
2. **Given** an unwritable destination, **When** I export, **Then** Archi reports the failure and
   leaves the project and any existing export intact.

### Edge Cases

- A blank plan remains editable and has an empty 3D view.
- A zero-length wall or opening extending beyond its host wall is rejected. An edit that would
  leave an opening without a valid host is rejected until the opening is removed or repositioned.
- An inside dimension edit that would create a crossing in the room outline or require moving
  the chosen fixed corner is rejected with a reason. The current drawing remains intact.
- An MCP request for another project is rejected. If an editor change makes a requested MCP
  edit invalid, the request fails without overwriting the editor change.
- A failed save leaves the previous saved file intact and the current edits available for retry.
  An unreadable project reports an error without replacing the open project.
- Closing a project with unsaved edits gives the user a choice to save, discard, or go back.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to create, edit, view, save, reopen, and export a project after
  installation with network access disabled and without an account or remote service.
- **FR-002**: The editor MUST let users sketch a closed outline of connected straight wall segments
  on one level, with the wall count determined by the segments they draw. Users MUST be able to
  reposition and remove walls and set right angles at selected corners. Each side of a closed
  outline MUST show its editable inside dimension and unit, measured between adjacent inside
  corners along the room-side wall face.
- **FR-003**: The editor MUST allow users to place, resize, move, and remove wall-hosted doors
  and windows and place, move, rotate, and remove basic furniture items. The editor MUST
  reject zero-length walls and edits that invalidate an opening's position or wall reference.
- **FR-004**: Users MUST be able to rotate and zoom a 3D preview that reflects the current plan's
  walls, openings, and furniture at the same scale, including accepted unsaved edits.
- **FR-005**: Users MUST be able to choose a local path to save and reopen a project. Reopening
  MUST restore the saved contents. Archi MUST report save and open failures without losing
  the current plan or overwriting its last valid save, and prompt before closing unsaved work.
- **FR-006**: The 2D editor, 3D preview, saving, export, and MCP MUST reflect the same project
  data. Archi MUST define one canonical length unit and apply explicit unit conversions when
  reading values and reporting dimensions.
- **FR-007**: A local MCP client MUST be able to discover and invoke Archi's supported operations
  offline. Archi MUST document each operation's inputs, results, and effects. The editor MUST
  remain usable when the client is absent or disconnects.
- **FR-008**: Archi MUST allow a local client to read the current geometry, units, dimensions, and
  elements of a project the user authorizes, and to reposition an existing door along its host
  wall when the user has authorized writes. Access MUST be limited to that project and the
  granted operations.
- **FR-009**: MCP writes MUST follow the same validation rules as editor edits. An invalid or
  unauthorized request MUST leave the plan unchanged. A valid write MUST appear as an MCP edit
  in the editor and support undo. The resulting state MUST be reflected in both views and in
  subsequent reads, saves, and exports.
- **FR-010**: Users MUST be able to export the current plan to a local file in at least one openly
  documented, machine-readable format that an independent tool can use. The export MUST preserve
  units, geometry to scale, levels, walls, openings, furniture, and opening-to-wall relationships.
  A failed export MUST leave the project and any previous export intact.
- **FR-011**: The editor MUST use a visual identity and interface components specific to Archi.
  Dimension labels and selection indicators MUST remain distinguishable in the 2D editor.
- **FR-012**: For an inside dimension edit, the user MUST be able to fix either endpoint of the
  measured side. An accepted edit MUST hold that corner in place, achieve the entered dimension
  at the displayed precision, and keep the outline joined and any set right angles intact.
  Before applying an edit that would change a previously entered measurement, the editor MUST
  show the affected dimensions and ask for confirmation. A changed measurement MUST be marked
  for rechecking.
- **FR-013**: Users MUST be able to set the thickness of each wall and partition independently.
  A room boundary wall MUST retain its room-side face when its thickness changes. A partition
  MUST support attaching an endpoint to a wall face. The attachment MUST follow the chosen face
  at the same distance from its reference end as the host moves or changes thickness. If an
  edit would invalidate the attachment, the editor MUST explain the conflict and preserve the
  existing geometry.
- **FR-014**: The reopened project MUST preserve the inside dimensions, wall and partition
  thicknesses, right-angle settings, measurement status, and attachment relationships needed
  to continue editing the measured outline.

### Key Entities *(include if feature involves data)*

- **Project**: A local plan containing a level, dimensioned elements, and a defined length unit.
- **Level**: The floor that contains the walls, wall-hosted openings, and furniture.
- **Room outline**: An ordered set of connected wall sides and inside corners, with an inside
  dimension per side and a record of which measurements the user entered.
- **Wall or partition**: A straight element with a position, length, thickness, and height.
- **Attachment**: A connection between a partition endpoint and a point on a chosen host wall face.
- **Opening**: A door or window with dimensions and a position relative to its host wall.
- **Furniture item**: A placeable object with dimensions, position, and orientation.
- **MCP access grant**: The user's permission for a local client to read or edit a specific project.
- **Plan export**: An independently readable snapshot of the current plan's structured data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 4 of 5 first-time users complete the 2D sample-room workflow independently
  within 10 minutes, from sketching the rough room and entering the inside dimensions to
  reopening the saved project.
- **SC-002**: For a reference plan with four walls, one door, one window, and two furniture items,
  all eight elements appear in the expected positions in 3D. A valid 2D edit is visible on the
  first return to 3D without saving.
- **SC-003**: With networking disabled, the reference workflow completes all seven actions:
  create, edit, preview, save, reopen, use the local integration, and export. The integration
  validation records one successful read, one visible and undoable edit, and one rejected
  write with zero project changes.
- **SC-004**: An independent reader recovers 100% of the reference plan's declared elements,
  units, dimensions, positions, and opening-to-wall relationships. Numeric values agree with
  the plan to the precision displayed by the editor.
- **SC-005**: At least 4 of 5 users can identify the selected wall and report its displayed
  inside dimension on the first attempt during the sample-room workflow.
- **SC-006**: The reference room displays all four target inside dimensions to the editor's
  stated precision and retains its four right angles. Both endpoint choices keep the selected
  corner fixed. Editing thickness and reopening the saved plan preserve the measured perimeter
  and valid attachments.

## Assumptions

- The MVP serves one person working on one residential level at a time. Straight walls, wall-hosted
  doors and windows, and a small set of basic furniture are sufficient for the reference workflows.
  Wall heights use a default value for the 3D preview.
- Side lengths alone can describe several shapes with different corner angles. The user's outline
  supplies the intended shape. Users can refine the corner positions, and an exact non-rectangular
  survey may require additional field measurements such as an angle or a diagonal.
- The 3D view supports inspection. Direct 3D editing, photorealistic rendering, multi-level
  plans, and collaboration are outside the MVP.
- MCP requires a compatible local client for the integration workflow. The editor is usable on its
  own, and the offline workflow does not depend on a hosted assistant.
- The user can choose files and folders they can access on their machine. Import from other tools
  and cloud synchronization are outside the MVP.
- The exact export format will be selected during planning against the independent-reader and
  data-preservation requirements.
