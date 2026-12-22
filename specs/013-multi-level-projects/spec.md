# Feature Specification: Multi-Level Projects

**Feature Branch**: `013-multi-level-projects`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `levels` capability of OpenSpec change `mcp-first-plan-editor`:
stacked levels edited one at a time in 2D and combined in 3D. Plan format v3 and the
migration of earlier files come from 007. This feature adds level stacking to v3 as an
additive minor revision and the container form for binary content.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add and manage the levels of my home (Priority: P1)

As someone planning a house with a basement and an upper floor, I want to add levels above
and below the ground floor, name them, set their heights, reorder them, and delete the
ones I no longer need, so the project matches the building.

**Why this priority**: Most houses have more than one floor. The single-level MVP cannot
describe them, and every later feature (stairs, roofs) depends on levels.

**Independent Test**: In a single-level project, add a level above with a 270 cm
floor-to-floor height, add a basement below, rename both, change the ground floor's
floor-to-floor height, reorder two levels, delete one, and undo each change one at a time.

**Acceptance Scenarios**:

1. **Given** a ground floor at elevation 0 with a 270 cm floor-to-floor height, **When** I
   add a level above it from the top-bar level menu, **Then** a new level named "Level 1"
   is created at an elevation of 270 cm and becomes the active level.
2. **Given** a ground floor at elevation 0, **When** I add a level below it with a 250 cm
   floor-to-floor height, **Then** the new level is created at an elevation of -250 cm,
   the ground floor stays at 0, and the new level becomes active.
3. **Given** a level, **When** I open its properties, **Then** I can edit its name,
   elevation, floor-to-floor height, and slab thickness, each with its unit and range.
4. **Given** three stacked levels, **When** I increase the lowest level's floor-to-floor
   height by 10 cm, **Then** both levels above move up by 10 cm in one edit and keep their
   own floor-to-floor heights.
5. **Given** three stacked levels, **When** I move the top level below the middle one in
   the level menu, **Then** the stacking order changes, the elevations are recomputed from
   each level's floor-to-floor height, and the elements keep their plan positions.
6. **Given** a level that contains 12 walls, 3 openings, 2 rooms, and 5 furniture items,
   **When** I request its deletion, **Then** a confirmation lists those counts. Confirming
   removes the level and everything on it, and cancelling leaves the project unchanged.
7. **Given** any accepted level addition, rename, property change, reorder, or deletion,
   **When** I undo once, **Then** the project returns to its previous levels, elevations,
   and elements, including every element of a deleted level.

---

### User Story 2 - Start a level blank, from a template, or from below (Priority: P1)

As someone adding an upper floor, I want to start it with the outer walls of the floor
below already in place, or from a shape template, or blank, so I do not redraw a footprint
I already measured.

**Why this priority**: Upper floors usually share the footprint of the floor below.
Copying it saves the most effort and keeps the floors aligned.

**Independent Test**: Add one level of each kind above a reference ground floor that has
outer walls, partitions, a door, a window, and furniture, then compare each new level with
the ground floor.

**Acceptance Scenarios**:

1. **Given** I add a level, **When** the creation dialog opens, **Then** I can choose a
   blank level, a shape template from 008, or a copy of the outer walls of the adjacent
   level.
2. **Given** a ground floor with outer walls, partitions, openings, and furniture, **When**
   I add a level above and choose to copy the outer walls, **Then** the new level contains
   walls matching the outer wall footprint of the level below, without its partitions,
   openings, or furniture.
3. **Given** copied outer walls, **When** I edit one of them, **Then** only the new level
   changes and the level below keeps its walls.
4. **Given** I choose a rectangle template of 1000 x 800 cm, **When** I validate it, **Then**
   the new level contains that outline as ordinary walls with one closed room, as in 008.
5. **Given** a level below with no closed outer outline, **When** I add a level, **Then**
   the copy option is unavailable and explains that the level below has no outer outline.

---

### User Story 3 - Edit one level while seeing the one below (Priority: P1)

As someone drawing an upper floor, I want to see the floor below faded under my drawing and
snap to its walls, without being able to change it by accident.

**Why this priority**: Load-bearing walls, stairwells, and plumbing usually line up
between floors. Tracing over the level below is the fastest way to keep them aligned.

**Independent Test**: On "Level 1", show the reference, draw a partition whose ends snap to
two ground floor walls, try to select a ground floor wall, then hide the reference.

**Acceptance Scenarios**:

1. **Given** a multi-level project, **When** I choose a level in the top-bar level menu,
   **Then** it becomes the active level, it is the only level editable in 2D, and the
   project revision is unchanged.
2. **Given** I edit "Level 1" with the reference shown, **When** I look at the plan,
   **Then** the ground floor walls and openings appear faded under the active level.
3. **Given** the faded reference, **When** I draw a wall near a ground floor wall end or
   face with snapping on, **Then** the new wall snaps to that position, and no junction or
   attachment is created to the ground floor wall.
4. **Given** the faded reference, **When** I click a ground floor wall, **Then** it is not
   selected, and the click acts on the active level only.
5. **Given** the level reference toggle in the view menu (012), **When** I turn it off,
   **Then** the faded level below disappears, and the revision and undo history are
   unchanged.

---

### User Story 4 - See the stacked levels in 3D (Priority: P2)

As someone checking the whole house, I want to see every level stacked at its elevation in
3D, or cut the house down to the level I am working on.

**Why this priority**: Stacking makes the multi-level model visible, but each level can
already be checked on its own in 2D.

**Independent Test**: In a three-level reference project, switch between showing all
levels, only the active level, and the levels up to the active one, with each level
active in turn.

**Acceptance Scenarios**:

1. **Given** a three-level project, **When** I show all levels in 3D, **Then** each level's
   walls, openings, furniture, and slab appear at its elevation and none overlap.
2. **Given** level 0 is active in a three-level project whose lowest level is level 0,
   **When** I choose "up to active level", **Then** only level 0 is visible in 3D.
3. **Given** level 1 is active, **When** I choose "active level only", **Then** only level 1
   is visible, at its true elevation.
4. **Given** I change a level's floor-to-floor height in 2D, **When** I return to 3D,
   **Then** the levels above appear at their new elevations without a save.

---

### User Story 5 - Keep my projects working as they gain levels (Priority: P1)

As someone whose plans were saved by earlier versions of Archi, I want them to open as
single-level projects and gain levels without any loss, and I want a multi-level project
to save and reopen exactly.

**Why this priority**: Losing or corrupting an existing plan would break the constitution
and the user's trust. Format v3 and the migration of earlier files are delivered by 007;
this story checks that the level revision keeps them intact.

**Independent Test**: Open the 001 to 003 reference plans, which 007 migrates to a
single-level plan v3, add a level to each, save, reopen, and compare with the originals.
Then open a multi-level file in a release that predates this feature.

**Acceptance Scenarios**:

1. **Given** a project migrated by 007 to a single-level plan v3, **When** I open it,
   **Then** its level sits at elevation 0 with a 270 cm floor-to-floor height and a 20 cm
   slab, and its geometry, locks, measurement status, and draft are unchanged.
2. **Given** that project, **When** I add a level and save, **Then** the file declares the
   level-stacking minor revision of plan v3, and the backup rules of 007 apply.
3. **Given** a v3 project using every element kind available at this feature, **When** I
   save and reopen it, **Then** every element, parameter, and relationship is restored,
   and a second save is byte-identical apart from timestamps.
4. **Given** a multi-level file, **When** a release that predates this minor revision opens
   it, **Then** opening is refused with a message naming the required version, as 007
   requires, and the file is unchanged.

---

### User Story 6 - Manage levels through MCP (Priority: P2)

As someone working with a local assistant, I want it to read the levels, add a floor from
the one below, set heights, and work on any level, with the same rules and undo as the
editor.

**Why this priority**: Agents describe houses floor by floor. Level management must be
reachable through MCP for the MCP-first goal.

**Independent Test**: With networking disabled and an edit grant, read the levels resource,
dry-run a level deletion, add a level by copying the outer walls in one `archi_apply` batch
with a wall on that level, request a 2D snapshot of the new level, and undo in the editor.

**Acceptance Scenarios**:

1. **Given** an authorized client, **When** it reads the project summary and the levels,
   **Then** it receives every level with its identifier, name, elevation, floor-to-floor
   height, slab thickness, and element counts, in millimetres with the unit stated.
2. **Given** a dry run of a level deletion, **When** the client sends it, **Then** the result
   lists the same element counts as the editor's confirmation and the revision is
   unchanged.
3. **Given** an `archi_apply` batch that adds a level by copying outer walls and then adds
   a partition on that level, **When** the client commits it, **Then** both changes form
   one edit identified as coming from that client, and one undo removes both.
4. **Given** the user is editing level 0, **When** a client edits a wall on level 1, **Then**
   the edit is applied to level 1, the user's active level stays level 0, and the change
   is visible in 3D and in the level 1 resource.
5. **Given** a client that calls `archi_get_plan` with `planVersion` 2 on a three-level
   project, **When** it reads the result, **Then** it receives the active level in format
   v2 with a notice that the project has three levels and that `planVersion` 3 is needed.
6. **Given** a read-only grant, **When** a client requests a level deletion, **Then** it is
   rejected with an access-denied error and the project is unchanged.

---

### Edge Cases

- A project always has at least one level. Deleting the last level is rejected with a
  reason. Deleting the active level makes the adjacent level below active, or the level
  above when there is none below.
- Level names must be non-empty and unique within a project. A duplicate name is rejected
  with a reason. Default names are "Level n", numbered from the first level of the
  project (level 0) upward, with negative numbers below it. Default names do not change
  when levels are reordered.
- Levels stay contiguous. Changing a level's elevation directly is allowed for the lowest
  level, which moves the whole stack. For any other level, it changes the floor-to-floor
  height of the level below. Deleting a middle level lowers the levels above it by its
  floor-to-floor height. A dry run reports every elevation that would change.
- The slab thickness must be less than the floor-to-floor height. Walls taller than the
  space below the next level's slab are kept and flagged with a non-blocking warning.
- Copying outer walls keeps each wall's thickness and alignment, sets its height to the
  new level's default, and carries no locks or measurement status. Copying from a level
  with an unresolved draft (002) uses its last validated plan.
- Adding a level below the lowest level uses the adjacent level above as the source for
  copying outer walls.
- The lowest level has no level below. The reference toggle is then unavailable with an
  explanation.
- Undo of a level deletion restores the level at its place in the stack with every
  element, room name, lock, and the previous elevations of the levels above.
- Migration, backups, and the refusal of newer revisions follow 007. This feature adds no
  migration step of its own: single-level v3 files gain default level properties when
  read.
- With networking disabled, levels can be created, edited, viewed in 2D and 3D, saved,
  migrated, reopened, exported, and managed through a local MCP client.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to add a level above the highest or below the lowest
  existing level, and to rename, reorder, and delete levels from the top-bar level menu.
  Each level MUST have a name, an elevation, a floor-to-floor height, and a slab thickness.
- **FR-002**: A level added above MUST take the elevation of the level below plus that
  level's floor-to-floor height. A level added below MUST take the elevation of the level
  above minus its own floor-to-floor height. New levels default to a 270 cm floor-to-floor
  height and a 20 cm slab, and the new level becomes the active level.
- **FR-003**: Levels MUST stay contiguous: a change to a level's floor-to-floor height,
  order, or presence MUST recompute the elevations of the levels above it in the same
  edit. Floor-to-floor height MUST be between 60 cm and 1,000 cm, and slab thickness MUST
  be between 0 cm and 100 cm and less than the floor-to-floor height.
- **FR-004**: Deleting a level that contains elements MUST require a confirmation that
  lists the element counts per kind. Deleting the last level MUST be rejected.
- **FR-005**: When adding a level, users MUST be able to start it blank, from a shape
  template of 008, or by copying the outer walls of the adjacent level, without its
  partitions, openings, room names, or furniture. Copied walls MUST be independent of
  their source.
- **FR-006**: Only the active level MUST be editable in 2D. Changing the active level MUST
  NOT create an undo step or change the revision, and the active level MUST be restored
  when the project reopens.
- **FR-007**: The adjacent level below MUST be displayable in 2D as a faded reference,
  toggled from the view menu of 012. Its elements MUST be snap targets for drawing and
  dragging, MUST NOT be selectable, and MUST NOT receive junctions or attachments from the
  active level.
- **FR-008**: The 3D view MUST show the visible levels stacked at their elevations with
  their slabs. The view menu MUST offer all levels, the active level only, or the levels
  up to the active one.
- **FR-009**: Each level addition, rename, property change, reorder, and deletion MUST be
  one named command, validated identically for every origin and undoable as one edit.
  Commands on level content MUST name their target level. MCP edits MAY target any level
  without changing the user's active level.
- **FR-010**: This feature MUST extend plan format v3 (introduced by 007) with a
  documented, additive minor revision. The revision stores, for each level, its name,
  elevation, floor-to-floor height, slab thickness, and order, and the active level. The
  published schema MUST be updated. The canonical unit remains the millimetre.
- **FR-011**: A project MUST be saved either as a plain JSON file when it has no binary
  content, or as a container that holds the project JSON with its assets and underlays.
  Both forms MUST reopen identically, and re-saving an unchanged project MUST produce
  byte-identical project data apart from timestamps.
- **FR-012**: Reading a single-level plan v3 file written before this revision MUST give its
  level elevation 0, a 270 cm floor-to-floor height, and a 20 cm slab, with no loss of
  geometry, openings, furniture, locks, measurement status, or unresolved drafts. Migration
  from plan v1 and v2, backups, and the refusal of newer revisions follow 007.
- **FR-013**: (Moved to 007 FR-020.)
- **FR-014**: Reading a file MUST apply the same validation as every other command origin. An
  element that fails a rule introduced after it was saved MUST be kept, flagged, and
  listed for the user instead of being dropped.
- **FR-015**: The structured export MUST include every level with its name, elevation,
  floor-to-floor height, slab thickness, and elements, so an independent reader can
  recover the stack to scale.
- **FR-016**: Through MCP, level commands MUST be reachable through `archi_apply`,
  including batches and dry runs. Read tools and resources MUST expose the project summary
  and each level. `archi_snapshot` MUST accept a level. `archi_get_plan` MUST accept
  `planVersion` 1, 2, and 3. For versions 1 and 2 on a multi-level project, it MUST return
  the active level with a notice that names the level count and `planVersion` 3.
- **FR-017**: Level management, the level reference, 3D stacking, migration, saving, and
  reopening MUST work offline without an account or remote service.

### Key Entities *(include if feature involves data)*

- **Level**: A floor of the project with a stable identifier, unique name, elevation,
  floor-to-floor height, slab thickness, and its own walls, openings, rooms, and items.
- **Level stack**: The ordered, contiguous set of levels, whose elevations follow from the
  lowest level's elevation and each level's floor-to-floor height.
- **Active level**: The level editable in 2D. Part of the view state, not an edit.
- **Level reference**: The faded, snappable, non-selectable display of the level below.
- **Level-stacking revision**: The additive minor revision of plan v3 (from 007) that
  stores the level stack, as a plain JSON file or a container.

### Product Scope Effects

- **2D view**: The level menu, one editable active level, and the faded level reference
  with snapping.
- **3D view**: Levels stacked at their elevations with slabs, and the three level display
  options.
- **Persistence**: The level-stacking minor revision of plan v3, the container form, and
  byte-stable round trips. Migration from earlier formats is 007's.
- **Export**: The structured export carries every level and its properties.
- **MCP tools**: Level commands through `archi_apply` and `archi_list_commands`, project
  and level resources, `archi_snapshot` per level, and the `archi_get_plan` version
  behavior for multi-level projects.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a usability check with at least five first-time users, at least 4 of 5
  add an upper floor by copying the outer walls, rename it, and draw a partition snapped
  to the faded ground floor, without assistance, within 3 minutes.
- **SC-002**: In the three-level reference project (levels 0, 1, and 2 with 270 cm
  floor-to-floor heights), the levels stand at 0, 270, and 540 cm in 3D, and each of the
  three level display options shows exactly the expected levels for each active level.
- **SC-003**: 100% of the 001 to 003 reference plans, opened through the migration of 007
  and given a second level, save and reopen with geometry, openings, furniture, locks,
  measurement status, and drafts matching the originals to the displayed precision.
- **SC-004**: The round-trip fixture is byte-identical apart from timestamps after a save,
  reopen, and second save.
- **SC-005**: An independent reader recovers 100% of the levels, elevations, heights, slab
  thicknesses, and per-level elements of the three-level reference project from its
  structured export.
- **SC-006**: The MCP dry run of a level deletion reports the same counts as the editor's
  confirmation. One accepted MCP level change is visible in the editor and undone in one
  step, and one rejected call leaves the revision unchanged.

## Assumptions

- "Format v3" means Archi Plan payload v3 in project envelope version 4, introduced by 007.
  The baseline already writes envelope version 3 around plan v1 and v2.
- Elevations are measured from the project's reference datum at elevation 0, which is the
  first level's floor in new and migrated projects.
- Stairs between levels, roofs, and attics belong to 016, which adds its own minor
  revision of plan v3.
- Shape templates come from 008, rooms from 009, snapping from 010, typed openings from
  011, and the view menu and level display options from 012.
