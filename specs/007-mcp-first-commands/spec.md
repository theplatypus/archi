# Feature Specification: MCP-First Command Layer

**Feature**: `007-mcp-first-commands`
**Created**: 2026-12-22
**Status**: Draft
**Input**: Elaborate the `editor-commands` and `mcp-server` capabilities of OpenSpec change
`mcp-first-plan-editor`: route every plan edit through one named, validated, undoable command
layer shared by the editor and MCP, and expose it to agents through a small MCP tool surface.
Builds on the editing and local MCP behavior of features 001 through 004 and the
read-only editor history of feature 006.

## Clarifications

### Session 2026-12-22

- Q: Can an MCP client start, edit, or resolve an unfinished geometry draft, or must the user do that in the editor? → A: MCP clients can manage drafts through the same commands as the editor.

- Q: Can an MCP client with a walls-only grant delete a wall if doing so also deletes its doors or windows? → A: Deleting a wall and its hosted openings requires both wall and opening permissions.

- Q: What should happen to an active read-write grant created before the new command catalog becomes available? → A: Keep existing reads and legacy writes authorized. Require a new grant for expanded access.

- Q: While a geometry draft is unresolved, what should an MCP client see in a 2D snapshot? → A: Show the validated plan by default and offer an explicit, labeled draft snapshot.

- Q: Which higher-level MCP tools, if any, should 007 ship alongside the general tool that runs editor commands? → A: Ship the general command tool and guided prompts. Add task-specific editing tools in later features.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Let an agent make a multi-step change safely (Priority: P1)

As someone working with a local MCP client, I want my assistant to propose a change that
spans several elements, check its effects before committing, and apply it in one piece. If
any part of the change is invalid, I want nothing to change, so I never end up with half an
edit in my plan.

**Why this priority**: Real design tasks touch several elements at once. An agent can only
work reliably if it can preview a change and rely on all-or-nothing application.

**Independent Test**: With networking disabled, connect a local client over stdio with an
edit grant. Dry-run a batch that adds a partition and moves a door, read the plan, then
submit the same batch with the returned revision. Submit a second batch whose last command
is invalid and confirm that the revision and plan are unchanged.

**Acceptance Scenarios**:

1. **Given** an open project at revision 12, **When** the agent dry-runs a batch that adds
   three walls and places a door, **Then** it receives the validation outcome and lists of
   the elements that would be created, modified, and deleted, and of the dimensions that
   would change. A following read still reports revision 12 and the unchanged plan.
2. **Given** a valid batch of five commands, **When** the agent submits it with expected
   revision 12, **Then** all five take effect as one edit, the revision becomes 13, and
   the result lists the identifiers of the created and changed elements.
3. **Given** a batch that adds three walls and then places a door at an invalid position,
   **When** the agent submits it, **Then** none of the walls or the door are added, the
   revision and undo history are unchanged, and the error gives the failing command's
   index, a stable code, and a reason that names the conflicting elements.
4. **Given** an agent that read revision 12, **When** the user makes an edit producing
   revision 13 and the agent then submits a batch with expected revision 12, **Then** the
   batch is rejected with `STALE_REVISION` and the user's edit is preserved.
5. **Given** a dry run of a wall thickness change on a wall that hosts a partition
   attachment, **When** the result is returned, **Then** it lists the wall and the attached
   partition as modified and reports any inside dimension that would change.

---

### User Story 2 - Get the same rules and one undo history for every edit (Priority: P1)

As someone editing a plan alongside an assistant, I want my edits and the assistant's edits
to follow exactly the same rules. I want to see which edits came from the assistant and
undo any of them from the editor, in the order they happened.

**Why this priority**: The constitution requires identical validation and undoable MCP
edits. Users can only trust an assistant if its edits are visible and reversible.

**Independent Test**: Submit the same invalid opening placement from the editor and through
MCP and compare the rejections. Let the agent place a door, then make an editor edit, and
undo twice from the editor.

**Acceptance Scenarios**:

1. **Given** an opening placement that extends past its host wall, **When** the editor and
   an MCP client each submit it, **Then** both receive the same error code and reason and
   the project is unchanged.
2. **Given** any editor action that changes the plan, such as moving a wall end, placing a
   window, or entering an inside dimension, **When** it is accepted, **Then** it is recorded
   as the corresponding named command with its inputs and the resulting revision. The same
   command submitted through MCP produces the same plan.
3. **Given** an agent edit followed by a user edit, **When** I undo twice in the editor,
   **Then** the user edit is undone first and the agent edit second. The editor identifies
   the second undone edit as coming from that client, and the next MCP read no longer
   contains it.
4. **Given** an accepted MCP batch, **When** I undo once, **Then** the whole batch is
   reverted in one step. Redo reapplies it with the same element identifiers.
5. **Given** an edit that would change a previously entered measurement or that has several
   valid compensations, **When** it arrives through MCP without the required confirmation
   or compensation choice, **Then** it is rejected with a reason that lists the affected
   measurements or the available choices, and the plan is unchanged. Resubmitting with the
   confirmation or a listed choice applies the same result the editor would apply.
6. **Given** an agent edit at the top of the history, **When** that agent calls
   `archi_undo`, **Then** its edit is reverted and `archi_redo` reapplies it. **Given** a
   user edit or another client's edit on top of the agent edit, **When** the agent calls
   `archi_undo`, **Then** the call is rejected with `NOT_OWN_EDIT` and the plan is
   unchanged.

7. **Given** a client authorized for draft editing, **When** it explicitly enters a draft,
   edits tentative geometry, and accepts a valid resolution through MCP, **Then** the editor
   shows the same draft conflicts and resulting validated plan as it would for those actions
   in the editor. Applying the resolution is one undoable edit.

---

### User Story 3 - Discover and read the plan as an agent (Priority: P2)

As an assistant connected to Archi, I want to discover the available commands and their
inputs, read the plan and its elements, and use ready-made task prompts, so I can plan a
change without guessing.

**Why this priority**: An agent needs precise inputs, units, and rules before it can edit
correctly. A small tool list with a detailed command catalog keeps tool selection reliable.

**Independent Test**: List the tools, prompts, and resources. Read the command catalog,
the project summary, the level, and one element, and check that every length is in the
stated canonical unit.

**Acceptance Scenarios**:

1. **Given** a connected client, **When** it lists tools, **Then** it sees `archi_apply`,
   `archi_list_commands`, the plan, level, and element read tools, `archi_snapshot`,
   `archi_undo`, `archi_redo`, and the three legacy tools. Each tool publishes input and
   output schemas, units, effects, error codes, and whether it is read-only.
2. **Given** a connected client, **When** it calls `archi_list_commands` or reads the
   command catalog resource, **Then** each command entry gives its name, version, input
   schema with units, validation rules, effects, result, capability, and read-only flag.
3. **Given** a project with valid unsaved edits, **When** the client reads the project
   summary, the level resource, or an element by identifier, **Then** it receives the
   current state at the reported revision, with lengths in millimetres and the unit stated.
4. **Given** a connected client, **When** it lists prompts, **Then** it finds prompts to
   survey an existing room from measurements, lay out a new floor from a description,
   furnish a room, and review a plan for accessibility clearances, each with a name, a
   description, and declared arguments. The editing prompts guide the client through
   the command catalog, dry run, and apply using the published tools.

---

### User Story 4 - Let an agent check its work visually (Priority: P2)

As an assistant that has just edited a plan, I want to receive an image of the 2D plan so I
can check the result the way a person would, even when no editor tab is open.

**Why this priority**: Structured reads do not reveal every layout problem. A picture lets
an agent catch overlaps and odd proportions before the user does.

**Independent Test**: Close every editor tab, request a 2D snapshot of the reference room
through MCP, and compare it with the plan shown when the editor is reopened.

**Acceptance Scenarios**:

1. **Given** a project with unsaved edits, **When** the agent requests a 2D plan snapshot
   for a chosen level and image size, **Then** it receives a PNG image as MCP image content that shows
   the current revision, together with that revision number.
2. **Given** a snapshot request that hides the dimension and furniture layers, **When** the
   image is returned, **Then** those layers are absent and the walls and openings remain.
3. **Given** no connected editor tab, **When** the agent requests a 2D snapshot, **Then**
   the snapshot is produced. **When** it requests a 3D or elevation view that this release
   cannot render, **Then** it receives `VIEW_UNAVAILABLE` naming the 2D alternative.
4. **Given** an unresolved draft with tentative geometry, **When** the agent requests a
   2D snapshot with no draft selection, **Then** it receives the last validated plan.
   **When** the agent explicitly requests the draft, **Then** it receives the tentative
   geometry as a PNG labeled as an unresolved draft.

---

### User Story 5 - Keep the editor and agents in sync (Priority: P2)

As someone editing while an assistant is connected, I want my changes to reach the
assistant and its changes to appear in my 2D and 3D views immediately, without reloading.

**Why this priority**: Working side by side only makes sense if both parties see the
current plan.

**Independent Test**: Subscribe a client to the level resource. Delete a wall in the editor
and confirm the notification. Change a wall height through MCP and watch both views update.

**Acceptance Scenarios**:

1. **Given** a subscribed client, **When** I delete a wall in the editor, **Then** the
   client receives an update notification for the affected level resource.
2. **Given** an open editor with 2D and 3D views, **When** an MCP batch changes a wall
   height, **Then** both views update from the same change event without a reload, and the
   2D view marks the edit as coming from that client.
3. **Given** a subscribed client, **When** I undo or redo an edit of any origin, **Then**
   the client receives an update notification and its next read reports the new revision.

---

### User Story 6 - Control what an agent may do (Priority: P2)

As the owner of a plan, I want to grant an assistant read access, full edit access, or edit
access limited to named capabilities, and to see and revoke those grants at any time.

**Why this priority**: Scoped, revocable access keeps the user in control as the set of
agent-reachable commands grows.

**Independent Test**: Create a read grant and an edit grant limited to openings. Call a
wall command with each, then revoke the second grant from the editor and retry an opening
command.

**Acceptance Scenarios**:

1. **Given** a client holding a read grant, **When** it calls `archi_apply` with any edit
   command, **Then** the call is rejected with `ACCESS_DENIED` and the project is unchanged.
2. **Given** a grant limited to openings, **When** the client submits a batch containing an
   opening move and a wall move, **Then** the whole batch is rejected with `ACCESS_DENIED`
   naming the out-of-scope command, and nothing changes.
3. **Given** two active grants, **When** I open the grant list in the editor, **Then** I see
   each grant's client label, project, scope, and creation time. **When** I revoke one,
   **Then** its next call is rejected and the other grant keeps working.

4. **Given** a walls-only grant and a wall with a hosted door, **When** the client submits
   or dry-runs a deletion that would also delete the door, **Then** it receives
   `ACCESS_DENIED` identifying the missing opening permission. The same deletion succeeds
   with both permissions if it passes validation.
5. **Given** a still-valid legacy read-write grant, **When** its client reads the plan,
   moves a door, or slides an eligible partition with hosted openings, **Then** the existing permissions still
   apply. A command that would add a wall is rejected with `ACCESS_DENIED` until the user
   creates a grant that permits it.

---

### User Story 7 - Keep existing MCP clients working (Priority: P3)

As someone with a client written for the first Archi MCP tools, I want it to keep working
after this change and to be told which tools to use instead.

**Why this priority**: The constitution requires a migration path for published tools.

**Independent Test**: Run the existing `archi_get_plan`, `archi_move_door`, and `archi_slide_partition` contract tests
against this release and inspect the deprecation notices.

**Acceptance Scenarios**:

1. **Given** a client written for `archi_move_door`, **When** it moves a door with a valid
   offset and expected revision, **Then** the door moves as before, the edit is undoable in
   the editor, and the response flags the tool as deprecated and names `archi_apply` with
   the `opening.move` command as its replacement.
2. **Given** a client written for `archi_get_plan`, **When** it reads the plan with the
   inputs it used before, **Then** it receives the same plan versions as before and a
   deprecation notice naming the replacement read tools and resources.
3. **Given** a client written for `archi_slide_partition`, **When** it submits a valid
   partition slide, **Then** it receives the existing result and a deprecation notice
   naming the equivalent command in `archi_apply`. A changing slide is undoable in the
   editor. A zero-displacement slide retains its existing no-op behavior.
4. **Given** an invalid legacy move, **When** the client submits it, **Then** it receives
   the same error code it received before this change.

### Edge Cases

- An empty batch, a batch with an unknown command, a command with an unsupported version,
  or input with unknown properties is rejected as a whole with `INVALID_ARGUMENT`. A batch
  larger than the documented maximum size is rejected without evaluating any command.
- A later command in a batch can refer to an element created earlier in the same batch.
  A reference to an element that the batch has already deleted fails at that command.
- While a non-physical draft is unresolved, edits and dry runs that require validated
  geometry fail with `DRAFT_UNRESOLVED`. Draft commands and their dry runs remain available
  with the appropriate edit scope. Plan reads still return the last validated geometry and
  indicate that a draft exists. Draft inspection exposes the tentative geometry, conflicts,
  and resolution choices to clients so they can perform the same workflow as the editor.
- An edit submitted without an expected revision is validated against the state at the
  moment it runs in the queue, after any edit that arrived first.
- A grant revoked while a call is waiting in the queue causes that call to be rejected when
  it runs. Stopping the local service invalidates all grants and leaves saved files intact.
- If the transport fails before a response arrives, the client cannot tell a rejected call
  from a committed one. A read reports the current revision, so the client can check before
  retrying.
- A new committed edit clears the redo steps of every origin. A cancelled, rejected, or
  no-op edit preserves the history and its available redo steps, as in feature 006.
- An agent whose own edit sits under a later user edit cannot undo it through MCP. It can
  submit a new edit that reverses its change, which the user can then undo like any other.
- With networking disabled, the editor, the stdio transport, every tool, resource, prompt,
  2D snapshot, and notification work. With no MCP client connected, the editor remains
  fully usable and records only editor-origin edits.
- A dry run, read, snapshot, or rejected call never changes the revision, the undo history,
  or the dirty state of the project.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST express every change to a project as a named, versioned
  command with documented typed inputs, units, validation rules, effects, result, and
  capability. The editor MUST change the project only through these commands, and no
  editor action may produce a change that no command can reproduce. This covers the
  survey, lock, compensation, draft, topology, opening, and furniture edits of features
  001 through 004.
- **FR-002**: The system MUST apply identical validation to a command whatever its origin:
  editor, MCP, import, or migration. A rejected command MUST leave the project, its undo
  history, and its revision unchanged and MUST return a stable machine-readable code and
  a human-readable reason that identifies the conflicting elements.
- **FR-003**: An edit that the editor would confirm with the user or let the user choose,
  such as changing a recorded measurement or selecting one of several compensations, MUST
  carry that confirmation or choice as command input. Without it the command MUST be
  rejected with the affected measurements or available choices listed. The editor's
  confirmation and choice dialogs MUST supply the same input.
- **FR-004**: The system MUST accept an ordered batch of commands and apply it as one
  atomic edit. If any command fails, none MUST take effect and the error MUST give the
  failing command index. A batch that commits a change MUST form one undo step and one
  revision increment.
- **FR-005**: Callers MUST be able to dry-run a command or batch against the current
  revision. A dry run MUST return the validation outcome, the created, modified, and
  deleted elements, the dimensions that would change, and any warnings, and MUST NOT modify
  the project, its revision, or its undo history. Editor previews of an edit's effects,
  such as the wall deletion summary, MUST report the same effects as a dry run.
- **FR-006**: Each command or batch that commits a change, and each successful undo or
  redo, MUST increment the project revision. A no-op MUST preserve the revision. A
  command or batch MAY carry an expected revision. A mismatch MUST be rejected
  with `STALE_REVISION`. Edits of every origin MUST run one at a time in arrival order.
- **FR-007**: The system MUST record the origin of each accepted edit: editor, the MCP
  client identity from its grant, or import. Undo and redo MUST operate on one shared,
  linear history containing edits of every origin. The editor MUST show the origin of MCP
  edits in History, on the drawing's edit indicator, and on the undo and redo actions.
  The editor MAY undo and redo any step. An MCP client with edit scope MAY undo or redo only a step
  whose origin is its own grant and that is next in the shared history. Otherwise the
  call MUST be rejected with `NOT_OWN_EDIT`, and with nothing to undo or redo it MUST be
  rejected with `NOTHING_TO_UNDO` or `NOTHING_TO_REDO`. An agent can therefore revert its
  own last edit but never silently revert the user's or another client's work.
- **FR-008**: The system MUST emit a change event for each committed edit and each successful
  undo or redo. The event MUST contain the new revision, the origin, and the identifiers
  of affected elements. The 2D view, 3D view, editor History, and MCP notifications MUST
  be driven by these events.
- **FR-009**: The MCP server MUST cover every editor command through the `archi_apply`
  tool, which takes an ordered batch of commands with optional `dryRun` and
  `expectedRevision`. A command added to the editor MUST be reachable through MCP in the
  same release, and a release check MUST fail if any command is missing. This supersedes
  feature 002's blanket restriction on MCP writes while a draft is unresolved. Authorized
  MCP clients MUST be able to explicitly enter draft mode, edit or discard the draft, and
  accept a valid resolution through the same commands and validation rules as the editor.
  An invalid resolution MUST leave the draft and validated plan unchanged.
- **FR-010**: The MCP server MUST keep its tool list small. It MUST provide `archi_apply`,
  `archi_list_commands`, read tools for the plan, a level, and an element by identifier,
  `archi_snapshot`, and `archi_undo` and `archi_redo` with optional `expectedRevision`.
  It MUST also retain the three legacy tools defined in FR-018. This is the complete tool
  list for 007. Task-specific editing tools belong to later features. When introduced,
  each MUST compile to one atomic batch, support dry run, and return the identifiers of
  created or changed elements.
- **FR-011**: Every tool MUST publish an input schema, an output schema, units, effects,
  error codes, and whether it is read-only. Successful results MUST be returned as
  structured content with the same result encoded as text, as in feature 001.
- **FR-012**: The MCP server MUST expose read-only resources for the project summary, each
  level, the element lists, the project format schema, and the command catalog. Resources
  for rooms and the asset catalog MUST be added under the same rules by the features that
  deliver them. Resource contents MUST use millimetres for lengths and state the unit.
- **FR-013**: `archi_snapshot` MUST render the current revision of the 2D plan, including
  unsaved edits, as a PNG returned as MCP image content with the revision number. Callers
  MUST be able to choose the level to frame, the image size within documented bounds,
  and layer visibility. While a draft is unresolved, snapshots MUST show the last
  validated plan by default. Callers MUST be able to request the tentative geometry explicitly.
  The resulting PNG MUST visibly identify it as an unresolved draft. Both snapshot modes
  MUST work without a connected editor tab. A request for a view this release cannot render
  MUST return `VIEW_UNAVAILABLE` naming the 2D alternative.
- **FR-014**: The MCP server MUST publish prompts to survey a room from measurements, lay
  out a floor from a description, furnish a room, and review a plan for accessibility
  clearances, each with a name, description, and declared arguments. A prompt MUST only
  direct the agent to tools available in the same release. Editing prompts MUST guide
  the client to discover commands, dry-run an edit, and apply it through `archi_apply`.
- **FR-015**: The MCP server MUST notify subscribed clients when a resource changes because
  of any edit, undo, or redo, whatever its origin.
- **FR-016**: MCP access MUST require a grant that the user created for one open project.
  A grant MUST carry one scope: read, edit, or edit limited to named capabilities. Edit
  scopes include reads. Users MUST be able to list and revoke grants in the editor. A
  revoked, foreign-project, or out-of-scope call MUST be rejected with `ACCESS_DENIED`
  without changing the project. Authorization MUST cover each requested command and each
  capability affected by its direct or cascading plan changes. If any capability is
  missing, the entire operation MUST fail with `ACCESS_DENIED` identifying the missing
  capability. The rule applies to batches, dry runs, legacy writes, undo, and redo.
  A still-valid legacy read-write grant MUST retain its prior read and write permissions,
  including the existing door move and partition slide operations and their previously
  permitted effects, such as moving the slide target's hosted openings. The user MUST
  create a new grant to authorize additional operations. Existing grant expiration and
  revocation rules still apply.
- **FR-017**: The MCP server MUST support the stdio transport for local clients offline.
  Grant tokens MUST stay out of tool arguments, logs, project files, and exports.
- **FR-018**: `archi_get_plan`, `archi_move_door`, and `archi_slide_partition` MUST remain
  available with their existing inputs, results, and error codes. `archi_move_door` MUST run
  as `opening.move`, and `archi_slide_partition` MUST run as the same command used by the
  editor for Slide. All three tools MUST flag their responses as deprecated and name their
  replacements for at least one minor release. The release notes MUST give the migration path.
- **FR-019**: Accepted edits of every origin MUST appear in both views, in saves, and in
  exports exactly as editor edits do. An MCP edit MUST leave the saved file unchanged until
  the user saves, as in feature 001.
- **FR-020**: This feature MUST introduce Archi Plan format v3, carried in project envelope
  version 4. It is a skeleton that later features extend additively through documented
  minor revisions: a list of levels, holding one level for migrated plans. Opening any
  earlier project file (envelope versions 1 to 3, with plan v1 or v2) MUST migrate it
  without loss of geometry, openings, furniture, locks, measurement status, or unresolved
  drafts. Before the first overwrite, Archi MUST keep a backup of the original file, and
  MUST abort the save if the backup fails. A file declaring a newer minor revision than
  the running release supports MUST be refused with a message naming the required
  version, and the file MUST be left untouched. `archi_get_plan` MUST keep serving plan v1
  and v2 to clients that request them.

### Key Entities *(include if feature involves data)*

- **Command**: A named, versioned operation with typed inputs and units, validation rules,
  effects, result, capability, and read-only flag.
- **Command catalog**: The published list of all commands with their schemas, shared by
  the editor and MCP.
- **Batch**: An ordered list of commands applied as one atomic edit, optionally as a dry
  run and with an expected revision.
- **Change set**: The created, modified, and deleted elements and changed dimensions of an
  edit or dry run.
- **Revision**: A counter of the open project that increases with every accepted edit,
  undo, and redo.
- **Edit origin**: The editor, an identified MCP client, or an import.
- **History entry**: One undoable step holding an accepted command or batch and its origin.
- **Change event**: The notice of an accepted edit, undo, or redo, with revision, origin,
  and affected element identifiers.
- **MCP access grant**: A user-created permission for one client on one open project, with
  a read, edit, or capability-limited edit scope.
- **Snapshot**: A rendered PNG image of the plan at a reported revision.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The release parity check finds 100% of editor commands reachable through
  MCP, and fails when run against a fixture that adds one uncovered command.
- **SC-002**: For the reference edits of features 001 through 004 and ten invalid fixtures, the
  same command submitted from the editor and through `archi_apply` yields identical plans
  for every accepted case and identical error codes for every rejected case.
- **SC-003**: A ten-command batch whose last command fails leaves zero elements changed and
  the revision unchanged. An accepted five-command batch increments the revision by
  exactly one and is fully reverted by one undo.
- **SC-004**: An MCP edit is visible in both the 2D and 3D views within one second without
  a reload, and a subscribed client receives the notification for an editor edit within
  one second.
- **SC-005**: With networking disabled, a stdio client completes a scripted session: list
  tools, read the plan, dry-run, apply, take a 2D snapshot, and receive one rejection for
  each of `ACCESS_DENIED`, `STALE_REVISION`, and `INVALID_ARGUMENT` with zero project
  changes. Tool discovery returns exactly the 11 tools defined by FR-010 and FR-018.
- **SC-006**: Existing contract tests for the three legacy tools pass unchanged, and every
  legacy response carries a deprecation notice naming its replacement.
- **SC-007**: In a usability check with five users, at least four identify which edit came
  from an MCP client and undo it from the editor within 30 seconds on their first attempt.
- **SC-008**: A 2D snapshot of the reference room is returned within two seconds with the
  current revision, and shows all walls, openings, and furniture items of the reference
  plan in their positions.

## Assumptions

- The undo history, revision numbers, and origin markers belong to the open project
  session. Saving records the accepted plan, and reopening starts a new history at the
  reopened state.
- Feature 007 delivers the command layer, the local tool surface, and 2D snapshots.
  Task-specific editing tools, room and catalog resources, and 3D snapshots follow in
  later features. Room-based snapshot framing follows when room resources are available.
- Streamable HTTP transport and hosted-mode authorization are outside feature 007.
  This feature keeps the local, grant-protected design of feature 001.
- Plans hold at most a few thousand elements, so keeping every undo step of a session and
  rendering snapshots within the stated time are practical.
- The draft proposes plan format v3 so later room, typed-opening, and multi-level features
  can extend the format additively.
