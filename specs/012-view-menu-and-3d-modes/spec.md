# Feature Specification: View Menu and 3D Modes

**Feature Branch**: `012-view-menu-and-3d-modes`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `view-panel` and `view-3d` capabilities of OpenSpec change
`mcp-first-plan-editor`: one right-side menu for every view control, plus 3D orbit,
walk-through, and orthographic views with selection in 3D. Extends the 3D preview of 001.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find every view control in one place (Priority: P1)

As someone using the editor, I want everything that changes how I look at my plan to be in
one menu on the right, separate from what I build on the left and the editing commands at
the top, so I always know where to go to switch to 3D, zoom, or hide a layer.

**Why this priority**: The editor gains many view options in this feature and the next
ones. Without a fixed home for them, users cannot tell viewing from editing, and view
controls end up scattered across the interface.

**Independent Test**: Open a reference plan and ask first-time users to switch to 3D, zoom
to fit, hide the dimensions, and take a snapshot. Check that every control they use is in
the right view menu and that the project revision never changes.

**Acceptance Scenarios**:

1. **Given** an open project, **When** I look at the interface, **Then** I see a left menu
   with search, the Build, Furnish, and Decorate catalogs, and Quantities, a top bar with
   the level menu, undo and redo, structure lock, snapping, measure and annotation tools,
   the project area, and the project menu, a right view menu, and the canvas.
2. **Given** the right view menu, **When** I look for the 3D switch, the zoom, the layer
   visibility, and the snapshot controls, **Then** all of them are in that menu and none
   appear in the left menu or the top bar.
3. **Given** the right view menu is expanded, **When** I collapse it, **Then** it becomes
   an icon strip in which the view mode and zoom controls stay reachable as icons.
4. **Given** a 1024 px wide window with an element selected, **When** I expand the view
   menu, **Then** both the menu and the element's property panel are fully visible and
   usable, and neither covers the other.

---

### User Story 2 - Switch view modes and adjust what is shown (Priority: P1)

As someone checking my design, I want to switch between the 2D plan, a 3D orbit view, and
orthographic views, zoom, and hide layers I do not need, without these choices cluttering
my undo history or changing my project.

**Why this priority**: Viewing is the most frequent activity after drawing. Treating view
changes as edits would bury real edits in the undo history.

**Independent Test**: In a reference plan, switch through every view mode, zoom to fit,
hide furniture and dimensions, undo once, save in 3D, and reopen.

**Acceptance Scenarios**:

1. **Given** the 2D plan, **When** I choose 3D orbit, walk-through, or an orthographic view
   in the view mode switch, **Then** the canvas shows that view of the same project,
   including accepted unsaved edits, and I can return to 2D the same way.
2. **Given** the 3D orbit view, **When** I rotate, pan, and zoom, **Then** every visible
   level, opening, item, and material is shown at true scale from the new angle.
3. **Given** any view, **When** I use zoom in, zoom out, the zoom slider, or zoom to fit,
   **Then** the view changes accordingly and zoom to fit frames the selection, or the
   active level when nothing is selected.
4. **Given** the 2D plan, **When** I turn off the dimensions layer, **Then** all automatic
   dimension chains are hidden, and the project revision is unchanged.
5. **Given** a series of view changes followed by one wall edit, **When** I undo once,
   **Then** the wall edit is undone and the current view stays as it is.
6. **Given** a project saved while in 3D with furniture hidden, **When** I reopen it,
   **Then** it opens in 3D with furniture hidden.
7. **Given** the orthographic view, **When** I choose the top or the south elevation,
   **Then** the project is shown without perspective distortion, with openings at true
   scale, and the elevation side is named from the project's north.

---

### User Story 3 - Walk through my home (Priority: P2)

As someone imagining life in the planned home, I want to walk through it at eye height,
starting from a spot I pick on the plan, moving from room to room through the doors.

**Why this priority**: Walking through gives a felt sense of space and proportions that
the orbit view does not, but it builds on the orbit view and the plan.

**Independent Test**: In a reference plan with two rooms joined by a door, pick a starting
point in the first room on the 2D plan, walk into a wall, then walk through the door into
the second room.

**Acceptance Scenarios**:

1. **Given** the 2D plan, **When** I choose walk-through and pick a point and a direction on
   the plan, **Then** a first-person camera starts at that point, facing that direction,
   at an eye height of 160 cm above the active level's floor.
2. **Given** the walk-through view, **When** I move with the keyboard and turn with the
   pointer, **Then** the camera moves and turns smoothly in the plan's units and scale.
3. **Given** the walk-through view, **When** I walk into a wall or a closed item such as a
   wardrobe, **Then** the camera stops at it instead of passing through it.
4. **Given** a door between two rooms, **When** I walk through its opening, **Then** the
   camera passes into the next room. Windows and glazed partitions stop the camera.
5. **Given** the walk-through view, **When** I change the eye height to 120 cm in the view
   menu, **Then** the camera moves to that height and the change creates no undo step.

---

### User Story 4 - Select and edit in 3D (Priority: P2)

As someone looking at my home in 3D, I want to click an element, see its properties, move
furniture on the floor, and apply materials to faces directly in 3D, with the same results
as if I had done it in 2D.

**Why this priority**: Some decisions are easier in 3D, such as wall colors or where a
chair looks right, but 2D editing already covers every change, so 3D editing follows.

**Independent Test**: In 3D, select a window and change its leaf count in the property
panel, drag a chair across the floor, apply a material to one wall face, then check 2D,
undo each edit, and read the plan through MCP.

**Acceptance Scenarios**:

1. **Given** the 3D orbit view, **When** I click a wall, opening, or item, **Then** it is
   selected in both views, its property panel opens, and the element toolbar is available.
2. **Given** a selected furniture item in 3D, **When** I drag it, **Then** it moves on its
   supporting plane, the 2D view shows the new position, and one undo restores it.
3. **Given** a selected material, **When** I click one face of a wall in 3D, **Then** only
   that face receives the material, and the 2D view and the next MCP read reflect it.
4. **Given** structure lock is on, **When** I click a wall in 3D, **Then** it is not
   selected for editing, and furniture remains selectable and movable.
5. **Given** an edit made in 3D, **When** I inspect the undo history, **Then** it is the
   same named command as the 2D equivalent, with the same validation and rejections.

---

### User Story 5 - Use presets, saved views, snapshots, and render options (Priority: P2)

As someone presenting a design, I want to jump to standard camera angles, save my favorite
views with a name, adjust the sun and shadows, and capture or print what I see.

**Why this priority**: These options make the 3D view presentable and repeatable, after
the core view modes work.

**Independent Test**: Apply a camera preset, save the view as "Kitchen corner", change the
sun position, enable shadows, capture a 1920 x 1080 snapshot, then switch to low quality.

**Acceptance Scenarios**:

1. **Given** the 3D orbit view, **When** I choose a camera preset (top, front, back, left,
   right, or home), **Then** the camera moves to that preset and frames the active level.
2. **Given** a framed 3D view, **When** I save it as "Kitchen corner", **Then** it appears
   in the saved views list, and choosing it later restores its mode, camera, level display
   options, and layer visibility.
3. **Given** shadows are on, **When** I change the sun azimuth and elevation, **Then** the
   shadows move accordingly, measured from the project's north orientation.
4. **Given** the 3D view, **When** I capture a 1920 x 1080 snapshot, **Then** a PNG of the
   current camera view at that size is saved to a local file I choose.
5. **Given** ambient occlusion and shadows are on, **When** I select low quality, **Then**
   ambient occlusion and shadows are disabled, and the geometry is still shown complete.
6. **Given** any view, **When** I choose print, **Then** the current view is sent to the
   system print dialog with the same content as on screen.

---

### User Story 6 - Let an agent look at the plan in 2D and 3D (Priority: P2)

As someone working with a local assistant, I want it to request images of the plan in 2D,
3D, or elevation, so it can check its own work the way I would by looking.

**Why this priority**: Agents that can see the result make fewer layout mistakes. 2D
snapshots exist from 007. This story adds the new view modes and the 3D path.

**Independent Test**: With networking disabled and a read grant, request a 2D snapshot of a
room, a 3D orbit snapshot from a saved view with the editor open, and the same 3D snapshot
with the editor closed.

**Acceptance Scenarios**:

1. **Given** an authorized client and an open editor tab, **When** it calls `archi_snapshot`
   for a 3D orbit or orthographic view of a level, **Then** it receives an image at the
   requested size together with the current revision, including unsaved edits.
2. **Given** a saved view named "Kitchen corner", **When** a client asks for a snapshot of
   that saved view with furniture hidden, **Then** the image uses that camera and those
   layers, and the user's on-screen view and layers are unchanged.
3. **Given** no editor tab is connected, **When** a client requests a 3D snapshot, **Then**
   it receives a `VIEW_UNAVAILABLE` error that names the 2D snapshot as the alternative,
   and a 2D snapshot request still succeeds.
4. **Given** an authorized client, **When** it reads the project's saved views and the
   available camera presets, **Then** it receives their names and view modes.
5. **Given** a client that changes a window through `archi_apply`, **When** the user is in
   3D orbit or walk-through, **Then** the view updates without a reload and keeps the
   user's camera position.

---

### Edge Cases

- View changes never create undo steps or change the revision. Undo and redo restore
  project state only, and the current view mode, camera, and layers stay as they are.
- Hidden layers cannot be selected in 2D or 3D. Selecting an element through search or
  MCP while its layer is hidden selects it without showing it, and the view menu shows
  that the selection is on a hidden layer.
- If an edit places the walk-through camera inside a wall or closed item, the camera
  moves to the nearest free position. A starting point picked inside a wall or closed
  item is refused, and the editor asks for another point.
- A saved view that refers to a level or layer that no longer exists falls back to the
  active level and the default layers, with a notice. The saved view itself is kept.
- In 3D, elements on another level can be selected for inspection. Editing one first
  requires making its level active, as only the active level is editable (013).
- Below 1024 px, the view menu starts collapsed. Its icon strip keeps the view mode and
  zoom reachable, and the expanded layout is not guaranteed.
- If the device cannot render 3D, the 3D modes are disabled with an explanation. The 2D
  plan, view menu, and 2D snapshots keep working, and 3D snapshots return
  `VIEW_UNAVAILABLE`.
- With networking disabled, every view mode, render option, saved view, snapshot, and
  print works, and a local MCP client can request 2D and 3D snapshots.
- Layer toggles for elements delivered by later features, such as underlays, technical
  networks, and outdoor elements, appear when those features exist.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The editor MUST arrange its controls in four regions: a left menu (search,
  the Build, Furnish, and Decorate catalogs, and Quantities), a top bar (level menu, undo
  and redo, structure lock, snapping toggle, measure and annotation tools, project area,
  and project menu), a right view menu, and the canvas.
- **FR-002**: No view-related control MUST appear outside the right view menu, apart from
  standard keyboard shortcuts and direct canvas gestures. The 2D/3D switch of 001 and the
  zoom and north controls of 010 MUST move to the right view menu.
- **FR-003**: The right view menu MUST contain the view mode switch (2D plan, 3D orbit,
  walk-through, orthographic), zoom in, zoom out, a zoom slider, zoom to fit, the level
  display options of 013, layer visibility toggles, camera presets, saved views, the north
  orientation, snapshot capture, print, and render options.
- **FR-004**: Layer visibility MUST cover dimensions, room labels, furniture, openings,
  annotations, underlay, each technical network, and outdoor elements, and apply to the
  2D and 3D views where the layer has a representation in that view.
- **FR-005**: The right view menu MUST collapse to an icon strip that keeps the view mode
  and zoom controls reachable. It MUST remain usable on viewports 1024 px wide and above
  without covering the selected element's property panel.
- **FR-006**: Changing view options MUST NOT create undo steps or change the project
  revision. The last-used view mode, camera, level display options, layers, and render
  options MUST be saved with the project and restored when it reopens.
- **FR-007**: Users MUST be able to create, rename, apply, and delete named saved views,
  stored in the project. Saved view changes MUST NOT create undo steps but MUST count as
  unsaved changes when closing the project.
- **FR-008**: The orbit view MUST let users rotate, pan, and zoom around the project and
  MUST show every visible level, opening, item, material, roof, and outdoor element at
  true scale, including accepted unsaved edits.
- **FR-009**: The walk-through view MUST place a first-person camera at an eye height of
  160 cm by default above the active level's floor, adjustable from 100 cm to 200 cm. The
  camera MUST move with keyboard and pointer controls, collide with walls, windows, glazed
  partitions, and closed items, and pass through door, garage door, bay window, and plain
  openings that reach the floor and are taller than the eye height. Users MUST be able to
  enter it at a point and direction picked in the 2D plan.
- **FR-010**: The orthographic view MUST show the project without perspective from the top
  or from a chosen cardinal side, named from the project's north orientation. Elevation
  views MUST be available to the snapshot and to the 2D exports of 018.
- **FR-011**: Users MUST be able to select walls, openings, items, and faces in 3D, open
  their property panel, apply materials to faces, and move items on their supporting
  plane. Selection MUST be shared between 2D and 3D. Edits made in 3D MUST be the same
  commands as in 2D, with the same validation, structure lock, and undo.
- **FR-012**: The 3D view MUST offer ambient occlusion, sun shadows from a sun azimuth and
  elevation measured from the project's north orientation, and a quality setting. Low
  quality MUST disable ambient occlusion and shadows while still showing all geometry.
- **FR-013**: The north orientation MUST be set from the right view menu and MUST drive
  the elevation names and the sun direction. Unlike other view options, the north
  orientation is a project property: changing it MUST be one undoable command that
  increments the revision and is reachable via `archi_apply`.
- **FR-014**: Users MUST be able to capture the current view as a PNG at a chosen
  resolution to a local file, and to print the current view through the system print
  dialog. Scaled plan printing and SVG and PDF exports are defined by 018.
- **FR-015**: `archi_snapshot` MUST accept the 2D plan, 3D orbit, and orthographic views,
  a level or room to frame, a camera preset or saved view, an image size, and layer
  visibility. It MUST return the image with the revision it shows and MUST NOT change
  the user's view. 3D and orthographic snapshots MUST be rendered by a connected editor
  tab. Without one, the tool MUST return `VIEW_UNAVAILABLE` and name the 2D alternative.
- **FR-016**: MCP read tools and resources MUST list the project's saved views and the
  camera presets. Edits from any origin MUST update every view mode from the same change
  events without a reload, keeping the user's camera where possible.
- **FR-017**: The view menu, every view mode, saved views, render options, snapshots, and
  print MUST work offline without an account or remote service.

### Key Entities *(include if feature involves data)*

- **Interface region**: One of the left menu, top bar, right view menu, or canvas, with a
  fixed set of control groups.
- **View state**: The current view mode, camera, zoom, level display options, layer
  visibility, render options, and walk-through eye height. Not part of the undo history.
- **Saved view**: A named, stored view state that the user or an agent can recall.
- **Camera preset**: A predefined camera position (top, front, back, left, right, home)
  framed on the active level.
- **Layer**: A group of plan content whose visibility can be toggled.
- **Render options**: Ambient occlusion, shadows, sun azimuth and elevation, and quality.
- **Snapshot**: An image of a view at a chosen size, tied to the revision it shows.

### Product Scope Effects

- **2D view**: View controls move to the right view menu. Layer toggles hide 2D content.
  Walk-through starting points are picked on the plan.
- **3D view**: Orbit, walk-through, and orthographic modes, camera presets, selection and
  light editing, ambient occlusion, shadows, sun, and quality.
- **Persistence**: The last-used view state and saved views are stored in the project and
  restored on reopen. No element data changes.
- **Export**: PNG snapshots and print of the current view. Layer visibility applies to
  visual outputs only. The structured export always contains every element.
- **MCP tools**: `archi_snapshot` gains 3D orbit, orthographic, saved views, and presets,
  with `VIEW_UNAVAILABLE` when no editor is connected. Read tools list saved views.
  Edits made in 3D reach MCP through the same commands as 2D edits.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a usability check with at least five first-time users, at least 4 of 5
  switch to 3D, zoom to fit, hide the dimensions, and capture a snapshot using only the
  right view menu, without assistance, within 90 seconds.
- **SC-002**: An inventory of the interface finds 100% of view-related controls in the
  right view menu and none in the left menu or top bar, at 1024 px and at 1920 px widths.
- **SC-003**: A scripted sequence of 50 view changes leaves the project revision and the
  undo history unchanged. Reopening the saved project restores the view mode, camera,
  layers, and saved views exactly.
- **SC-004**: In the two-room reference plan, the walk-through camera stops at every wall
  and closed item it is driven into, passes through the connecting door in 100% of
  attempts, and stays at 160 cm eye height by default.
- **SC-005**: On a reference laptop with integrated graphics, the orbit and walk-through
  views of the reference plan stay at 30 frames per second or more at low quality.
- **SC-006**: Every 3D edit in the reference set (property change, item move, face
  material) produces the same command, project state, and MCP read as the 2D equivalent,
  and one undo reverses it.
- **SC-007**: With networking disabled, `archi_snapshot` returns a 2D image in 100% of
  calls, a 3D image with the current revision when an editor tab is connected, and
  `VIEW_UNAVAILABLE` naming the 2D alternative when none is connected.

## Assumptions

- Creation catalogs, the level menu, Quantities, and some layers are delivered by other
  features. This feature reserves their places in the four regions and arranges what
  exists.
- Face material application in 3D uses the material commands of 015. Until they exist,
  User Story 4 is verified with item moves and property changes, and face picking is
  verified with the face selection it routes to.
- Walk-through stays on the active level. Moving between levels on stairs follows 016.
- Door and bay window leaves are treated as open in the walk-through. Collision uses
  simplified shapes that keep the camera at least 20 cm from walls and closed items.
- 3D snapshots need an open editor tab, as decided in design D4. Headless 3D rendering is
  out of scope.
- The command layer, `archi_apply`, `archi_snapshot` for 2D, and change events come from
  007. The structure lock, zoom, and north indicator come from 010.
