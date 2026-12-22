# Feature Specification: Shape Templates

**Feature Branch**: `008-shape-templates`
**Created**: 2026-12-13
**Status**: Draft
**Input**: Elaborate the `plan-templates` capability of OpenSpec change
`mcp-first-plan-editor`: start an empty level from a parametric square, rectangle, L, T, or
U outline, or a blank page, through the editor or an MCP intent tool. Builds on the walls,
inside dimensions, and locks of features 001 to 003 and on the command layer of feature 007.

## Clarifications

### Session 2026-12-22

- Q: Should the T-shape’s stem stay centered and the U-shape’s two arms stay equal, or should users be able to make either footprint asymmetric? → A: Keep the T stem centered and give both U arms the same width and depth.
- Q: Before Archi supports room detection, what identifiers should MCP return when it creates a shape template? → A: Return wall and junction IDs now, and add room IDs when room detection is available.
- Q: If the default arm dimensions produce an invalid L, T, or U outline, should Archi adjust those defaults automatically when a valid fit is possible? → A: Keep the proportional defaults, report which dimensions conflict, and let the caller adjust them.
- Q: Should the 50 cm minimum for a notch in an L, T, or U template be measured before or after wall thickness is added? → A: Measure the 50 cm minimum before adding wall thickness, and require positive clearance afterward.
- Q: When Archi centers a template on the level origin, should it align the center of the outline’s enclosing rectangle or the center of the enclosed floor area? → A: Center the rectangle enclosing the inside-face outline on the level origin.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start a plan from a parametric shape (Priority: P1)

As someone starting a new home plan, I want to pick a common outline shape, enter its
overall size, wall height, and wall thickness, and see the result before I confirm. I want
to get a closed, dimensioned room in seconds instead of drawing every wall by hand.

**Why this priority**: Most homes and rooms start from a simple shape. A template removes
the slowest part of a new plan and produces accurate right angles from the start.

**Independent Test**: With networking disabled, create a new project, choose the rectangle,
enter 1000 × 800 cm, 250 cm height, and 30 cm thickness, validate it, then save, close, and
reopen the project.

**Acceptance Scenarios**:

1. **Given** a new project or an empty level, **When** I open the template choice, **Then**
   I can pick square, rectangle, L-shape, T-shape, U-shape, or blank page, and each shape
   shows a live dimensioned preview of the outline it will create.
2. **Given** the L-shape is selected, **When** I look at the preview, **Then** it shows an
   L outline with its overall length and width labelled. Changing a parameter updates the
   preview immediately.
3. **Given** a rectangle of 1000 × 800 cm with 250 cm height and 30 cm thickness, **When** I
   validate it, **Then** the active level contains four walls of that height and thickness,
   joined at four corners into one closed room outline, and the 2D view fits it on screen.
4. **Given** the square, **When** I enter its side, **Then** length and width are the same
   value and only one size field is shown.
5. **Given** the blank page, **When** I validate it, **Then** the level stays empty, no edit
   is recorded, and I can start drawing walls by hand.
6. **Given** an open template choice, **When** I cancel it, **Then** the project and its undo
   history are unchanged.

---

### User Story 2 - Keep template values within realistic bounds (Priority: P1)

As someone entering template dimensions, I want the editor to tell me immediately when a
value is outside a realistic range, and to name the limit, so I can fix it before creating
any walls.

**Why this priority**: A clear bound prevents absurd geometry and saves the user from
undoing and retrying.

**Independent Test**: Enter one value below and one above each bound and check the messages
and the validate action. Then enter each exact bound and validate successfully.

**Acceptance Scenarios**:

1. **Given** the template form, **When** I enter a wall thickness of 250 cm, **Then** the
   field shows that the maximum is 200 cm and the template cannot be validated.
2. **Given** the template form, **When** I enter a length of 40 cm, a width of 12,000 cm,
   or a height of 50 cm, **Then** each field names its bound: 50 cm minimum, 10,000 cm
   maximum, and 60 cm minimum, and validation stays unavailable.
3. **Given** values exactly at the bounds, such as a 50 cm length, a 600 cm height, and a
   1 cm thickness, **When** they leave a valid outline, **Then** the template can be
   validated.
4. **Given** an L-shape 300 cm wide whose arm is 280 cm wide, **When** I try to validate,
   **Then** the form explains that the remaining notch is narrower than 50 cm, names the
   two conflicting values, and creates nothing.
5. **Given** a U-shape with a 60 cm notch between the outline reference faces, **When** I
   validate with 10 cm wall thickness, **Then** the template is accepted if the remaining
   dimensions are valid, and the 3D view shows 40 cm of clear space between the facing walls.
   With 30 cm wall thickness, the form identifies that the walls close the notch and
   creates nothing.

---

### User Story 3 - Shape and orient L, T, and U outlines (Priority: P2)

As someone planning a house with wings, I want to size the arms of an L, T, or U outline
and mirror the footprint so it matches the site I have in mind.

**Why this priority**: Overall size alone cannot describe a winged footprint, and the notch
is often on a specific side of the site.

**Independent Test**: Choose the L-shape, change one arm width, mirror horizontally, then
vertically, and validate. Check the wall count and the notch position.

**Acceptance Scenarios**:

1. **Given** the L, T, or U shape, **When** I open its parameters, **Then** I see arm
   dimensions with defaults derived from the overall size, and the preview labels them. The
   T stem stays centered as its width changes, and changing a shared U arm dimension
   changes both arms equally.
2. **Given** arm defaults that I have not edited, **When** I change the overall length or
   width, **Then** the arm defaults follow the new size using the specified proportions and
   any arm value I typed stays as entered. If those values conflict, the form identifies the
   conflicting dimensions and keeps validation unavailable until I resolve them.
3. **Given** the L-shape, **When** I mirror it horizontally, **Then** the preview shows the
   notch on the opposite side. Mirroring vertically moves the notch to the other end.
4. **Given** the square or rectangle, **When** I view the orientation controls, **Then**
   mirroring is not offered because it would not change the outline. For the T and U,
   the mirror control flips the outline end to end and preserves its left-to-right symmetry.
5. **Given** a validated L, T, or U, **When** I inspect the outline, **Then** the L has
   six walls, and the T and U each have eight, joined in one closed outline. On each axis,
   the minimum and maximum inside-face coordinates are equally distant from the level
   origin, including after mirroring.

---

### User Story 4 - Edit a template like a hand-drawn plan (Priority: P1)

As someone who started from a template, I want to adjust the result with the same tools I
use for hand-drawn walls, and undo the whole template in one step if I picked the wrong
shape.

**Why this priority**: A template is a starting point. It must not lock the user into a
special kind of geometry with different rules.

**Independent Test**: Validate a 1000 × 800 cm rectangle, drag one corner, enter an inside
dimension, lock an angle, add a partition, then undo back to the empty level.

**Acceptance Scenarios**:

1. **Given** a validated 1000 × 800 cm rectangle, **When** I drag one corner, **Then** the
   walls behave as a hand-drawn outline under the existing dimension, lock, and compensation
   rules of features 001 to 003.
2. **Given** a validated template, **When** I enter an inside dimension, change a thickness,
   split a wall with a new partition, or delete a wall, **Then** the result matches the same
   edit on an identical hand-drawn outline.
3. **Given** a validated template, **When** I undo once, **Then** every wall, junction, and
   the room outline created by the template disappear and the level is empty again. Redo
   restores them with the same identifiers.
4. **Given** a validated template, **When** I save, close, and reopen the project offline,
   **Then** it reopens as ordinary walls with the same positions, thicknesses, and heights.

---

### User Story 5 - Create a template from an MCP client (Priority: P2)

As someone using an assistant, I want it to create the starting outline from a shape and
dimensions I describe, with the same choices and limits as the editor.

**Why this priority**: Describing a footprint in words is a natural first step for an
assistant, and it saves many element-level commands.

**Independent Test**: With an edit grant, dry-run and then apply an L-shaped template
through the template intent tool, undo it in the editor, and submit an out-of-range request.

**Acceptance Scenarios**:

1. **Given** an empty level and an edit grant, **When** an agent calls the template intent
   tool with shape L, overall dimensions 1000 × 1000 cm, height 250 cm, and wall thickness
   30 cm, **Then** one L-shaped outline with six walls is created as one undoable edit, and
   the result lists the wall and junction identifiers and the new revision. Once room
   detection is available, it also lists the detected room's identifier.
2. **Given** an agent request for a rectangle 20 cm long, **When** it calls the tool,
   **Then** the call is rejected with `INVALID_ARGUMENT` naming the 50 cm minimum, and the
   project is unchanged.
3. **Given** the same template request as a dry run, **When** the agent submits it, **Then**
   it receives the walls and dimensions that would be created and the project is unchanged.
4. **Given** a template created by an agent, **When** I undo in the editor, **Then** the
   whole template is removed in one step and the editor identifies the undone edit as coming
   from that client.
5. **Given** the template command in the command catalog, **When** an agent submits it
   through `archi_apply`, **Then** it behaves exactly like the intent tool.

### Edge Cases

- A template request on a level that already contains walls is rejected with a reason
  naming the existing walls. The user can delete them or, once levels exist, use an empty
  level.
- Typed values are stored to the nearest millimetre. The preview shows the rounded value
  before validation, and values below 1 mm of precision do not change the result.
- An arm or notch that measures less than 50 cm between the outline reference faces, or
  spans the whole outline in that direction, is rejected with the conflicting parameters
  named.
- A combination of thickness, size, and arm values that would make walls overlap, close
  a notch, or eliminate inside space in any part of the outline is rejected, even when
  each value is within its bounds.
- A mirror request for a shape or axis that does not change the outline is rejected through
  MCP with `INVALID_ARGUMENT`, and the control is not offered in the editor.
- With networking disabled, choosing, previewing, validating, editing, saving, reopening,
  exporting, and the MCP intent tool all work.
- While a non-physical draft is unresolved, validating a template is rejected as any other
  validated edit, following feature 002.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the user creates a project, or an empty level is active, the editor MUST
  offer these starting shapes: square, rectangle, L-shape, T-shape, U-shape, and blank page.
  Each shape MUST show a live dimensioned preview that updates as parameters change.
- **FR-002**: Every template MUST accept an overall length and width from 50 cm to
  10,000 cm, a wall height from 60 cm to 600 cm, and a wall thickness from 1 cm to 200 cm.
  The square MUST use one value for length and width. A value outside its bound MUST be
  rejected with a message that names the bound, and the template MUST NOT be validated.
  The overall length and width MUST measure the inside faces of the outline. Wall
  thickness MUST grow the footprint outward, so a 1,000 cm length with 30 cm walls shows a
  1,000 cm inside dimension and a 1,060 cm outside dimension. This matches the
  inside-face measuring convention of feature 001 and the reference planner.
- **FR-003**: The L, T, and U shapes MUST expose arm dimensions with defaults derived
  from the overall size. The T stem MUST remain centered across the bar. The U MUST use
  one shared width and depth for both arms. These rules MUST apply to editor and MCP
  inputs. Untouched defaults MUST follow the specified proportions as the overall size
  changes. Explicitly entered arm dimensions MUST retain their values. If the combination
  is invalid, the editor and MCP MUST identify the conflicting dimensions and require the
  caller to adjust them. Each arm and notch MUST measure at least 50 cm between the
  outline reference faces, before adding wall thickness. With wall thickness applied, every
  notch MUST retain positive clear space between its facing walls. The walls MUST leave
  positive inside space throughout the outline without overlapping.
- **FR-004**: Before validation, the L MUST support both mirror directions. The T and U
  MUST support end-to-end mirroring, which reverses their depth direction, and retain
  left-to-right symmetry. The square and rectangle MUST offer no mirror controls. The
  preview MUST show the mirrored outline.
- **FR-005**: Validating a template MUST create ordinary walls, junctions, and one closed
  room outline on the active level as one undoable edit. The square and rectangle MUST
  create four walls, the L six, and the T and U eight. Adjacent walls MUST meet
  perpendicularly at every corner. Every wall MUST use the chosen height and thickness,
  and each wall's room-side face MUST be its reference face. The rectangle enclosing the
  inside-face outline MUST be centered on the level origin for every allowed orientation.
  The blank page MUST create no geometry and no edit.
- **FR-006**: Template geometry MUST be editable exactly like hand-drawn geometry under the
  dimension, lock, compensation, split, deletion, and endpoint rules of features 001 to
  003. The template MUST NOT record measurements or locks, and the project MUST NOT keep a
  template link after validation.
- **FR-007**: A template MUST only be validated on a level without walls. A request on a
  level with walls MUST be rejected with a reason and leave the plan unchanged.
- **FR-008**: The template MUST be a command in the command catalog of feature 007 and an
  MCP intent tool with the same parameters, bounds, mirroring, and results. A rejected
  request MUST return `INVALID_ARGUMENT` naming the violated bound or conflicting values.
  The tool MUST support dry run. The intent tool and `archi_apply` MUST return the
  created wall and junction identifiers on apply. Once feature 009 adds room detection,
  both MUST also return the detected room's identifier. Until then, the closed room
  outline has no separate identifier.
- **FR-009**: The 2D view MUST show the validated outline with its inside dimensions and fit
  it on screen. The 3D view MUST show the walls at the chosen height and thickness without
  saving. Saving and reopening MUST restore the walls and junctions as ordinary geometry,
  exports MUST contain them as ordinary walls, and MCP reads MUST report them.
- **FR-010**: Templates MUST work offline. Rejected, cancelled, and blank-page templates
  MUST leave the project, its revision, and its undo history unchanged.

### Key Entities *(include if feature involves data)*

- **Shape template**: A named starting shape (square, rectangle, L, T, U, or blank page)
  that produces an outline from parameters. It is not stored in the project.
- **Template parameters**: Overall length and width, wall height, wall thickness, arm
  dimensions for L, T, and U (shared by both U arms), and mirroring.
- **Template preview**: The dimensioned outline shown before validation.
- **Template result**: The ordinary walls, junctions, and closed room outline created by
  one validated template. The result identifies the walls and junctions and includes the
  room identifier once room detection is available.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For each shape with default parameters, the validated outline has the stated
  wall count (4, 4, 6, 8, 8), perpendicular adjacent walls at every corner, and overall
  dimensions equal to the entered values to the nearest millimetre. The midpoint between
  the two inside-face coordinate extremes on each axis equals the level origin's
  coordinate on that axis.
- **SC-002**: 100% of out-of-range fixtures, covering one value below and one above each of
  the four bounds, are rejected in the editor and through MCP with a message naming the
  bound. All values exactly at a bound are accepted when they leave a valid outline.
- **SC-003**: The same corner drag, inside dimension edit, and wall split applied to a
  1000 × 800 cm template rectangle and to an identical hand-drawn rectangle produce the
  same geometry and the same rejections.
- **SC-004**: In a usability check with five first-time users, at least four create a
  mirrored L-shaped outline of 1000 × 800 cm with 250 cm walls within two minutes without
  assistance.
- **SC-005**: With networking disabled, a template created by an MCP client is visible in
  2D and 3D, removed by one undo, restored by redo, saved, reopened, and exported with the
  same wall count, positions, heights, and thicknesses.

## Assumptions

- Default arm values are half the overall dimension for the arms of the L, one third of the
  overall length for the stem of the T and for each arm of the U, and half the overall
  width for the bar of the T and the base of the U.
- Templates are axis-aligned when created. Rotating a plan is outside this feature.
- User-controlled template placement is outside this feature.
- Template walls use the wall kind of feature 009 with the thickness entered in the form.
  Until rooms are detected (feature 009), the template forms a closed room outline as in
  feature 001.
- Until multiple levels exist (feature 013), the empty level is the project's single level.
