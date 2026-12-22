# Feature Specification: Parametric Openings

**Feature Branch**: `011-parametric-openings`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `openings` capability of OpenSpec change `mcp-first-plan-editor`:
typed, parametric wall-hosted openings that users and agents specify by family, type, and
parameters. Extends the door and window model of 001 and the split and deletion rules of 003.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose an opening type and set its parameters (Priority: P1)

As someone drawing my home, I want to pick the kind of door or window I actually have, such
as a two-leaf casement window, a round window, or a sliding bay window, and type its width,
height, and sill height from my measurements. I want the plan symbol and the 3D model to
match what I chose, so the plan reads like the real house.

**Why this priority**: The MVP only knows a generic door and a generic window. A plan is
only useful for renovation or furnishing if its openings have the right shape, size,
height, and way of opening.

**Independent Test**: In the Build catalog, place one opening of each family on the walls
of a reference room. Set a casement window to 3 leaves and a sill height of 100 cm, set a
door's hinge side and swing direction, then inspect both in 2D and 3D, save, and reopen.

**Acceptance Scenarios**:

1. **Given** the Build creation catalog, **When** I open the openings section, **Then** I
   see entrance doors, interior doors, bay windows, windows (fixed, casement, sliding,
   arched, round, oval, trapezoid, triangle), garage doors, glazed partitions, and plain
   openings, each with a preview of its shape.
2. **Given** a wall in the plan, **When** I place a round window on it, **Then** a round
   opening with the type's default diameter is cut through the wall in 3D, and its symbol
   appears in 2D at the placed position.
3. **Given** a selected casement window, **When** I set it to 3 leaves in its property
   panel, **Then** the 2D symbol and the 3D model both show three leaves.
4. **Given** a selected opening, **When** I open its properties, **Then** I can read and
   edit its width, height, sill height, offset along the host wall, and frame visibility,
   each with its unit and valid range, plus the parameters specific to its type.
5. **Given** a selected interior door, **When** I change its hinge side or swing direction,
   **Then** its swing arc moves to the chosen side and face of the wall in 2D, and the leaf
   opens toward that side in 3D.
6. **Given** a sliding window or sliding bay window, **When** I set its sliding direction,
   **Then** the 2D symbol shows which leaf slides and in which direction.
7. **Given** a 250 cm high wall, **When** I set an opening's sill height to 150 cm and its
   height to 120 cm, **Then** the change is rejected because the opening would exceed the
   wall height, and the opening keeps its previous values.
8. **Given** a casement window with 5 leaves, **When** I try to set 6 leaves, **Then** the
   field shows that the maximum is 5 and the window is unchanged.

---

### User Story 2 - Slide, re-host, and mirror an opening (Priority: P1)

As someone adjusting a layout, I want to slide a door along its wall, drag it onto another
wall, and flip which way it opens, without re-entering its size and type.

**Why this priority**: Opening positions change often during design. Re-entering every
parameter after a move would make the parametric model a burden instead of a help.

**Independent Test**: Drag an 83 cm interior door from one wall onto a perpendicular wall,
check that every parameter is preserved, mirror it, then undo both edits one at a time.

**Acceptance Scenarios**:

1. **Given** an opening type picked from the catalog, **When** I move the pointer over a
   wall, **Then** the opening attaches to the wall under the pointer and a live preview
   shows its distances to the nearest wall ends on both faces before I click.
2. **Given** a placed opening, **When** I drag it along its host wall, **Then** the offset
   previews update during the drag and the release commits the new offset as one edit.
3. **Given** a door on one wall, **When** I drag it onto a perpendicular wall, **Then** the
   door is re-hosted with its type and parameters preserved, and the offset previews
   update during the drag. Its depth follows the new host's thickness.
4. **Given** a door with its hinge on the left opening inward, **When** I use the mirror
   action from the element toolbar, **Then** I can flip the hinge side or the face it
   opens toward, and the 2D symbol and 3D model show the result.
5. **Given** a drag that would make the opening overlap another opening or cross a wall
   junction, **When** I release, **Then** the editor explains the conflict, names the
   other opening or junction, and keeps the opening at its previous host and position.
6. **Given** a host wall that splits because a partition joins it away from the opening,
   **When** the split is committed, **Then** the opening stays at the same place and is
   hosted by the segment that contains it, as in 003. A join through the opening is
   rejected with a reason before any part of the edit is applied.
7. **Given** any accepted placement, move, re-host, parameter change, mirror, or deletion,
   **When** I undo once, **Then** the opening returns to its exact previous host, position,
   type, and parameters, and redo reapplies the edit.

---

### User Story 3 - See when a door or casement cannot open freely (Priority: P2)

As someone furnishing a room, I want to see each door's and casement window's swing arc and
be warned when it hits a wall, another swing, or a piece of furniture, while keeping the
freedom to place things where I want.

**Why this priority**: Blocked doors are a frequent and costly layout mistake. A warning
that does not block lets the user decide, for example when a door will be reversed later.

**Independent Test**: Place a wardrobe inside a door's swing arc, then place a second door
whose swing overlaps the first. Check the warnings in 2D, in the property panel, and in an
MCP read, and confirm that every edit was kept.

**Acceptance Scenarios**:

1. **Given** doors and casement windows on the plan, **When** I view the 2D plan, **Then**
   each one shows its swing arc on the face it opens toward. Sliding, fixed, and plain
   types show no arc.
2. **Given** a door, **When** a wardrobe is placed inside its swing arc, **Then** both
   elements are flagged with a clearance warning, and the wardrobe placement is kept.
3. **Given** two doors whose swing arcs intersect, or a swing arc that meets a wall,
   **When** either is placed or moved, **Then** the affected elements are flagged and the
   warning names the other element.
4. **Given** a flagged door, **When** I mirror it so its arc no longer meets anything,
   **Then** the warning clears on both elements without any separate action.

---

### User Story 4 - Specify openings through MCP (Priority: P2)

As someone working with a local assistant, I want it to place and configure typed openings
with the same parameters and rules as the editor, check the result before committing, and
read back every opening's type and parameters.

**Why this priority**: The MCP-first goal requires that every editing capability be
reachable by agents. Agents often describe openings by intent ("a 90 cm casement window
centred on the north wall") rather than by pointer position.

**Independent Test**: With networking disabled and an edit grant, dry-run an `archi_apply`
batch that places a 3-leaf casement window and a sliding bay window, commit it, ask for a
window centred on another wall through the opening intent tool, read the openings, request
a 2D snapshot, and undo the batch in the editor.

**Acceptance Scenarios**:

1. **Given** an authorized client, **When** it lists the available commands, **Then** the
   opening commands state every family and type, each parameter with its unit and valid
   range, and the rules for overlap, junctions, and wall height.
2. **Given** an `archi_apply` batch that places two openings with `dryRun`, **When** the
   client sends it, **Then** the result lists the openings that would be created and any
   clearance warnings, and the project revision is unchanged.
3. **Given** the same batch without `dryRun`, **When** the client commits it, **Then** both
   openings appear in 2D and 3D as one edit identified as coming from that client, and one
   undo in the editor removes both.
4. **Given** a request for a 90 cm casement window centred on a given wall, **When** the
   client calls the opening intent tool, **Then** the window is placed with equal distances
   to both inside wall ends, or the call is rejected with the reason it does not fit.
5. **Given** a batch that sets a sill of 150 cm and a height of 120 cm on a 250 cm wall,
   **When** the client submits it, **Then** it receives the same error code and reason as
   the editor, the failing command index, and an unchanged project.
6. **Given** a client written for `archi_move_door`, **When** it moves an entrance, interior,
   or garage door to a valid offset, **Then** the door moves as before and the response
   flags the tool as deprecated with the name of its replacement.

---

### User Story 5 - Place a catalog product as an opening (Priority: P3)

As someone who has chosen a specific door or window product, I want to place it from the
catalog like any opening and have the plan respect its fixed or limited dimensions.

**Why this priority**: Products make 3D views more realistic, but parametric types already
cover the planning need, so products can follow.

**Independent Test**: Place a catalog door whose metadata fixes its width at 83 cm and a
catalog window with a bounded height, then try to resize each.

**Acceptance Scenarios**:

1. **Given** a catalog asset declared as an opening, **When** I place it on a wall, **Then**
   it follows the same placement, overlap, junction, and clearance rules as a parametric
   opening, and the 3D view shows the asset's model instead of the generic model.
2. **Given** a catalog door whose metadata fixes its width at 83 cm, **When** I open its
   properties, **Then** the width field is read-only and shows 83 cm, and an MCP request to
   change it is rejected with a reason naming the fixed value.
3. **Given** a catalog window with a height bounded between 95 cm and 135 cm, **When** I
   enter 140 cm, **Then** the field shows the 135 cm maximum and the window is unchanged.

---

### Edge Cases

- An opening placed near a wall end with too little room snaps to the nearest valid
  position on the same wall during the preview. If no position fits, the preview shows
  the conflict and a click places nothing.
- Openings cannot be hosted on an invisible separation (009), because it has no thickness.
  Dropping an opening on one is rejected with a reason. Walls and partitions can host any
  family that fits their length and height.
- Shortening, splitting, lowering, or thickening a host follows the existing rules: an edit
  that would leave an opening outside its host, across a junction, or taller than the
  wall is rejected with a reason naming the opening. A thickness change adjusts the
  opening's depth.
- Changing the type of an existing opening keeps its host, offset, width, height, and sill
  where the new type allows them. Parameters that do not apply, such as leaves on a fixed
  window, are dropped, and a round window takes the smaller of width and height as its
  diameter. If the result would not fit, the change is rejected.
- Deleting any opening closes the wall at that location, as door deletion does in 003.
  Deleting a host wall lists every hosted opening, of every family, before confirmation.
- Duplicating an opening from the element toolbar (010) places the copy on the same wall
  at the nearest free valid position, or reports that no position fits.
- Clearance warnings never block an edit, never change the revision on their own, and are
  recomputed after every accepted edit, undo, and redo of any origin.
- Projects saved before this feature reopen with each legacy door as a single-leaf interior
  door and each legacy window as a single-leaf casement window, with identical host, offset,
  width, height, and sill. Default swing direction and hinge side apply until edited.
- With networking disabled, every family can be placed, edited, viewed in 3D, saved,
  reopened, exported, and edited through a local MCP client.
- When a catalog opening's asset is missing, the opening keeps its stored dimensions and
  host, shows the generic model of its family, and carries a missing-asset marker.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide these hosted opening families and types: entrance
  doors, interior doors, bay windows, windows (fixed, casement, sliding, arched, round,
  oval, trapezoid, triangle), garage doors, glazed partitions, and plain openings with no
  frame or leaf. Each type MUST appear in the Build creation catalog with a preview.
- **FR-002**: Every opening MUST have a family and type, a host wall, width, height, sill
  height measured from the floor of its level, offset along the host wall, and frame
  visibility. Plain openings MUST have no frame and no leaf. A round window MUST keep its
  width equal to its height, edited as one diameter.
- **FR-003**: Casement and sliding types, including bay windows that use them, MUST
  support 1 to 5 leaves. Doors and casement types MUST have a swing direction (the wall
  face they open toward) and a hinge side. Sliding types MUST have a sliding direction.
- **FR-004**: The system MUST validate every placement and parameter change against the
  host wall's usable length between its joins, its height (sill plus height must not
  exceed it), the other openings on the same wall, and wall junctions. An opening MUST NOT
  overlap another opening or cross a junction. A rejection MUST name the bound or the
  conflicting element and leave the project unchanged.
- **FR-005**: Placing an opening MUST attach it to the wall under the pointer with a live
  preview of its offsets on both faces before commit. Users MUST be able to slide an
  opening along its host, re-host it on another wall with its type and parameters
  preserved, and flip its hinge side, swing face, or sliding direction with the mirror
  action of the element toolbar.
- **FR-006**: The opening offsets MUST appear in the dimension chains of 010 and be
  editable by typing, under the existing fixed-end and lock rules.
- **FR-007**: Wall splits MUST keep each opening at its previous position on the segment
  that contains it, and MUST reject a join that would cut or obstruct an opening, as in
  003. Wall deletion MUST remove its hosted openings of every family after the existing
  confirmation, and opening deletion MUST close the wall at that location.
- **FR-008**: The 2D plan MUST show a swing arc for each door and casement leaf. The system
  MUST warn when an arc intersects a wall, another opening's arc, or a furniture item, and
  flag every element involved. A warning MUST NOT block, undo, or alter an edit.
- **FR-009**: A catalog asset declared as an opening MUST be placeable like a parametric
  opening. Its width and height MUST be fixed or bounded by the asset's metadata, fixed
  values MUST be shown read-only, and the 3D view MUST use the asset's model.
- **FR-010**: Each placement, slide, re-host, type or parameter change, mirror, duplicate,
  and deletion MUST be one named command, validated identically for every origin and
  undoable as one edit. Multi-select edits from 010 MUST form one edit.
- **FR-011**: The 3D view MUST cut each opening's shape through its host at true scale and
  show its frame, leaves, glazing, and swing or sliding side as defined in 2D, including
  accepted unsaved edits.
- **FR-012**: The saved project MUST record every opening's family, type, parameters, host,
  and catalog reference, and reopening MUST restore them. Projects saved before this
  feature MUST reopen with legacy doors and windows mapped as stated in the edge cases.
  Typed openings MUST be stored as an additive minor revision of plan format v3, which
  007 introduces, following its versioning and migration rules.
- **FR-013**: The structured export MUST include each opening's family, type, parameters,
  and host relationship, so an independent reader can recover them with the existing
  opening-to-wall relationships.
- **FR-014**: Through MCP, every opening command MUST be reachable through `archi_apply`,
  including batches and dry runs that report clearance warnings. The opening intent tool
  MUST place an opening centred on a wall or at a given distance from a named inside
  corner. Read tools and resources MUST return each opening's family, type, parameters,
  host, and current warnings. `archi_snapshot` MUST show the opening symbols in 2D.
- **FR-015**: `archi_move_door` MUST keep working for the entrance, interior, and garage
  door families with a deprecation notice. `archi_get_plan` with `planVersion` 1 or 2 MUST
  report door families as doors and every other family as a window, with unchanged
  width, height, sill, offset, and host.

### Key Entities *(include if feature involves data)*

- **Opening family**: A group of opening types with shared behavior: entrance door,
  interior door, bay window, window, garage door, glazed partition, or plain opening.
- **Opening type**: A shape and operating mode within a family, such as round window or
  sliding bay window, with default dimensions and the parameters it supports.
- **Opening**: A wall-hosted element with a type, host wall, offset, width, height, sill
  height, frame visibility, and type-specific parameters (leaves, swing direction, hinge
  side, sliding direction), optionally linked to a catalog product.
- **Swing arc**: The 2D area a door or casement leaf sweeps on the face it opens toward.
- **Clearance warning**: A non-blocking finding that links a swing arc to the wall, arc,
  or furniture item it intersects.
- **Catalog opening product**: A catalog asset declared as an opening, with fixed or
  bounded width and height and its own 3D model.

### Product Scope Effects

- **2D view**: Type-specific symbols, swing arcs, sliding indicators, offset dimensions,
  and clearance flags.
- **3D view**: Shaped cuts through the host, frames, leaves, and glazing per type, and
  catalog models for products.
- **Persistence**: Family, type, parameters, host, and catalog reference are saved and
  restored. Legacy doors and windows are mapped on reopen.
- **Export**: The structured export carries the typed parameters and host relationships.
- **MCP tools**: Opening commands through `archi_apply` and `archi_list_commands`, the
  opening intent tool, read tools and resources, `archi_snapshot`, and the legacy
  `archi_get_plan` and `archi_move_door` compatibility behavior.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a usability check with at least five first-time users, at least 4 of 5
  place a 3-leaf casement window centred on a wall with a 100 cm sill and set an interior
  door's hinge side, without assistance, within 2 minutes.
- **SC-002**: A reference room with one opening of each of the 14 types shows all 14 with
  the expected symbol in 2D and the expected shape in 3D. After save, reopen, and export,
  an independent reader recovers 100% of their types, parameters, and hosts to the
  editor's displayed precision.
- **SC-003**: The rejection fixtures (wall height exceeded, overlap, junction crossing,
  6 leaves, fixed 83 cm width) are rejected with the same error code and reason from the
  editor and from MCP in 100% of cases, with no change to the revision or undo history.
- **SC-004**: Re-hosting an 83 cm interior door onto a perpendicular wall preserves all of
  its parameters, and a single undo restores its original host and offset exactly.
- **SC-005**: In the clearance fixture, the wardrobe and the door are both flagged within
  one second of the placement, the dry run of the same placement reports the same
  warning, and no edit in the fixture is blocked.
- **SC-006**: All 001 to 003 reference plans reopen with every legacy door and window at its
  original host, offset, width, height, and sill, and pass the existing MCP door-move
  contract tests unchanged.

## Assumptions

- "Bay window" means a large glazed opening that reaches the floor, such as a patio door,
  operated by casement or sliding leaves. Projecting bay structures are out of scope.
- Shaped windows (arched, round, oval, trapezoid, triangle) are bounded by their width and
  height. Secondary shape values, such as an arch rise, use the type's defaults in this
  feature.
- Placing catalog products depends on the asset catalog of 014. Until that catalog is
  available, User Story 5 is verified with a test pack containing opening products.
- The command layer, `archi_apply`, the intent tools, and the read tools come from 007. The
  element toolbar, dimension chains, and snapping come from 010. Wall kinds come from 009.
- Clearance checks consider furniture items as they exist when the check runs. Richer
  furnishing rules and accessibility clearances belong to 014.
