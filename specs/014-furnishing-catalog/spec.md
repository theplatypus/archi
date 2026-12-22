# Feature Specification: Furnishing Catalog

**Feature Branch**: `014-furnishing-catalog`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `asset-catalog` and `furnishing` capabilities of OpenSpec change
`mcp-first-plan-editor`: an open, offline asset catalog with packs and glTF import, and the
placement and editing of catalog items, parametric shapes and accessibility symbols. This
feature extends the basic furniture of 001 and builds on features 007 to 013.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a suitable item in an offline catalog (Priority: P1)

As someone furnishing my home plan, I want to browse the catalog by room or by type and
search it by name, tag or maximum size, so I can quickly find a sofa that fits the space I
have. I want this to work without an internet connection, and I want to know under which
license each model is offered.

**Why this priority**: Furnishing starts with finding the right item. A catalog that only
works online or hides its licensing would break the local-first promise of the project.

**Independent Test**: With networking disabled, open the Kitchen category, then search for
"sofa" with a maximum width of 220 cm, and open the details of one result to read its
dimensions, placement type, license and attribution.

**Acceptance Scenarios**:

1. **Given** the default catalog, **When** I open the Furnish catalog in the left menu,
   **Then** I see the room categories (kitchen, bathroom, bedroom, dressing room, children's
   room, office) and the type categories (furniture, decoration and lighting, appliances
   and multimedia, heating and electrical, garden, people, parametric shapes, accessibility
   symbols).
2. **Given** the catalog's Kitchen category, **When** I open it, **Then** kitchen assets are
   listed with a thumbnail, a name and their default width, depth and height.
3. **Given** the catalog search, **When** I search for "sofa" with a maximum width of 220 cm,
   **Then** only sofas with a default width of 220 cm or less are listed. Clearing the
   filter lists every sofa again.
4. **Given** a listed asset, **When** I open its details, **Then** I can read its category,
   tags, default dimensions, whether and within which bounds it can be resized, its
   placement type (floor, wall, ceiling or opening in a wall), its pack, and its license,
   author and source.
5. **Given** a search with no match, **When** the results are empty, **Then** the catalog
   says so and names the active filters, so I can relax them.

---

### User Story 2 - Place and arrange furniture (Priority: P1)

As someone laying out a room, I want to drop items into the plan and then move, rotate,
resize, raise, duplicate, mirror, lock or delete them, so I can try arrangements quickly
and undo any step I do not like.

**Why this priority**: Arranging items is the core of furnishing. The 001 furniture already
supports move, rotate and delete. This story brings it to catalog items with the element
toolbar from 010.

**Independent Test**: Place a bed by dragging and a nightstand by clicking. Rotate the bed
in 15 degree steps, resize the nightstand within its bounds, duplicate and mirror it, lock
the bed, then undo each action one at a time.

**Acceptance Scenarios**:

1. **Given** an open level, **When** I drag an asset from the catalog onto the plan,
   **Then** a preview at its default dimensions follows the pointer and releasing places
   it. The item appears with its 2D symbol in the plan and its model in 3D.
2. **Given** a selected asset in the catalog, **When** I click in the plan, **Then** the item
   is placed at that point. Pressing Escape before clicking cancels the placement without
   an edit.
3. **Given** a placed bed with snapping on, **When** I rotate it with its rotation handle,
   **Then** the rotation moves in 15 degree increments and the current angle is displayed.
   With snapping off, or while holding the snapping modifier from 010, the rotation is
   free. I can also type an exact angle in the property panel.
4. **Given** a resizable asset, **When** I type a width outside its bounds, **Then** the
   change is rejected and the panel shows the allowed range. For a fixed-size asset, the
   dimension fields are read-only and show the fixed values.
5. **Given** a placed shelf, **When** I set its elevation to 120 cm, **Then** the 3D view
   shows its base 120 cm above the floor and the 2D footprint is unchanged. An elevation
   that would put the top of the item above the level height is rejected with a reason.
6. **Given** a selected nightstand, **When** I choose duplicate, **Then** an identical item
   is placed beside it at the nearest position that does not overlap the original, and the
   copy becomes the selection. When I choose mirror, **Then** the item is flipped across its
   own front-to-back axis in 2D and 3D, which changes the side of an asymmetric item such as
   a corner sofa.
7. **Given** a locked bed, **When** I try to drag, rotate or resize it, **Then** it does not
   change and the editor indicates that it is locked. Unlocking it restores editing.
8. **Given** any accepted placement, move, rotation, resize, elevation change, duplicate,
   mirror, lock, unlock or deletion, **When** I undo once, **Then** exactly that action is
   reverted in 2D, in 3D and in the next MCP read. A multi-selection edited as one action
   from 010 is reverted in one step.

---

### User Story 3 - Hang items on walls and ceilings (Priority: P1)

As someone planning a kitchen, I want wall cabinets to sit against their wall and follow it
when I adjust the walls, and I want ceiling lights to hang from the ceiling, so I do not
have to reposition them by hand after every wall edit.

**Why this priority**: Wall and ceiling items that drift away from their support after a
wall edit would make every structural change costly for the user.

**Independent Test**: Place a wall cabinet against a wall and a pendant light in the same
room. Move the wall by 20 cm, change the level height, and check both items in 2D and 3D.
Undo both edits.

**Acceptance Scenarios**:

1. **Given** a wall item being placed, **When** I bring it near a wall, **Then** its back
   snaps against the nearest wall face, it faces away from that face, and I can slide it
   along the face.
2. **Given** a wall cabinet placed against a wall, **When** the wall is moved 20 cm,
   **Then** the cabinet moves with the wall and stays against its face at the same offset
   along the wall. **When** the wall's thickness changes, **Then** the cabinet stays
   against the face that moved.
3. **Given** a wall item on a wall that is then split by a new partition (003), **When**
   the split is committed, **Then** the item keeps its position and follows the segment
   that contains its centre.
4. **Given** a room on a level with a 250 cm height, **When** I place a 60 cm tall pendant
   light, **Then** it hangs from the ceiling with its base at 190 cm. **When** the level
   height changes to 270 cm, **Then** its base moves to 210 cm.
5. **Given** a floor item, **When** it is placed, **Then** it rests on the floor of the active
   level unless I set an elevation.
6. **Given** a wall that hosts wall items, **When** I request its deletion, **Then** the
   confirmation from 003 lists those items. Confirming keeps them at their current
   positions as detached wall items with a "no host wall" warning until I place each one
   against a wall again.
7. **Given** a wall item, **When** I release it where no wall face is within reach,
   **Then** the editor explains that a wall is required and the plan is unchanged.

---

### User Story 4 - Use placement aids while arranging (Priority: P2)

As someone arranging furniture, I want items to snap to walls and to each other, to see
the live distances to the walls, and to be warned when an item overlaps something, so I can
place items precisely and keep the walkways and door swings clear.

**Why this priority**: Aids make precise placement fast. Warnings help users avoid mistakes
without preventing tentative layouts.

**Independent Test**: Drag a table in a room and read the distances to the walls. Snap a
sofa against a wall and align a side table with its edge. Place a wardrobe inside a door
swing and check that both are flagged while the placement is kept.

**Acceptance Scenarios**:

1. **Given** a table being dragged in a room, **When** it moves, **Then** live distances
   from the table to the nearest walls on each axis are displayed and updated.
2. **Given** a selected item, **When** I click one of its distances to a wall and type a
   value, **Then** the item moves so that the distance matches the typed value.
3. **Given** snapping on, **When** I drag a sofa near a wall face, another item's edge or an
   alignment guide, **Then** the active snap target is identified before release and
   releasing places the item on it. With snapping off, the item follows the pointer.
4. **Given** a wardrobe placed inside a door's swing arc (011), **When** I release it,
   **Then** both elements are flagged with a clearance warning and the placement is kept.
5. **Given** an item overlapping a wall or another item, **When** I release it, **Then** the
   overlapping elements are flagged with a non-blocking warning. The warning clears as soon
   as the overlap is removed.

---

### User Story 5 - Model missing items with parametric shapes (Priority: P2)

As someone whose furniture is not in the catalog, I want to create boxes, cylinders and
worktop runs at any size with a material, so I can represent built-in or custom pieces.

**Why this priority**: An open catalog will never cover everything. Parametric shapes fill
the gaps without requiring a modelling tool.

**Independent Test**: Create a 120 × 40 × 200 cm box, a cylinder, and a 320 cm worktop run
along two walls in an L. Change their dimensions and materials, then save and reopen.

**Acceptance Scenarios**:

1. **Given** the parametric shapes category, **When** I place a box and set it to 120 ×
   40 × 200 cm with a wood material, **Then** a box of those dimensions appears in 2D and 3D
   with that material.
2. **Given** a placed cylinder, **When** I change its diameter or height, **Then** both views
   update and the change is one undoable edit.
3. **Given** a kitchen corner, **When** I draw a worktop run of 320 cm along two walls in an
   L, **Then** a continuous worktop of that length and the default depth is created along
   both walls, joined at the corner without overlap.
4. **Given** a worktop run, **When** one of its walls moves, **Then** the run follows the
   wall faces like a wall item. A run drawn beyond the end of its wall face is rejected with
   a reason.

---

### User Story 6 - Check accessibility clearances (Priority: P2)

As someone adapting a home for a wheelchair user, I want to place a 150 cm turning circle
and clearance rectangles and see immediately where they conflict with walls or furniture,
and I want an assistant to review the whole plan for me.

**Why this priority**: Accessibility checks are hard to do by eye. Explicit symbols and a
conflict list make a plan reviewable by people and by agents.

**Independent Test**: In a reference bathroom, place a turning circle that intersects the
bathtub, check the highlight and the conflict list, move the bathtub away, and run the MCP
accessibility review prompt.

**Acceptance Scenarios**:

1. **Given** the accessibility symbols category, **When** I open it, **Then** it contains a
   150 cm turning circle and wheelchair clearance rectangles.
2. **Given** a bathroom, **When** I place a 150 cm turning circle that intersects the
   bathtub, **Then** the circle is highlighted as conflicting and its conflict lists the
   bathtub.
3. **Given** a conflicting circle, **When** I move the bathtub out of the circle, **Then**
   the conflict clears without any action on the circle.
4. **Given** a circle that only touches a wall face, **When** the conflict check runs,
   **Then** no conflict is reported. Only an overlap with a positive area is a conflict.
5. **Given** an MCP client, **When** it uses the accessibility review prompt, **Then** the
   review lists every accessibility symbol with its conflicts, including the bathtub
   conflict, and can propose fixes as a batch for dry-run.

---

### User Story 7 - Bring my own models and packs (Priority: P3)

As someone with my own 3D models or a community pack, I want to import them into the
catalog and use them like default assets. When I open a project whose pack is not installed,
I want it to open anyway with placeholders.

**Why this priority**: Packs and imports extend the catalog beyond the default set. Missing
assets must never block opening a project.

**Independent Test**: Import a GLB model with a name, category, dimensions, placement type
and license. Add a pack from a zip file. Open a project that references an uninstalled
pack, check the placeholders, then install the pack.

**Acceptance Scenarios**:

1. **Given** a local GLB or self-contained glTF file, **When** I import it and enter a name,
   category, dimensions, placement type and license, **Then** it appears in that category
   in a local pack and can be placed and rendered offline. The dimensions default to the
   model's measured size, and entering other values scales the model to them.
2. **Given** a file that is not a valid glTF model or contains no geometry, **When** I
   import it, **Then** the import is rejected with a reason and the catalog is unchanged.
3. **Given** a pack folder or zip with a valid manifest, **When** I add it, **Then** its
   assets appear in their categories with their license and attribution. A manifest that
   is invalid, or an asset without a license, author and source, is rejected with a reason
   that names the asset, and nothing from that pack is installed.
4. **Given** a project that references an asset from an uninstalled pack, **When** I open
   it, **Then** the item appears as a placeholder box of the saved dimensions with a
   missing-asset marker, and the project opens normally.
5. **Given** an open project with placeholders, **When** I install the missing pack,
   **Then** the placeholders show their models with their saved dimensions, without a
   project edit.
6. **Given** a project that uses one of my imported models, **When** I save it and open it
   on another machine without my local pack, **Then** the model is shown, because it is
   stored inside the project.

---

### User Story 8 - Furnish a room through MCP (Priority: P2)

As someone working with an assistant, I want it to search the catalog and furnish a room
from a list of items with placement hints in one atomic edit, preview it first, check the
result as an image, and let me undo the whole edit in the editor.

**Why this priority**: Furnishing a room is one of the intent-level tasks that makes the
MCP interface useful beyond element-level edits.

**Independent Test**: With networking disabled, authorize a local client for the reference
living room. Search for sofas, dry-run a "furnish room" call with five items, commit it,
take a 2D snapshot, then undo once in the editor.

**Acceptance Scenarios**:

1. **Given** a client with read access, **When** it searches the catalog for "sofa" with a
   maximum width of 220 cm, **Then** it receives the same results as the editor search, each
   with its identifier, name, category, default dimensions, bounds, placement type, license
   and attribution. Dimensions use the canonical length unit, which the result states.
2. **Given** a client with edit access, **When** it calls the furnish room tool with five
   catalog items and hints such as "against the longest wall", "centred on a wall", "in a
   corner", "facing an element" or "at a distance from a wall", **Then** all five items
   are placed as one edit, the result lists their identifiers, and the editor identifies
   the edit as coming from that client.
3. **Given** the same call with `dryRun`, **When** the client sends it, **Then** it receives
   the planned items, their positions and any placement warnings, and the project revision
   is unchanged.
4. **Given** a call where one item cannot be placed, **When** the client sends it, **Then**
   the call is rejected with the index of the failing item and the reason, and no item is
   placed.
5. **Given** an accepted furnish room call, **When** I undo once in the editor, **Then** all
   five items disappear and the next MCP read no longer contains them.
6. **Given** a client with edit access, **When** it moves, rotates, resizes, mirrors, locks or
   deletes an item through `archi_apply`, **Then** the same validation as in the editor
   applies. Exact values are used as given, since snapping only applies to pointer gestures.
7. **Given** a client with a read-only grant, **When** it calls the furnish room tool,
   **Then** the call is rejected with an access-denied error and the project is unchanged.
8. **Given** a furnished room, **When** the client requests a 2D snapshot of the room,
   **Then** it receives an image that shows the items at the current revision.

### Edge Cases

- An item can be placed outside every room, for example garden furniture. MCP reads then
  report it with no containing room. An item that straddles two rooms belongs to the room
  that contains its centre.
- An item cannot be placed or resized larger than its asset bounds. A ceiling item taller
  than the level height is rejected. A level height change that would push a ceiling item
  below the floor is rejected with a reason naming the item.
- A wall item cannot be freely rotated: its orientation comes from its wall face. Mirror
  flips it in place against the same face.
- Placement, moves and deletions of items stay available while the structure lock from 010
  is on. Locking an item prevents moves, rotations and resizes, but not deletion of its
  level, which follows the level deletion confirmation from 013.
- A placeholder keeps its asset reference, saved dimensions, position, rotation, elevation,
  mirror and lock state. It can be moved, rotated and deleted. It cannot be resized until
  its asset is available again, because its bounds are unknown.
- An installed pack whose asset version differs from the saved one keeps the item's saved
  dimensions. If the saved dimensions fall outside the new bounds, the item is flagged and
  keeps them until the user changes them.
- Two packs can use the same asset identifier without conflict, because references include
  the pack. Adding a pack whose identifier is already installed asks whether to replace it.
- An accessibility symbol overlapping a door swing arc is not a conflict, but the swing
  clearance warning from 011 still applies to the door.
- With networking disabled, browsing, search, placement, imports, packs, 3D rendering,
  saving, reopening, export and the local MCP tools all work. No thumbnail, model or license
  text is fetched from a remote service.
- If the editor changes or deletes an item that an MCP batch targets, the stale-revision
  rule from 007 rejects the batch and keeps the editor change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The catalog MUST organize assets into the room categories kitchen, bathroom,
  bedroom, dressing room, children's room and office, and the type categories furniture,
  decoration and lighting, appliances and multimedia, heating and electrical, garden,
  people, parametric shapes and accessibility symbols. Each asset MUST belong to at least
  one category and can belong to both a room category and a type category.
- **FR-002**: Each asset MUST carry an identifier, a display name, its categories and tags,
  its default dimensions, whether it is resizable and within which bounds, its placement
  type (floor, wall, ceiling or opening in a wall), a thumbnail, a 2D symbol, a 3D model,
  and its license, author and source.
- **FR-003**: Users and MCP clients MUST be able to search the catalog by name, category,
  tag and maximum width, depth and height. The editor search and the MCP search MUST return
  the same assets for the same criteria.
- **FR-004**: The default catalog MUST ship with the application, MUST work without network
  access, and MUST contain only assets under licenses that allow redistribution with an
  open-source project. The editor MUST show each asset's license and attribution.
- **FR-005**: Users MUST be able to add catalog packs from a folder or zip file, and to
  import their own models in glTF format with a name, category, dimensions, placement type
  and license. Imports MUST create or extend a local pack. Invalid packs, invalid models
  and assets without license information MUST be rejected with a reason and leave the
  catalog unchanged.
- **FR-006**: A project MUST reference assets by stable identifiers that include the pack,
  the asset and its version, together with the item's dimensions. Opening a project whose
  assets are missing MUST show placeholders of the saved dimensions with a missing-asset
  marker instead of failing. Imported models used by a project MUST be stored inside the
  project so that it opens on another machine.
- **FR-007**: Users MUST be able to place an asset by dragging it onto the plan, or by
  selecting it and clicking in the plan. The preview MUST show the item at its default
  dimensions before release.
- **FR-008**: Users MUST be able to move, rotate, resize within the asset's bounds, set the
  elevation, duplicate, mirror, lock, unlock and delete items, from the element toolbar and
  property panel of 010 and through MCP. Rotation MUST move in 15 degree steps while
  snapping is on and be free while it is off. The angle MUST be displayed while rotating.
- **FR-009**: Floor items MUST rest on the floor at their elevation. Wall items MUST snap
  with their back against the nearest wall face and follow that face when the wall moves,
  changes thickness or is split. Ceiling items MUST hang from the ceiling at the level
  height minus their height, and follow level height changes.
- **FR-010**: Deleting a wall that hosts wall items MUST list those items in the deletion
  confirmation and keep them in place as detached items with a warning.
- **FR-011**: While an item is dragged with snapping on, the editor MUST snap it to wall
  faces, to other items' edges and to alignment guides, and identify the active target
  before release. The editor MUST show the live distances from the item to the nearest
  walls on each axis, and let users type a distance to reposition a selected item.
- **FR-012**: The editor MUST warn, without blocking the edit, when an item overlaps a wall,
  another item or an opening's swing arc. Warnings MUST be visible in 2D, MUST update after
  every accepted edit, and MUST be reported by MCP reads and dry runs.
- **FR-013**: The catalog MUST include parametric boxes, cylinders and worktop runs with
  free dimensions and a material. A worktop run MUST follow one or more connected wall
  faces as one continuous element, with its length measured along its back edge.
- **FR-014**: Accessibility symbols MUST include a 150 cm turning circle and wheelchair
  clearance rectangles. A symbol MUST be reported as conflicting, and highlighted in 2D,
  whenever it intersects a wall or an item. Conflicts MUST list the intersecting elements
  and update after every accepted edit.
- **FR-015**: Each item edit, including each placement, transform, duplicate, mirror, lock
  change and deletion, MUST be one named command with the same validation from the editor
  and MCP, and MUST be one undoable edit. Multi-selection actions and intent tools MUST be
  one undoable edit.
- **FR-016**: The MCP server MUST provide a catalog search read tool, expose the catalog and
  its categories as a resource, and provide the furnish room intent tool. The furnish room
  tool MUST take a room, a list of catalog items and placement hints, apply them as one
  atomic batch with dry-run support, and return the created item identifiers.
- **FR-017**: MCP level and element reads MUST report each item's asset reference, missing
  status, dimensions, position, rotation, elevation, mirror and lock state, host wall, and
  current warnings, and each accessibility symbol's conflicts. The accessibility review
  prompt from 007 MUST use these reads.
- **FR-018**: The 2D view MUST show each item's symbol at its footprint, its selection and
  warning state, and accessibility symbols with their conflict state. The 3D view MUST show
  each item's model, or its placeholder, at true scale, elevation and orientation.
  Accessibility symbols MUST appear in 3D only as flat floor markings. The furniture layer
  toggle in the right view menu from 012 MUST hide items and accessibility symbols.
- **FR-019**: Saving and reopening MUST restore every item, parametric shape and
  accessibility symbol with its asset reference, dimensions, position, rotation, elevation,
  mirror, lock state and host. Furniture from earlier projects MUST migrate to items with
  their dimensions, positions and rotations preserved, following the format migration of
  013.
- **FR-020**: The structured export MUST include each item with its asset reference,
  dimensions, position, rotation, elevation, mirror state and placement type, plus the
  license and attribution of every referenced asset.

### Key Entities *(include if feature involves data)*

- **Catalog pack**: A named, versioned set of assets with a manifest, models, thumbnails,
  categories and licensing. The default pack ships with the application. User imports go
  into a local pack.
- **Asset**: A catalog entry with identifier, name, categories, tags, default dimensions,
  resize bounds, placement type, 2D symbol, 3D model, license, author and source.
- **Asset reference**: The pack, asset and version an item uses, stored with the item's
  dimensions so that a placeholder can be shown when the asset is missing.
- **Item**: A placed asset on a level with position, rotation, dimensions, elevation, mirror
  state, lock state and, for wall items, a host wall face and offset.
- **Parametric shape**: A box, cylinder or worktop run with free dimensions and a material.
- **Accessibility symbol**: A turning circle or clearance rectangle with its conflict state
  and the list of intersecting elements.
- **Placement warning**: A non-blocking overlap or clearance finding that names the
  elements involved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With networking disabled, 100% of default catalog assets can be browsed,
  placed and rendered in 3D. An automated catalog check finds zero default assets without
  a license, author and source, and zero under a license that does not allow
  redistribution.
- **SC-002**: In the reference catalog fixture, the search for "sofa" with a maximum width
  of 220 cm returns exactly the sofas whose default width is 220 cm or less, with no
  omission, from both the editor and MCP.
- **SC-003**: In a usability check with at least five first-time users, at least four find
  and place a sofa no wider than 220 cm against a wall, rotate a bed by 90 degrees and lock
  it, without assistance, within 3 minutes.
- **SC-004**: In the reference kitchen, a wall cabinet stays against its wall face with no
  gap after the wall moves 20 cm and after its thickness changes. One undo per edit
  restores the previous positions.
- **SC-005**: In the reference bathroom, a 150 cm turning circle that intersects the bathtub
  is reported as conflicting in 2D and in the MCP accessibility review, both naming the
  bathtub. After the bathtub moves clear of the circle, both report zero conflicts.
- **SC-006**: A furnish room call with five items in the reference living room creates five
  items in one revision and one undo step. Its dry run and a rejected call each leave the
  revision unchanged. After saving and reopening, all five items keep their asset
  references, dimensions, positions, rotations and elevations to the displayed precision.
- **SC-007**: A reference project with three items from an uninstalled pack opens without
  error and shows three placeholders of the saved dimensions. Installing the pack shows
  the three models with unchanged dimensions and positions.
- **SC-008**: A worktop run drawn as 200 cm and 120 cm along two walls in an L reports a
  total length of 320 cm and the default depth, and the 3D view shows one continuous
  worktop with no overlap at the corner.

## Assumptions

- The default pack uses only CC0 sources, as decided in design D7, which satisfies the
  redistribution rule without attribution obligations. The exact packs and the maximum
  download size are decided during planning and affect packaging only.
- Default parametric worktops are 60 cm deep and 4 cm thick, with their top 90 cm above
  the floor. The default wheelchair clearance rectangle is 80 × 130 cm. Users can change
  these values on each placed element.
- Snapping, alignment guides and 15 degree steps apply to pointer gestures in 2D and to
  moves in 3D (012). Typed values and MCP inputs are applied exactly.
- Catalog assets declared as openings are placed and edited under the openings rules of
  011. This feature covers floor, wall and ceiling items.
- Item counts in the bill of quantities and the glTF export of items are delivered by
  feature 018. Materials on parametric shapes use the material families of 015 once
  available, and a generic colour before then.
- Prices, retailer links and photorealistic rendering are out of scope.
