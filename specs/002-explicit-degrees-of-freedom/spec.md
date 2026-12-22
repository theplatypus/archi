# Feature Specification: Explicit Degrees of Freedom

**Feature Branch**: `main` (current branch)
**Created**: 2026-12-10
**Status**: Draft
**Input**: Lock inside dimensions and corner angles, choose how free geometry compensates for an edit, and allow tentative edits in a non-physical mode with later resolution.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Keep measured dimensions and angles fixed (Priority: P1)

As someone refining a room plan, I want to lock an inside dimension or corner angle and
see a small padlock beside it. When I change another dimension or drag a corner, I want
the free geometry to absorb the change so my locked measurements stay accurate.

**Why this priority**: A measurement can only serve as a reliable reference if later
edits preserve it and the drawing shows that it is locked.

**Independent Test**: Lock an inside dimension and an angle on a closed outline. Make
an edit with exactly one valid way to compensate, then save and reopen the project.

**Acceptance Scenarios**:

1. **Given** a side and a corner, **When** I lock their displayed values, **Then** a
   small padlock appears next to each value on the drawing and a screen reader can
   identify each as locked. Unlocking either removes its padlock independently.
2. **Given** a dimension edit with a fixed endpoint and one valid compensation,
   **When** I apply the edit, **Then** the fixed endpoint keeps its position and every locked
   measurement retains its value. The editor identifies the free dimension or angle that
   absorbed the change.
3. **Given** a locked value, **When** I try to change it directly, **Then** the editor asks
   me to unlock it first and preserves the current plan.
4. **Given** a saved project with locks, **When** I reopen it offline, **Then** the
   recorded values, padlocks, and lock behavior are restored.

### User Story 2 - Choose which free dimension or angle adjusts (Priority: P2)

As someone adjusting a measured outline, I want to choose between valid ways to absorb
a change and see the options nearest the edited geometry first.

**Why this priority**: A user may know which nearby wall or corner is safe to change
even when several geometries satisfy the locked measurements.

**Independent Test**: Drag a corner on a plan with at least two valid compensations,
preview the choices, apply a choice other than the first, and undo the edit.

**Acceptance Scenarios**:

1. **Given** valid nearby and distant compensations, **When** I request a shape edit,
   **Then** I see the nearby choice first and can inspect the affected geometry and
   resulting values for each choice before applying it.
2. **Given** multiple previews, **When** I select and apply one, **Then** only the selected
   result becomes the current plan. A single undo restores the prior plan. Cancelling
   from the chooser leaves the plan and its locks intact.
3. **Given** a preview that changes a recorded but unlocked measurement, **When** I
   select it, **Then** the preview names the changed reading and the editor keeps the
   existing confirmation and recheck behavior.

### User Story 3 - Draft an otherwise impossible change and resolve it later (Priority: P2)

As someone exploring an overconstrained plan, I want to keep trying shapes when nothing
can legally move, then return to a validated plan when I free a dimension or an angle.

**Why this priority**: I can record a design idea before deciding which measured
constraint I am willing to release.

**Independent Test**: Attempt a change with zero valid compensations, enter
non-physical mode, create an overlap, save and reopen, unlock one value that permits
repair, and apply a valid resolution after reviewing it.

**Acceptance Scenarios**:

1. **Given** an edit with no valid compensation, **When** I request it, **Then** Archi
   offers to cancel or enter non-physical mode, and the validated plan stays intact
   until I decide.
2. **Given** I enter non-physical mode, **When** the edit creates an overlap or diverges
   from a locked value, **Then** I can see the tentative shape in 2D with a persistent
   mode indicator and visible conflicts. A locked target is still recorded and
   displayed alongside the tentative value where they differ.
3. **Given** an unresolved draft, **When** I unlock a value or otherwise make a valid
   resolution possible, **Then** Archi offers a resolution without applying it.
   Applying it preserves the remaining locks and returns the project to validated editing.
4. **Given** I cancel a proposed resolution, **When** I return to editing, **Then** the
   draft remains available. If I discard the draft, Archi restores the last validated
   plan and the locks that existed at entry.
5. **Given** an unresolved draft, **When** I reopen the saved project, **Then** I return
   to the draft with its conflicts and can still recover the last validated plan.

### Edge Cases

- A choice that breaks a lock, moves a selected fixed endpoint, or produces invalid
  physical geometry is excluded in validated editing. If none qualify, offer the draft
  workflow.
- Equally near options appear in a stable order. If an edit in progress changes the plan
  or its locks, any now-stale choice is refreshed before it can be applied.
- Draft mode accepts overlaps and unsatisfied targets. Missing references, nonpositive
  side lengths, and an unclosed outline remain invalid inputs.
- Unlocking a value with no feasible resolution leaves the draft in place and shows that
  it still needs resolution. Draft conflicts can include attached partitions or openings
  that temporarily no longer fit their hosts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to lock and unlock each inside wall dimension and
  each inside corner angle independently at its current displayed value.
- **FR-002**: The 2D drawing MUST show a small padlock beside each locked dimension
  and angle, including when the item is unselected. The lock state MUST also be
  identifiable through an accessible text label.
- **FR-003**: In validated editing, accepted dimension edits and contour drags MUST
  preserve all locked values to displayed precision, the selected fixed endpoint for a
  dimension edit, and the applicable geometry, opening, and partition checks. Editing a
  locked value directly MUST require unlocking it first.
- **FR-004**: With one valid compensation, Archi MUST use it and identify the adjusting
  dimension or angle. Previews and accepted changes to earlier recorded measurements
  MUST follow the existing confirmation and recheck behavior.
- **FR-005**: With multiple valid compensations, Archi MUST let the user preview and
  select an option before applying it. Each option MUST identify the main adjusting
  dimension or angle and show the affected geometry and resulting changed values.
  Order by proximity along the connected outline. Choices with equal proximity MUST
  follow the current outline order.
- **FR-006**: With zero valid compensations for an otherwise well-formed edit, Archi
  MUST offer to cancel or enter non-physical mode. Entering this mode MUST require
  an explicit action.
- **FR-007**: Non-physical mode MUST keep tentative geometry and conflicts recoverable
  alongside the last validated plan. It MUST permit tentative edits that produce
  collisions or fail to meet locked targets, retain the locked targets, and visibly
  identify the mode and conflicting values or attachments.
- **FR-008**: Archi MUST recheck for a valid resolution when a lock is released or draft
  geometry changes and offer resolution if one is available. A resolution MUST satisfy
  the current draft edit target, the remaining locks, and normal geometry checks.
  The user MUST see the proposed changes and accept the resolution before it replaces
  the validated plan. If several qualify, apply the ordering and choice behavior in FR-005.
- **FR-009**: The user MUST be able to cancel a preview or discard a draft. Cancelling
  preserves the plan or draft being edited. Discarding restores the validated plan
  and the locks at draft entry. Applying a compensation or a resolution MUST be
  undoable as one edit.
- **FR-010**: Local project saves MUST retain lock values and any unresolved draft,
  including the validated plan used for recovery. Projects saved before this feature
  MUST still reopen. Existing right-angle locks remain locks, and previously entered
  dimensions remain measurements until the user locks them.
- **FR-011**: The 3D view MUST show the current validated geometry. While drafting it
  MUST label that it shows the last validated version. Archi MUST prompt the user to
  resolve or discard a draft before exporting a plan as validated geometry.
- **FR-012**: When MCP tools are available, plan reads MUST distinguish the last validated
  plan from an unresolved draft. Write tools MUST use validated editing rules and reject
  writes while a draft is unresolved. The new editing and recovery workflow MUST work offline.

### Key Entities *(include if feature involves data)*

- **Geometry lock**: A side or corner identity, its locked value, and its visible state.
- **Compensation option**: A feasible result, the free dimension or angle that primarily
  absorbs the change, and the affected geometry and readings.
- **Validated plan**: The latest geometry and locks accepted in validated editing.
- **Non-physical draft**: Tentative geometry associated with a validated plan, with
  retained targets, conflicts, and resolution status.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the one-compensation fixtures, every locked dimension and angle keeps
  its displayed value after both a dimension edit and a corner drag. The actual
  compensation is identified each time.
- **SC-002**: In the multiple-compensation fixtures, every offered result satisfies the
  active locks, and all nearer options appear before farther ones. Applying, cancelling,
  and undoing each have the specified effect on project state.
- **SC-003**: In the overconstrained fixture, one blocked edit can be retained as a draft,
  reopened offline, and resolved after a lock is released. The resolution offer appears
  within two seconds of the release and the validated plan changes only on acceptance.
- **SC-004**: At least four of five first-time users identify a locked dimension and
  angle on the drawing and select which free value compensates on their first attempt.
- **SC-005**: Reopening the validated, unresolved, and pre-feature project fixtures
  preserves all expected geometry, current lock values, and recovery state.

## Assumptions

- Scope is the dimensions and angles of a single closed interior room outline. Existing
  thickness, opening, and partition rules participate in physical validation.
- For ranking, measure proximity from the side or corner targeted by the edit, before any
  movement. A side is adjacent to its endpoint corners, and a corner is adjacent to its
  incident sides. The main compensator is the named free side or corner whose value the
  user chooses to adjust. Its result may also move connected geometry to keep the outline joined.
- Non-physical mode is a reversible 2D drafting state. An existing right-angle lock
  becomes an explicit angle lock when a pre-feature project is reopened.
