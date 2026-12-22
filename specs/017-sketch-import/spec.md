# Feature Specification: Sketch Import

**Feature Branch**: `017-sketch-import`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `sketch-import` capability of OpenSpec change
`mcp-first-plan-editor`: import an image or PDF page as a level underlay stored in the
project, calibrate its scale from two points, trace over it, and give vision-capable MCP
agents the underlay image with its pixel-to-plan mapping. This feature builds on the
drawing aids of 010, the levels and project container of 013, and the MCP tools of 007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Import an existing plan as an underlay (Priority: P1)

As someone with a scanned plan, a photo of a sketch or a PDF from my architect, I want to
import it under the drawing of a level, so I can redraw my home on top of it instead of
measuring everything again.

**Why this priority**: Many users start from an existing document. Importing it is the
entry point of the whole tracing workflow.

**Independent Test**: With networking disabled, import page 2 of a PDF plan onto the
ground floor and a JPEG photo onto level 1, save the project, close it, and reopen it from
another folder.

**Acceptance Scenarios**:

1. **Given** an open project, **When** I import page 2 of a PDF plan from the project menu,
   **Then** that page appears under the active level's drawing at 50% opacity and is
   locked against selection by default.
2. **Given** a PDF with several pages, **When** I import it, **Then** I can choose the page
   from page previews before the underlay is created.
3. **Given** a PNG or JPEG file, **When** I import it, **Then** it appears under the active
   level's drawing at 50% opacity, locked, with the orientation recorded in the photo.
4. **Given** a project with underlays, **When** I save it, move the file to another folder
   or machine and reopen it offline, **Then** the underlays reappear with their placement,
   scale, opacity, lock and visibility, because their files are stored inside the project.
5. **Given** a file in an unsupported format, a damaged file, or a password-protected PDF,
   **When** I try to import it, **Then** the import is rejected with a reason and the
   project is unchanged.
6. **Given** an accepted import, **When** I undo once, **Then** the underlay is removed.

---

### User Story 2 - Calibrate the underlay scale (Priority: P1)

As someone tracing a plan, I want to pick the two ends of a wall whose length I know on the
underlay and type that length, so the underlay is displayed at true scale and my traced
walls have the right dimensions.

**Why this priority**: An uncalibrated underlay is only a picture. Calibration is what
makes traced geometry measurable.

**Independent Test**: Import a reference plan, pick both ends of a wall drawn on it, type
420 cm, then measure another known distance on the underlay with the measure tool.

**Acceptance Scenarios**:

1. **Given** an imported underlay, **When** I pick both ends of a wall on the underlay and
   type 420 cm, **Then** the underlay is rescaled so that the picked points are 420 cm
   apart in plan units, and the first picked point keeps its position in the plan.
2. **Given** a calibrated underlay, **When** I use the measure tool from 010 between two
   points of the underlay, **Then** the measured distance matches the plan's scale.
3. **Given** an underlay that was never calibrated, **When** it is displayed, **Then** it is
   marked as uncalibrated in the underlay list and in MCP reads.
4. **Given** a calibrated underlay, **When** I calibrate it again with two other points,
   **Then** the new calibration replaces the previous one as one undoable edit.
5. **Given** two picked points at the same position, or a distance of zero or less,
   **When** I confirm the calibration, **Then** it is rejected with a reason and the
   underlay is unchanged.

---

### User Story 3 - Trace walls over the underlay (Priority: P1)

As someone redrawing my home, I want to use the normal drawing tools over the underlay and
choose whether to snap to its lines, so I can follow the plan while keeping the precise
snapping of my own walls.

**Why this priority**: Tracing turns the underlay into real plan geometry, which is the
purpose of the feature.

**Independent Test**: Over a calibrated underlay, draw the outer walls with typed lengths,
then enable underlay edge snapping and draw a partition along a line of the image. Hide
and then delete the underlay.

**Acceptance Scenarios**:

1. **Given** a calibrated, locked underlay, **When** I draw walls over it, **Then** the
   drawing tools behave as without an underlay, clicks never select the underlay, and the
   walls are ordinary plan geometry.
2. **Given** underlay edge snapping off, **When** I draw near a line of the underlay,
   **Then** the underlay offers no snap target, and only plan geometry, guides and the
   grid from 010 can be snapped to.
3. **Given** underlay edge snapping on, **When** I draw near a straight line of the
   underlay image, **Then** that line is identified as the snap target before I release,
   and the wall end is placed on it.
4. **Given** traced walls, **When** I hide or delete the underlay, **Then** the walls stay in
   place with the same dimensions.

---

### User Story 4 - Adjust, hide and manage underlays (Priority: P2)

As someone tracing a plan, I want to change the underlay's opacity, move it, rotate it,
lock or unlock it, hide it and delete it, so it supports my drawing without getting in the
way.

**Why this priority**: Adjusting the underlay is needed for comfortable tracing, but the
default placement often suffices.

**Independent Test**: Unlock an underlay, move and rotate it to align with existing walls,
set its opacity to 30%, lock it, hide it, turn off the underlay layer, then undo each
underlay edit.

**Acceptance Scenarios**:

1. **Given** the underlay list in the right view menu, **When** I change an underlay's
   opacity or visibility, **Then** the 2D view updates immediately.
2. **Given** an unlocked underlay, **When** I drag it or rotate it by its handle or by a
   typed angle, **Then** it moves or rotates under the drawing and the plan's elements stay
   in place.
3. **Given** a locked underlay, **When** I click on it, **Then** the click reaches the plan
   elements or drawing tools beneath, and I can unlock it from the underlay list.
4. **Given** a level with underlays, **When** I turn off the underlay layer in the right
   view menu (012), **Then** all underlays are hidden without an undo step or a revision
   change. Hiding a single underlay from the list is an undoable edit saved with the
   project.
5. **Given** an underlay edit such as an opacity change, a move, a rotation, a lock change
   or a deletion, **When** I undo once, **Then** exactly that edit is reverted.

---

### User Story 5 - Let a vision agent trace an underlay through MCP (Priority: P2)

As someone working with a vision-capable assistant, I want it to read my calibrated
underlay as an image with the mapping from image pixels to plan coordinates, propose the
traced walls as one batch that I can preview, and commit it as one undoable edit.

**Why this priority**: Tracing is tedious by hand. MCP access to the underlay makes it
practical for an agent to propose a first draft that the user checks.

**Independent Test**: With networking disabled, authorize a local client for a project
with a calibrated underlay. List the underlays, read the calibration, request the image,
dry-run a batch of traced walls, commit it with the expected revision, compare a 2D
snapshot with the underlay, then undo once in the editor.

**Acceptance Scenarios**:

1. **Given** a client with read access, **When** it lists the underlays of the active
   level, **Then** it receives each underlay's identifier, level, source type, page,
   image size in pixels, calibration status, scale, rotation, offset, opacity, visibility
   and lock state.
2. **Given** a calibrated underlay, **When** the client requests it, **Then** it receives the
   image as MCP image content together with the scale and the offset that map image
   pixels to plan coordinates, the rotation, the axis convention and the canonical unit.
3. **Given** a request with a maximum image size or a plan region, **When** the image is
   reduced or cropped, **Then** the returned mapping applies to the returned image.
4. **Given** a client with edit access, **When** it dry-runs a batch of traced walls through
   `archi_apply`, **Then** it receives the walls, junctions and rooms that would be
   created, with any rejection reason, and the project revision is unchanged.
5. **Given** the same batch sent with the expected revision, **When** the user has not
   edited the project meanwhile, **Then** the walls are created as one edit identified as
   coming from that client. If the user has moved the underlay or edited the plan, the
   batch is rejected as stale.
6. **Given** the committed batch, **When** I undo once in the editor, **Then** all traced
   walls disappear and the next MCP read no longer contains them.
7. **Given** a client with edit access, **When** it imports an underlay by sending the
   image data, or calibrates, moves or hides an underlay, **Then** the same validation as
   in the editor applies. A request that names a file path on the machine is rejected.

### Edge Cases

- A level can have several underlays, each with its own placement, calibration and
  stacking order. Only the active level's underlays are shown in 2D. The faded level below
  from 013 shows no underlay.
- Underlays never appear in the 3D view, in walk-through, in room areas or in the bill of
  quantities.
- Deleting a level asks for confirmation under 013, including its underlay count, and
  deletes its underlays. Undo restores them.
- A photo taken at an angle keeps its perspective distortion, since calibration applies
  one uniform scale. The user can calibrate on the most important dimension.
- Calibration changes the underlay's scale only. Users rotate the underlay separately to
  align it with the plan axes.
- If an underlay's file inside the project is missing or unreadable when the project
  opens, the project opens normally and the underlay shows a placeholder frame of its
  saved size with an error marker. Its traced walls are unaffected.
- A scan larger than 8,192 pixels on its longer side is rejected rather than shrunk
  silently, so the user controls the resolution they keep. 8,192 pixels is a texture size
  that common graphics hardware can display, and an A1 sheet scanned at 200 dpi fits it.
- A project with underlays is saved as a project container that holds the image files. A
  project without underlays can still be saved as plain JSON under 013.
- An MCP request for an unknown underlay, or for an underlay of a level outside the grant,
  is rejected. A list request on a level without underlays returns an empty list.
- With networking disabled, import, page selection, calibration, tracing, edge snapping,
  saving, reopening, export and the local MCP tools all work. No file is sent to a remote
  service for conversion or recognition.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to import a PNG image, a JPEG image or one page of a PDF
  file as an underlay on the active level. For a multi-page PDF, users MUST be able to
  choose the page. A new underlay MUST appear under the level's drawing at 50% opacity
  and locked against selection.
- **FR-002**: Imports in another format, damaged files, password-protected PDFs, files
  above 25 MB and PNG or JPEG images above 8,192 pixels on their longer side MUST be
  rejected with a reason that names the limit, and leave the project unchanged.
- **FR-003**: The underlay file, or for a PDF the selected page, MUST be stored inside the
  project, so that the project stays self-contained when it is moved or opened on another
  machine.
- **FR-004**: Users MUST be able to set an underlay's opacity, move it, rotate it, lock and
  unlock it, hide and show it, change its stacking order and delete it. Each change MUST
  be a named command and one undoable edit.
- **FR-005**: Users MUST be able to calibrate an underlay by picking two points on it and
  typing the real distance between them. After calibration, the underlay MUST display at
  true scale in the plan's units, with the first picked point unchanged. Coincident points
  and distances of zero or less MUST be rejected.
- **FR-006**: An underlay that was never calibrated MUST be marked as uncalibrated in the
  editor and in MCP reads.
- **FR-007**: While an underlay is visible, the drawing tools of 010 MUST work over it. A
  locked underlay MUST NOT be selectable. Traced elements MUST be ordinary plan geometry,
  independent of the underlay.
- **FR-008**: Underlay geometry MUST NOT be a snap target unless the user enables underlay
  edge snapping. When it is enabled, straight lines detected in the underlay image MUST
  be offered as snap targets, under the same rules as other snap targets in 010.
- **FR-009**: Underlays MUST appear only in the 2D view of their level. The underlay layer
  toggle in the right view menu (012) MUST hide all underlays without an undo step or a
  revision change. The underlay list with opacity and visibility controls MUST be in the
  right view menu.
- **FR-010**: MCP clients MUST be able to list the underlays of a level and read their
  calibration status, scale, rotation, offset, image size, opacity, visibility and lock
  state.
- **FR-011**: MCP clients MUST be able to receive an underlay as image content together
  with the scale, rotation and offset that map image pixels to plan coordinates, the axis
  convention and the unit. Clients MAY request a maximum size or a plan region. The
  mapping MUST then apply to the returned image.
- **FR-012**: Every underlay command MUST be reachable through `archi_apply` with the
  same validation as in the editor. An MCP import MUST carry the image data in the call.
  The server MUST NOT read files from paths supplied by a client.
- **FR-013**: Traced geometry proposed by an MCP client MUST be accepted as an atomic
  batch under the batch, dry-run and stale-revision rules of 007, and MUST form one
  undoable edit.
- **FR-014**: The MCP server MUST publish a task prompt for tracing an imported plan. It
  MUST guide the agent to check calibration, read the underlay image, dry-run the traced
  batch, commit it and compare a 2D snapshot with the underlay.
- **FR-015**: Saving and reopening MUST restore each underlay's image, level, placement,
  rotation, calibration, opacity, visibility, lock state and stacking order.
- **FR-016**: The structured export MUST include each underlay's level, name, placement,
  rotation and calibration, without the image. 2D plan exports (018) MUST include
  underlays only when the user chooses to.

### Key Entities *(include if feature involves data)*

- **Underlay**: An image or PDF page on a level, with its stored file, source type, page
  number, pixel size, placement, rotation, opacity, visibility, lock state and stacking
  order.
- **Calibration**: The two picked image points, the real distance between them and the
  resulting scale, or the uncalibrated status.
- **Pixel-to-plan mapping**: The scale, rotation, offset and axis convention that convert
  image pixel coordinates into plan coordinates for a given returned image.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After calibrating the reference underlay on a 420 cm wall, the picked points
  are 420 cm apart in plan units to within 1 mm, and the measure tool reads every other
  reference dimension of the image to within 1 cm.
- **SC-002**: In a usability check with at least five first-time users, at least four
  import the reference PDF page, calibrate it and trace its four outer walls, without
  assistance, within 5 minutes.
- **SC-003**: A project with two underlays on different levels reopens offline from
  another folder with 100% of underlay images, placements, calibrations, opacities and
  lock states restored. Hiding or deleting the underlays changes zero traced walls.
- **SC-004**: For the reference underlay, the MCP mapping converts the pixel positions of
  its four marked corners to plan coordinates within 1 cm, or within one returned pixel
  when the image is reduced.
- **SC-005**: The MCP verification records one dry run of a traced batch with an
  unchanged revision, one committed batch shown in the editor as an MCP edit and undone in
  one step, and one rejected call with zero project changes.

## Assumptions

- PDF pages are imported as images. Their vector content is not converted into plan
  geometry. Import of CAD formats such as DXF or DWG is out of scope.
- Automatic wall recognition inside Archi, perspective correction and non-uniform scaling
  are out of scope. Vision-capable agents can propose traced geometry through MCP.
- Underlay edge snapping relies on straight-line detection in the image. It can miss
  faint or hand-drawn lines, and users can always trace with typed lengths instead.
- The underlay list sits in the right view menu with the underlay layer. Import starts
  from the project menu in the top bar, as defined in 012. An underlay's own opacity,
  visibility and placement are properties of a project element, so they are undoable and
  saved, unlike the view options of 012.
- Underlay files are stored in the project container defined in 013.
