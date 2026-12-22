# Feature Specification: Surfaces and Materials

**Feature Branch**: `015-surfaces-and-materials`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `surfaces-and-materials` capability of OpenSpec change
`mcp-first-plan-editor`: material families applied to individual faces, whole rooms,
facades and roofs, decorative zones, tile and board layouts, and a material eyedropper.
This feature builds on the rooms of 009, the catalog packs of 014 and the command layer
and MCP tools of 007.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Paint or paper one wall face (Priority: P1)

As someone redecorating a room, I want to pick a paint colour or a wallpaper and apply it
to one wall face, without changing the other side of the same wall, so I can try an accent
wall and see it in 3D.

**Why this priority**: Applying a material to a single face is the smallest useful
decoration step, and every other way of applying materials builds on addressable faces.

**Independent Test**: Pick a paint colour, apply it to the inside face of one wall, apply
a wallpaper to the opposite face of the same wall from the next room, then inspect both
faces in 3D, save, reopen and undo.

**Acceptance Scenarios**:

1. **Given** the Decorate catalog in the left menu, **When** I pick a paint colour from the
   Colors family, **Then** the colour is ready to apply and its name and code are shown.
2. **Given** a selected paint colour, **When** I click the inside face of a wall in 2D or
   in 3D, **Then** only that face shows the paint in 3D and its 2D face band takes the
   paint's colour.
3. **Given** a wall between two rooms, **When** I apply wallpaper to its face in one room,
   **Then** only that face shows the wallpaper in 3D, and the other face of the same wall
   keeps its previous material.
4. **Given** the Colors family, **When** I enter a custom colour code, **Then** a custom
   paint with that colour is created in the project and can be applied like any other
   paint.
5. **Given** an accepted application, **When** I undo once, **Then** the face returns to
   its previous material in 2D, in 3D and in the next MCP read.

---

### User Story 2 - Decorate a whole room at once (Priority: P1)

As someone choosing a colour scheme, I want to select a room and apply a material to all
its wall faces, its floor or its ceiling in one action, so I do not have to click each
face.

**Why this priority**: Room-level decoration is the most common task and the basis of
the "apply room materials" MCP intent tool.

**Independent Test**: Select a rectangular room with one door, apply a paint to all its
inside wall faces, oak parquet to its floor and white paint to its ceiling, check the
neighbouring room in 3D, then undo each action.

**Acceptance Scenarios**:

1. **Given** a selected room, **When** I apply a paint to all its inside faces, **Then**
   every wall and partition face that bounds the room shows the paint in 3D, the faces
   of neighbouring rooms are unchanged, and the change is one undoable edit.
2. **Given** a selected room, **When** I apply oak parquet to its floor, **Then** only that
   room's floor shows the parquet in 2D and 3D.
3. **Given** a selected room, **When** I apply a material to its ceiling, **Then** the
   ceiling shows it in 3D and the 2D plan is unchanged.
4. **Given** a room bounded on one side by an invisible separation (009), **When** I apply
   a material to all its inside faces, **Then** the separation receives no material and
   the open side stays open in 3D.
5. **Given** a room whose faces were painted with the room action, **When** a new
   partition later splits the room, **Then** existing faces keep their materials, both
   resulting rooms keep the floor and ceiling materials, and the new partition's faces
   take the default wall material.

---

### User Story 3 - Lay tiles and boards in a pattern (Priority: P2)

As someone choosing a floor, I want to set the tile or board size, the laying pattern,
the joint width, the rotation and the starting point, so the 3D view shows a realistic
layout and I can plan where the cuts fall.

**Why this priority**: The layout of tiles and boards changes the appearance of a room
and the amount of material to buy.

**Independent Test**: Apply wood flooring to a 400 × 500 cm floor, set a herringbone
pattern with 7 × 35 cm boards, change the joint, rotation and start offset, and compare
the 2D fill with the 3D floor.

**Acceptance Scenarios**:

1. **Given** a floor with a wood flooring material, **When** I set herringbone with 7 ×
   35 cm boards, **Then** the 3D floor shows a herringbone pattern of those board
   dimensions and the 2D fill shows the same pattern.
2. **Given** a tiled material, **When** I choose straight, offset, herringbone or diagonal,
   **Then** the pattern updates in 2D and 3D. For offset, I can set the offset as a
   fraction of the unit length, half by default.
3. **Given** a tiled floor, **When** I set a 3 mm joint, a 15 degree rotation and a start
   offset of 20 cm on each axis, **Then** the joints, the rotated layout and its origin
   appear at those values in 3D.
4. **Given** a layout parameter outside its bounds, such as a zero board width or a
   negative joint, **When** I enter it, **Then** the change is rejected with the allowed
   range and the layout is unchanged.
5. **Given** a tiled wall face, **When** I apply the same layout tools to it, **Then** the
   pattern is laid on the vertical face with its start offset measured from the face's
   lower reference corner.

---

### User Story 4 - Add decorative zones on a face (Priority: P2)

As someone designing a kitchen or a hallway, I want to add a tiled splashback, a wainscot
band or a floor inlay as a zone with its own material, while the rest of the face keeps
its material.

**Why this priority**: Zones express common finishes that cover only part of a face and
that a whole-face material cannot represent.

**Independent Test**: Draw a 60 cm high splashback zone above a worktop on a painted
kitchen wall face, apply tiles to it, then add a wainscot band on a hallway wall and a
rectangular inlay on a floor. Move the kitchen wall and check that the zone follows.

**Acceptance Scenarios**:

1. **Given** a painted kitchen wall face, **When** I draw a zone 60 cm high above the
   worktop and apply tiles to it, **Then** tiles appear only in that zone in 3D, and the
   rest of the face keeps its paint.
2. **Given** a hallway wall face, **When** I add a rectangular band from the floor to 90 cm
   along the full face width, **Then** the band shows its own material and follows the
   face when the wall is lengthened.
3. **Given** a room floor, **When** I draw a polygonal inlay zone and apply a stone
   material, **Then** the inlay overrides the floor material inside the polygon in 2D and
   3D.
4. **Given** a zone on a face that is then shortened so the zone extends past the face,
   **When** the wall edit is accepted, **Then** the zone is clipped to the face and flagged
   with a non-blocking warning. Lengthening the face again shows the full zone.
5. **Given** two overlapping zones on the same face, **When** they are displayed, **Then**
   the later zone covers the earlier one, and I can change their order.

---

### User Story 5 - Copy a material with the eyedropper (Priority: P3)

As someone harmonizing rooms, I want to sample the material of any face and apply it to
other faces with its layout, so I can reuse a finish without searching the catalog again.

**Why this priority**: The eyedropper speeds up decoration but is not required to apply
materials.

**Independent Test**: Sample the living room floor with the eyedropper, click the hallway
floor and a bedroom floor, then undo the last application only.

**Acceptance Scenarios**:

1. **Given** the eyedropper, **When** I sample the living room floor and click the hallway
   floor, **Then** the hallway floor receives the same material and layout parameters.
2. **Given** an active eyedropper with a sampled material, **When** I click several faces,
   **Then** each click is one undoable edit, and the eyedropper stays active until I press
   Escape or choose another tool.
3. **Given** a zone, **When** I sample inside it, **Then** the zone's material and layout
   are sampled rather than the face material underneath.
4. **Given** a sample, **When** I take it, **Then** the project revision and undo history
   are unchanged.

---

### User Story 6 - Finish facades, roofs and outdoor ground (Priority: P3)

As someone planning a renovation, I want to apply facade finishes or brick cladding to
the outside of the house, roof coverings to roof faces, and outdoor ground materials, so
the 3D view shows the exterior as planned.

**Why this priority**: Exterior finishes complete the 3D view but matter less to most
interior projects.

**Independent Test**: Apply a render finish to one exterior face, then brick cladding to
the whole facade of the ground floor, and, in a project with a roof (016), apply a tile
covering to one roof face.

**Acceptance Scenarios**:

1. **Given** an outer wall, **When** I apply a facade finish to its exterior face, **Then**
   only that exterior face changes in 3D and the inside face keeps its material.
2. **Given** a level, **When** I apply brick cladding to its whole facade, **Then** every
   exterior face of the level's outer walls shows the cladding as one undoable edit.
3. **Given** a project with a roof, **When** I apply a roof covering to one roof face,
   **Then** only that face shows the covering, and the other faces keep theirs.
4. **Given** a room used as a covered terrace, **When** I apply an outdoor ground material
   to its floor, **Then** the floor shows that material in 2D and 3D.

---

### User Story 7 - Apply room materials through MCP (Priority: P2)

As someone working with an assistant, I want it to read the faces of a room and their
materials, and to apply a material scheme to a room in one atomic edit, so that I can ask
for "a white ceiling, light grey walls and oak floor" and undo it in one step.

**Why this priority**: "Apply room materials" is one of the intent-level tasks that makes
MCP useful for decoration.

**Independent Test**: With networking disabled, authorize a local client for the reference
room. Search the catalog for paint and flooring materials, dry-run the apply room
materials tool, commit it, take a 3D snapshot through the connected editor, then undo
once in the editor.

**Acceptance Scenarios**:

1. **Given** a client with read access, **When** it reads a room, **Then** it receives each
   face of the room with its identifier, kind (wall side, floor or ceiling), area, current
   material, layout parameters and zones.
2. **Given** a client with read access, **When** it searches the catalog with a material
   family filter, **Then** it receives materials with their identifiers, names, codes,
   unit dimensions, default patterns, licenses and attributions.
3. **Given** a client with edit access, **When** it calls the apply room materials tool
   with a wall material, a floor material with a herringbone layout and a ceiling
   material, **Then** every face of the room is updated as one edit, the result lists the
   changed face identifiers, and the editor identifies the edit as coming from that client.
4. **Given** the same call with `dryRun`, **When** the client sends it, **Then** it
   receives the faces that would change and the project revision is unchanged.
5. **Given** an unknown material identifier or an invalid layout, **When** the client calls
   the tool, **Then** the call is rejected with the reason and no face changes.
6. **Given** a client with a read-only grant or a grant limited to other capabilities,
   **When** it calls the tool, **Then** the call is rejected with an access-denied error
   and the project is unchanged.
7. **Given** an accepted call, **When** I undo once in the editor, **Then** every face of
   the room returns to its previous material and the next MCP read reflects it.

### Edge Cases

- When a wall is split (003), both segments keep the materials of their faces. A zone
  that crosses the split point is split into two zones with the same material, so the
  appearance does not change.
- Deleting a wall removes its face materials and zones. Undo restores them.
- When two rooms merge because a partition is deleted, the merged room keeps the floor
  and ceiling materials of the room whose identity continues under 009.
- An opening placed over a zone or a patterned face cuts through it. The zone keeps its
  definition, and its material does not cover the opening.
- A tile or board larger than its face is allowed. The pattern is clipped to the face.
- A material from an uninstalled pack is shown as a neutral placeholder with a
  missing-material marker and keeps its reference, as for missing assets in 014.
- Invisible separations have no faces and cannot receive a material.
- A ceiling under a sloped roof (016) follows the roof underside and keeps its material.
- With networking disabled, the material catalog, application, zones, layouts, the
  eyedropper, saving, reopening, export and the local MCP tools all work. No texture is
  fetched from a remote service.
- If the user changes a face while an MCP batch targets it, the stale-revision rule from
  007 rejects the batch and keeps the user's change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide these material families: paint colours, wallpapers,
  tiles, wood flooring, brick and stone cladding, facade finishes, generic materials,
  outdoor ground and roof coverings. Each material MUST have a name, a family, a 3D
  appearance, a 2D fill, and the license, author and source of its pack (014). Paints
  MUST have a colour code. Tiles and boards MUST have unit dimensions and a default
  laying pattern.
- **FR-002**: Users MUST be able to create a custom paint from a colour code. Custom paints
  MUST be stored in the project.
- **FR-003**: Every wall and partition side, room floor, room ceiling, exterior facade
  face and roof face MUST be an independently addressable face with a stable identifier.
  The two sides of a wall MUST be distinct faces.
- **FR-004**: Users MUST be able to apply a material to one face, to all inside wall faces
  of a room, to a room's floor, to a room's ceiling, to one exterior face or the whole
  facade of a level, and to a roof face. Each application MUST change only the targeted
  faces and be one undoable edit.
- **FR-005**: Users MUST be able to define a decorative zone on a face as a rectangle or a
  polygon with its own material and layout. Inside the zone, its material MUST override
  the face material. Zones on wall faces MUST be positioned relative to the face and
  follow it when the wall moves or changes length. Zones MUST keep their stacking order,
  which users can change.
- **FR-006**: A zone that no longer fits its face after an accepted edit MUST be clipped
  to the face and flagged with a non-blocking warning, and MUST keep its definition.
- **FR-007**: For tiled and board materials, users MUST be able to set the unit
  dimensions, the pattern (straight, offset, herringbone or diagonal), the offset
  fraction for the offset pattern, the joint width, the rotation and the start offset.
  Values outside their bounds MUST be rejected with the allowed range.
- **FR-008**: Users MUST be able to sample the material and layout of any face or zone
  with an eyedropper and apply them to other faces. Sampling MUST NOT change the project
  or its history. Each application MUST be one undoable edit.
- **FR-009**: Users MUST be able to apply materials and use the eyedropper in 2D and in
  3D (012). Both views MUST use the same commands.
- **FR-010**: The 2D view MUST show floor materials as the room fill, including patterns
  and floor zones, and wall face materials as a thin band along each face in the
  material's colour. The 3D view MUST show every face with its material, zones and layout
  at true scale.
- **FR-011**: Faces created by a new wall, partition or split room MUST follow the edge
  cases above: split segments and continuing rooms keep their materials, new faces take
  the default material.
- **FR-012**: Each material application, zone creation, zone edit, zone deletion, zone
  reorder and layout change MUST be a named command with the same validation from the
  editor and MCP. Rejected commands MUST leave the project unchanged.
- **FR-013**: The MCP server MUST provide the apply room materials intent tool. It MUST
  take a room and any combination of wall, floor and ceiling materials with layouts,
  apply them as one atomic batch with dry-run support, and return the changed face
  identifiers.
- **FR-014**: MCP reads MUST report each face's identifier, kind, area, material, layout
  and zones, and the catalog search of 014 MUST support a material family filter.
- **FR-015**: Saving and reopening MUST restore every face material, custom paint, zone
  and layout. Projects saved before this feature MUST reopen with default materials on
  every face.
- **FR-016**: The structured export MUST include each face's material reference, layout
  and zones, the custom paints, and the license and attribution of every referenced
  material.
- **FR-017**: Users MUST be able to reset a face or a zone to the default material, as one
  undoable edit.

### Key Entities *(include if feature involves data)*

- **Material**: A catalog entry in a family, with name, colour code for paints, 3D
  appearance, 2D fill, unit dimensions and default pattern for tiles and boards, and
  licensing.
- **Face**: An addressable surface (wall or partition side, floor, ceiling, exterior
  facade face or roof face) with a material assignment.
- **Material assignment**: The material of a face or zone together with its layout.
- **Layout**: Pattern, unit dimensions, offset fraction, joint width, rotation and start
  offset.
- **Decorative zone**: A rectangle or polygon on a face, with its own material assignment
  and a stacking order.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the reference two-room plan, wallpaper applied to one face of the shared
  wall appears on exactly one face in 3D. The opposite face keeps its material in 3D,
  after reopening and in the MCP read.
- **SC-002**: In the reference 400 × 500 cm room with one door, the room action changes
  exactly its four inside wall faces in one revision and one undo step. The apply room
  materials dry run lists the same four wall faces plus the floor and ceiling, and leaves
  the revision unchanged.
- **SC-003**: A herringbone layout with 7 × 35 cm boards on the reference floor shows
  boards of those dimensions in 3D to within 1 mm, and the reopened project restores the
  pattern, joint, rotation and start offset exactly.
- **SC-004**: A 60 cm high splashback zone on the reference kitchen face shows tiles only
  inside the zone, and the rest of the face keeps its paint. After the wall moves 20 cm,
  the zone keeps the same position relative to the face.
- **SC-005**: In a usability check with at least five first-time users, at least four
  paint one wall face, tile a floor in an offset pattern and copy that floor to another
  room with the eyedropper, without assistance, within 4 minutes.
- **SC-006**: With networking disabled, every default material can be applied and
  rendered in 3D. The MCP verification records one accepted apply room materials call
  visible in the editor and undone in one step, and one rejected call with zero face
  changes.

## Assumptions

- Materials are distributed as catalog packs (014). The default pack uses CC0 textures,
  as decided in design D7.
- Paint codes are Archi's own identifiers and colour values. Codes of proprietary colour
  systems are included only where their license allows redistribution.
- Roof faces exist once roofs are delivered (016). Outdoor ground applies to room floors
  now, and to outdoor zones once feature 019 delivers them.
- Material areas and tile or board counts are computed in the bill of quantities (018),
  using the faces, zones and layouts defined here. The glTF export of materials is part
  of 018.
- Faces of structural elements such as columns and boxings (016) are addressable faces
  once those elements exist.
- Physical properties of materials, such as thermal or acoustic values, and photorealistic
  rendering are out of scope.
