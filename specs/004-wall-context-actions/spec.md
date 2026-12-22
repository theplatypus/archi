# Feature Specification: Wall Context Actions

**Feature Branch**: `codex/004-wall-context-actions`

**Created**: 2026-12-12

**Status**: Draft

**Revised**: 2026-12-13

**Input**: Use Wall in Build to draw segments on a new or existing plan. Select a wall in the 2D plan and use Partition to split it at a chosen point. The contextual menu also supports deletion, length locking, dimension settings, and Slide for non-perimeter walls.

## Clarifications

### Session 2026-12-12

- Q: Can users change wall thickness in Build before drawing? → A: Yes. Wall starts at 30 cm and its thickness is editable before drawing and through Settings afterwards.

- Q: Should Slide move a wall freely or only perpendicular to its length? → A: Slide moves freely by default. Holding Shift constrains the move to the perpendicular direction. The MCP Slide action exposes both modes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Select and edit a wall (Priority: P1)

As someone revising a floor plan, I want wall actions available when I select a wall so I can adjust its dimensions or remove it directly from the plan.

**Why this priority**: Selection is the entry point for all wall actions.

**Independent Test**: Select a wall, change its height and thickness, then delete it from its menu.

**Acceptance Scenarios**:

1. **Given** two walls in the 2D editor, **when** I click one and then the other, **then** the highlight and contextual actions follow the selected wall. Clicking empty space clears both.
2. **Given** a selected wall, **when** I open its settings, **then** I see the current height and thickness as the only editable fields. Applying valid values updates the selected wall. Cancelling or submitting invalid values leaves the original dimensions in place.
3. **Given** a selected wall with openings and connected walls, **when** I choose Delete, **then** I see what will be removed or detached before confirming. Confirmation removes the wall and its hosted openings and leaves detached walls at their current positions. One undo restores the prior plan.

### User Story 2 - Partition a selected wall at a chosen point (Priority: P2)

As someone refining a room outline, I want to add a handle between the ends of a wall so I can reshape the outline at that point.

**Why this priority**: A deliberate split lets users create a new corner without drawing another wall.

**Independent Test**: Select a wall, activate Partition, and click an off-center point. Select both segments and drag their shared handle.

**Acceptance Scenarios**:

1. **Given** an eligible wall, **when** I choose Partition, **then** I can see the proposed handle location and one additional click on a valid interior point creates exactly two independently selectable segments meeting at a draggable handle there.
2. **Given** a wall with an opening away from the split point, **when** I split it, **then** both segments inherit height and thickness, the wall outline stays in place, and the opening retains its position on the appropriate segment.
3. **Given** active split placement, **when** I cancel or click an invalid location, **then** the plan and undo history are unchanged. An invalid click leaves me able to choose another point.

### User Story 3 - Lock a wall's length (Priority: P2)

As someone working from measured dimensions, I want to lock the length of a wall while continuing to edit the layout around it.

**Why this priority**: A measured wall can retain its length through subsequent edits.

**Independent Test**: Lock a wall, attempt a length-changing move, unlock it, then repeat the move.

**Acceptance Scenarios**:

1. **Given** a wall with a known length, **when** I lock it, **then** the selected wall visibly indicates the lock. A direct or connected edit that would violate the lock cannot commit. Unlocking allows the same edit if it meets the other plan rules.
2. **Given** a length-locked wall, **when** I apply a valid height or thickness change that preserves its length, **then** the change is accepted and the lock remains active.
3. **Given** length locks on a non-perimeter wall and on perimeter segments, **when** I delete one of the locked perimeter segments to open the boundary, **then** only the deleted segment’s lock is removed. Saving and reopening preserves the surviving locks. Undoing the deletion before reopening restores the deleted segment and its lock.

### User Story 4 - Slide a non-perimeter wall (Priority: P2)

As someone adjusting room sizes, I want to translate a non-perimeter wall as a whole so I can shift the boundary without resizing or rotating it.

**Why this priority**: Sliding repositions a non-perimeter wall in one gesture and preserves its dimensions.

**Independent Test**: Slide a connected non-perimeter wall with a hosted door, verify its new position and connections, then undo the move.

**Acceptance Scenarios**:

1. **Given** a non-perimeter wall, **when** I activate Slide and drag it to a valid position, **then** the editor previews the proposed move and both endpoints move by the same displacement on confirmation. The wall retains its length and orientation. Its hosted openings move with it.
2. **Given** a wall joined to other walls, **when** I commit a valid slide, **then** its shared junctions move with it and the adjoining walls remain connected. If the move would violate a lock, opening, or geometry rule, the editor explains the conflict and preserves the prior layout.
3. **Given** a slide preview with pointer displacement that has both parallel and perpendicular components, **when** I hold Shift, **then** the preview shows the perpendicular projection of the displacement after rounding to the plan grid. Releasing Shift restores free movement before commitment. The mode active when I commit determines the result.
4. **Given** a slide preview, **when** I cancel it, **then** the plan and undo history remain unchanged.
5. **Given** an authorized MCP client and an eligible wall, **when** the client submits a valid Slide request in either mode, **then** the editor shows the resulting movement and I can undo it in one step. If a slide conflicts with the plan or targets a wall that is ineligible for Slide, the client receives a rejection and the plan and undo history remain unchanged.

### User Story 5 - Draw walls on a new or existing plan (Priority: P1)

As someone designing a floor plan, I want one Wall tool to draw the perimeter and add walls to an existing layout so I can divide rooms without choosing a separate creation tool.

**Why this priority**: Users can continue building after closing a perimeter without switching to a different tool.

**Independent Test**: Use Wall to close a perimeter, then use it again to draw an interior wall between existing walls. Verify both joins and the new wall’s thickness.

**Acceptance Scenarios**:

1. **Given** a blank or open plan, **when** I select Wall in Build, **then** I can set its starting thickness and draw perimeter segments with the existing placement gesture.
2. **Given** a closed perimeter, **when** I select Wall in Build and draw a valid segment between existing walls, **then** the new wall joins them and the plan retains its closed perimeter. Joining the middle of an existing wall uses the existing join-and-split rules.
3. **Given** a valid Wall placement, **when** I use the default or enter a valid override before drawing, **then** the new segment uses the displayed thickness. After drawing, Settings can change it.
4. **Given** a newly drawn non-perimeter wall and an existing perimeter segment of identical thickness, **when** I select each one, **then** both offer Partition and only the non-perimeter wall offers Slide.
5. **Given** an invalid thickness or an unfinished drawing, **when** I try to start with the invalid value or cancel the unfinished gesture, **then** the plan and undo history remain unchanged. The editor explains the invalid value.

6. **Given** an open perimeter with a free tip, **when** I draw a Wall from that tip to a valid point between the ends of another host wall, **then** the host-interior join takes precedence. The new wall joins the free tip and the split host as a non-perimeter segment, and the perimeter remains open.

### Edge Cases

- A split at an endpoint, outside the selected wall, or through an opening is rejected. A split that would invalidate an active constraint requires the user to resolve that constraint first.
- A split preserves existing wall connections. A connection at the chosen point shares the new junction.
- Deleting the last wall leaves an editable empty plan. Deleting a wall that opens a room updates measurements that depend on the boundary.
- A slide that preserves the selected wall's locked length is eligible. A slide that violates a connected wall's length lock is rejected.
- Height and thickness must be positive measurements within existing plan limits. The editor identifies invalid values or placement conflicts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Clicking a wall segment in the 2D editor MUST highlight it and show a contextual menu associated with it. The menu MUST offer Delete, Partition, Lock Length or Unlock Length, and Settings. Slide MUST be available for non-perimeter walls. Changing or clearing selection MUST update or dismiss the menu.
- **FR-002**: Delete MUST follow the existing floor-plan deletion rules, including disclosure and confirmation for affected openings or connections, removal of hosted openings, detachment of surviving connected walls, and updated room measurements.
- **FR-003**: The contextual Partition tool MUST preview the proposed shared handle and require one additional click at a valid point between the wall endpoints. It MUST create exactly two segments at that point, preserve the original outline and dimensions of the wall as a whole, preserve connections and openings, and allow the segments to be selected independently and their shared handle to be moved under the existing junction rules.
- **FR-004**: Users MUST be able to lock and unlock the length of any wall segment, including open boundary walls, closed boundary walls, and non-perimeter walls. The editor MUST visibly indicate the lock. Locking records the segment’s current displayed length in millimetres using the existing rounding rule. Direct and indirect edits MUST preserve that displayed value. A lock remains attached to its segment when a room boundary opens. Deleting the segment removes its lock, and splitting a locked segment requires unlocking it first.
- **FR-005**: Wall settings MUST expose only height and thickness for editing, show their current values in the editor's units, and apply valid changes together. Invalid input or geometry MUST be explained without applying a partial update.
- **FR-006**: Slide MUST preview and translate the entire wall by the same displacement at both endpoints. It MUST retain length, orientation, height, thickness, lock state, hosted openings and their positions relative to the wall, and existing joins. The preview MUST show affected adjoining walls. The editor MUST use free movement by default. While Shift is held, it MUST use perpendicular mode and update the preview as Shift is pressed or released. Free mode uses the requested vector. Perpendicular mode projects that vector onto the normal of the original wall. In either mode, round the resulting vector once to the 0.001 mm plan grid and apply that same vector to both endpoints. Rounding may introduce at most 0.0005 mm of error per axis. The editor previews the rounded movement, and MCP reports the applied vector. A vector that rounds to zero leaves the plan and undo history unchanged.
- **FR-007**: Each committed action MUST be undoable as one edit. The editor MUST allow users to cancel an uncommitted edit. Rejected edits MUST explain the conflict, and cancelled or rejected edits MUST preserve the prior plan and undo history.
- **FR-008**: All actions MUST work offline. The 2D plan and 3D view MUST reflect the same accepted geometry and openings, and 3D MUST reflect accepted height and thickness. Saving and reopening MUST restore dimensions, geometry, joins, opening hosts, and lock state. Supported earlier projects MUST remain editable and exports MUST reflect accepted geometry and dimensions.
- **FR-009**: Authorized MCP plan reads MUST reflect the accepted project state, including the wall dimensions, joins, opening hosts, and length constraints. Existing MCP edits MUST use the same project validation rules. The existing MCP door move MUST validate against its current host after a split or slide and reject a door removed by deletion. The MCP Slide action MUST be discoverable to authorized clients and accept the target wall, a displacement in the plan's documented units, and a choice of free or perpendicular mode. Free mode uses the requested vector. Perpendicular mode projects that vector onto the normal of the original wall. In either mode, round the resulting vector once to the 0.001 mm plan grid and apply that same vector to both endpoints. Rounding may introduce at most 0.0005 mm of error per axis. The editor previews the rounded movement, and MCP reports the applied vector. A vector that rounds to zero leaves the plan and undo history unchanged. Both modes MUST follow the same eligibility, validation, and no-change rules as the editor. Accepted edits MUST be identifiable and undoable in the editor. The action MUST report the outcome and any rejection reason, and document its inputs, results, and effects.

- **FR-010**: Build MUST provide a single Wall creation action with an editable starting thickness of 30 cm. The editor MUST explain invalid thickness and prevent drawing until it is corrected. Wall MUST support creating or repairing the perimeter on a new or open plan and drawing additional walls on an existing plan, including after the perimeter closes. Placement MUST follow existing connection, snapping, and validation rules. A valid join to the middle of an existing wall MUST use the existing automatic split behavior and take precedence over perimeter continuation from a free tip.
- **FR-011**: A wall MUST retain its perimeter role or non-perimeter role when partitioned and after saving and reopening. Slide eligibility MUST follow that role independently of thickness. Previously saved walls MUST remain editable and preserve their existing role. Authorized MCP plan reads MUST distinguish the roles and report the accepted dimensions.

### Key Entities

- **Wall segment** represents a wall between two endpoints with a perimeter or non-perimeter role, height, thickness, and optional length constraint.
- **Wall junction** represents a shared endpoint. A split creates a junction with an editable handle.
- **Non-perimeter wall** represents an added wall outside the perimeter wall chain, such as a wall dividing an existing room. It qualifies for Slide.
- **Hosted opening** represents a door or window located within its wall segment.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 4 of 5 participants familiar with floor-plan editors can select a wall and find each applicable action without help within 30 seconds.
- **SC-002**: In test plans with horizontal, vertical, and diagonal walls, one valid click after activating Partition creates exactly two selectable segments and one shared handle.
- **SC-003**: In each tested wall slide, both endpoints move by the same displacement, the wall's length and orientation match their original values, and all pre-existing joins and hosted openings are retained. For a test displacement with parallel and perpendicular components, verify in both the editor and an authorized MCP client that the applied vector matches the requested vector in free mode and the ideal perpendicular projection in perpendicular mode within 0.0005 mm per axis. Include a diagonal wall. Verify that an accepted MCP edit is visible and undoable in the editor and that a rejected edit leaves the plan and history unchanged.
- **SC-004**: All acceptance scenarios that commit a change can be reverted with one undo. Saving and reopening each committed example reproduces the accepted result, including lock state where applicable.

- **SC-005**: Using the same Wall action, a user can build a closed perimeter and add an interior wall joined to two existing walls. Test the default and overridden thicknesses. Saving and reopening MUST preserve the joins, wall roles, and thicknesses. At matching thicknesses, Slide MUST remain available only on the non-perimeter wall.

## Assumptions

- The screenshot illustrates the selection-driven workflow. The menu follows Archi's own visual identity and conventions.
- Slide is available only for non-perimeter walls. Existing constraints apply in both Slide modes, with shared junctions carrying adjoining wall endpoints along.
- A length lock constrains length while allowing valid edits that preserve it. Manual splits use the existing split rules for openings, connections, and constraints.
- The existing 2D selection, wall deletion, junction editing, and geometry validation behaviors are dependencies.
- An added wall can serve as a separation within a room. Invisible separations and other Build categories are outside this feature. The planned MCP Slide action and the editor use the same non-perimeter wall eligibility.
