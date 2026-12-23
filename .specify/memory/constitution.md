# Archi Constitution

## Core Principles

### I. 2D and 3D Home Design

Archi MUST let users draw a dimensioned 2D plan, place furnishings, and inspect the result
in 3D. Both views MUST represent the same project. Archi MUST have its own visual identity
and interface components.

### II. Shared Project Model

The 2D and 3D views, project persistence, and MCP server MUST use the same project model.
An accepted change MUST be visible in both views and when the saved project is reopened.
The model MUST define a canonical length unit and apply explicit conversions to inputs
and outputs.

### III. Local MCP Integration

Archi MUST provide a Model Context Protocol (MCP) server that can run on the same machine
as the editor. An authorized local MCP client MUST be able to discover tools, read a
project, and make supported changes without internet access. Each MCP tool MUST document
its inputs, results, and effects on the project. The editor MUST remain usable without
an MCP client.

### IV. Authorization and Edit Integrity

Every change to a project MUST go through one shared set of described commands and one
shared undo history, whether it comes from the editor, MCP, or a later source. No interface
MAY change a project any other way. A feature that adds a kind of change MUST add it to the
shared commands first.

MCP reads and writes MUST be limited to authorized projects and operations. Editor and
MCP edits MUST follow the same project validation rules. A rejected or failed operation
MUST leave the project in its original state. MCP edits MUST be identifiable and
undoable in the editor.

**Rationale**: When people and agents share the same path, an agent can do whatever the editor
can, with the same checks and the same undo.

### V. Project and Tool Compatibility

Before Archi 1.0, the save format and MCP tools MAY change without a migration, and
features MUST NOT add migration or compatibility code. Every saved project MUST record its
format version. Archi MUST refuse a project in an unsupported format with a clear message
and leave the file unchanged.

From Archi 1.0, changes to the save format MUST preserve the ability to reopen projects
saved with supported versions or provide a documented, verified migration. Breaking changes
to published MCP tools MUST be announced and accompanied by a migration strategy for
affected clients.

**Rationale**: Archi has no released files to protect yet, and compatibility work slows
down the search for the right editor.

### VI. Offline Operation and Plan Portability

Once installed, Archi MUST allow users to create, edit, view in 2D and 3D, save, reopen,
and export a project without an internet connection, account, or remote service.
Users MUST be able to store project files on their own machines.

Archi MUST offer at least one structured data export in an open, documented format
that an independent tool can read. The export MUST preserve units, geometry to scale,
and data for the levels, walls, openings, and furnishings in the project.

### VII. Free by Default

- New walls, corners, angles, and dimensions MUST be unlocked, whether they are drawn,
  typed, created from a template, or added through MCP.
- Only an explicit lock action by the user, or by an MCP client acting for them, MAY create
  a lock. Every lock MUST be visible and removable from the locked element.
- Snapping MUST only affect where a point lands during a gesture. It MUST NOT be saved as a
  lock, constraint, or relationship that restricts later edits. Walls joined by a snap MAY
  stay connected.

**Rationale**: A plan changes constantly while it is being drawn. Locks that users did not ask
for turn ordinary edits into constraint problems.

### VIII. Uninterrupted Dragging

- Dragging an unlocked element MUST show its result continuously, including the effect on
  connected walls and openings.
- A drag MUST NOT open a dialog, chooser, or confirmation, either during the gesture or on
  release.
- When the pointer reaches an invalid position, the element MUST stay at the last valid one
  and follow the pointer again as soon as a valid position is available.
- Releasing MUST commit the displayed result as one undoable edit. Escape MUST cancel the
  drag and restore the plan.
- Trying to drag a locked element MUST show which lock holds it, without a dialog.

**Rationale**: Users find a layout by moving things and looking at the result. Undo is a
better safety net than a question.

### IX. One Stable Screen

- The editor MUST use a fixed set of screen zones, defined by one approved mockup stored in
  the repository and described in `design/README.md`.
- Each feature specification with a user interface MUST name the existing zone that holds
  each new control. Selecting an element MAY change a zone's content but MUST NOT move the
  zones.
- Adding, moving, or removing a zone MUST start with an approved update to the mockup.

**Rationale**: When each feature adds its own panel or menu, the screen becomes cluttered and
users lose track of where things are.

## Product Scope

Specifications MUST connect each feature to a home design or furnishing use case or
to access to those workflows via MCP. For each change to the project model, they MUST
state its expected effects on the 2D and 3D views, project persistence, and affected
MCP tools.

Archi MAY be delivered in increments. A requirement about a capability, such as 3D, MCP,
furnishings, or export, applies from the feature that delivers that capability. Each plan
MUST list the principles that do not apply yet. All principles MUST be met by Archi 1.0.

## Change Validation

Changes to the project model MUST be verified by saving and reopening a project.
Changes to an MCP tool MUST be verified from an MCP client with at least one accepted
call and one rejected call. For a write tool, verification MUST also cover the change
in the editor and its undo.

Changes to drawing or editing MUST be verified in a browser with real pointer gestures.
The checks MUST confirm that a newly drawn room has no locks, that its walls and corners
can be dragged without a dialog, and that one undo restores the plan. Changes to the
interface MUST be compared with the approved mockup.

Release validation MUST include an offline workflow for creating, saving, and reopening a
plan. Once export and MCP are delivered, it MUST also include exporting the plan and a local
MCP call. An independent tool MUST be able to read the export and recover the units,
dimensions, and elements of the reference plan.

## Governance

This constitution takes precedence over project design decisions, plans, and
specifications. Each review MUST verify the principles that apply to the change
and document the checks performed.

An amendment MUST state its rationale, which rules it affects, and which changes are
needed to adopt it. Project maintainers MUST approve an amendment before adoption.

The constitution follows semantic versioning. Removing or incompatibly redefining a
rule requires a major version increment. Adding or substantially strengthening a rule
requires a minor version increment. Clarifying wording without changing obligations
requires a patch version increment.

**Version**: 1.0.0 | **Ratified**: 2026-12-23 | **Last Amended**: 2026-12-23
