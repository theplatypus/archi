# Feature Specification: Hosting Modes and Preferences

**Feature Branch**: `020-hosting-and-preferences`

**Created**: 2026-12-13

**Status**: Draft

**Input**: Run the same Archi build locally (the default, offline and account-free) or as
an optional hosted service, and let each user choose the interface language and editor
defaults. Elaborates the `hosting-modes` capability and the language and editor-default
parts of the `preferences` capability of OpenSpec change `mcp-first-plan-editor`, on top
of the local workflow of 001, the MCP layer of 007 and the display units of 010.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Work fully offline in local mode by default (Priority: P1)

As someone who installed Archi on my own computer, I want every feature to work without an
account or an internet connection, with my projects stored as files I choose, and with
the MCP server running on my machine.

**Why this priority**: Local, account-free operation is a core principle of the
constitution. Adding a hosted mode must not weaken it.

**Independent Test**: Install Archi, disable networking, and complete the full workflow:
create a two-level project, furnish it, view it in 3D, export GLB and PDF, save, reopen,
and edit it through a local MCP client. Record any network request to a remote host.

**Acceptance Scenarios**:

1. **Given** a fresh installation with networking disabled, **When** I start Archi,
   **Then** it opens in local mode without asking me to sign in or create an account.
2. **Given** local mode offline, **When** I create a multi-level project, furnish it, view
   it in 3D, export GLB and PDF, and save it to a folder I choose, **Then** every step
   succeeds and the project file is written only where I chose.
3. **Given** local mode offline and a local MCP client with a grant for the open project,
   **When** the client lists tools, reads the plan and makes an edit over stdio, **Then**
   the edit appears in the editor as an MCP edit and I can undo it.
4. **Given** any workflow in local mode, **When** I monitor network traffic, **Then** Archi
   makes no request to a remote host.

---

### User Story 2 - Use Archi as a hosted service with my own projects (Priority: P2)

As someone using an Archi instance hosted by my organization or a provider, I want to sign
in, see only my projects, edit them with the same editor, and download or upload project
files so I can move them to and from my local installation.

**Why this priority**: A hosted instance makes Archi available without installation. It
is optional, so it comes after the local guarantees.

**Independent Test**: On a hosted instance, sign in as user A, create and save a project,
download it, open the file in local mode, edit it, upload it back as user A, and check
that user B cannot see or open either project.

**Acceptance Scenarios**:

1. **Given** a hosted instance, **When** I open it without being signed in, **Then** I am
   asked to sign in before any project is shown.
2. **Given** I am signed in, **When** I open the project list, **Then** I see only my own
   projects, and I can create, open, rename and delete them. Deletion asks for
   confirmation.
3. **Given** a hosted project, **When** I download it and open the file in local mode,
   **Then** the project opens with identical content: every level, element, parameter,
   relationship and saved view.
4. **Given** a project file created in local mode, including a v1 or v2 file, **When** I
   upload it to the hosted instance, **Then** it is validated and migrated as when opened
   locally, and it appears in my project list.
5. **Given** a project owned by another user, **When** I try to open it by any means,
   **Then** access is refused, and nothing reveals whether the project exists.

---

### User Story 3 - Connect an agent to a hosted instance (Priority: P2)

As someone using a hosted instance, I want to connect my MCP client to it over the network
and authorize it for specific projects, so the agent has the same tools and rules as with
a local installation.

**Why this priority**: MCP is a first-class interface. Hosted users need the same agent
workflows, and agents must not need mode-specific logic.

**Independent Test**: Run the same MCP conformance scenario against a local instance and a
hosted instance of the same version, and compare the tool lists, accepted results and
rejection codes.

**Acceptance Scenarios**:

1. **Given** an MCP client that connects to a hosted instance over Streamable HTTP,
   **When** it starts the authorization flow, **Then** I sign in, choose the projects and
   scopes to grant, and the client can access only those projects within those scopes.
2. **Given** a local and a hosted instance of the same version, **When** a client lists
   tools on each, **Then** both lists contain the same tools with the same schemas.
3. **Given** the same command batch sent to the same project on both instances, **When**
   the batch is valid or invalid, **Then** both instances return the same result or the
   same error code.
4. **Given** an authorized hosted client, **When** it requests a project of another user or
   a project outside its grant, **Then** it receives the same access-denied error as a local
   client outside its grant, and no project changes.
5. **Given** a grant I revoke in the editor's grant list, **When** the client makes its next
   call, **Then** the call is rejected.

---

### User Story 4 - Keep a single writer per hosted project (Priority: P3)

As someone who opens a hosted project from a second browser tab or device, I want to know
that it is already being edited elsewhere and choose to view it or take over editing, so
two editing sessions never overwrite each other.

**Why this priority**: Hosted mode makes concurrent opens possible. Real-time
collaboration is out of scope, so the product must prevent conflicting writers instead.

**Independent Test**: Open a hosted project in tab A, make an edit, open it in tab B,
check that B is read-only, take over from B, and check that A becomes read-only and that
the edit from A is preserved.

**Acceptance Scenarios**:

1. **Given** a project open for editing in tab A, **When** I open it in tab B, **Then** B
   opens it read-only and states that another session is editing it and since when.
2. **Given** a read-only tab B, **When** I choose to take over editing, **Then** B becomes
   the editing session with every accepted edit and the undo history, and A becomes
   read-only with a notice.
3. **Given** an editing session with authorized MCP clients, **When** the clients and the
   editor edit the project, **Then** all edits go through the same session and revision
   checks, as in local mode.

---

### User Story 5 - Switch the interface between English and French (Priority: P2)

As a French-speaking user, I want to use Archi in French and switch language at any time
without losing my work.

**Why this priority**: The interface language decides whether many users can use Archi at
all. Switching must not disrupt editing.

**Independent Test**: Open a project, make three edits, switch to French, check the menus,
undo once, switch back to English, and check that an MCP client sees the same tool names
throughout.

**Acceptance Scenarios**:

1. **Given** an open project with an undo history, **When** I switch the language to
   French, **Then** menu labels change to French without a reload, the project and its undo
   history are preserved, and MCP tool names are unchanged.
2. **Given** French is active, **When** I type "3,2 m" or "3.2 m" into a wall length,
   **Then** both are read as 3200 mm, and lengths are displayed with a decimal comma.
3. **Given** a room I named "Living" and a level named "Level 1" when English was active,
   **When** I switch to French, **Then** both names are unchanged, because names are
   project data.
4. **Given** I restart Archi, **When** it opens, **Then** it uses the language I chose last.

---

### User Story 6 - Set my own editor defaults (Priority: P2)

As someone who always draws 10 cm partitions and 260 cm walls, I want to set my default
thicknesses, wall height, grid size and snapping state once, and have new elements use
them in every project.

**Why this priority**: Defaults remove a repeated correction from every drawing session,
for users and for agents acting on their behalf.

**Independent Test**: Set the default partition thickness to 10 cm, draw a partition,
restart Archi, draw another partition in a different project, and ask an MCP client to
add a partition without a thickness.

**Acceptance Scenarios**:

1. **Given** a default partition thickness of 10 cm, **When** I draw a partition, **Then**
   the new partition is 10 cm thick.
2. **Given** existing walls and partitions, **When** I change a default, **Then** no
   existing element changes, and no undo step or revision is created.
3. **Given** a project saved with my defaults set, **When** another user opens the file
   with different defaults, **Then** the existing elements keep their values, and new
   elements use that user's defaults.
4. **Given** an MCP client that adds a partition without a thickness, **When** the command
   is accepted, **Then** the partition uses my default thickness and the result reports the
   applied value.
5. **Given** a default value outside the range that the element kind accepts, **When** I
   enter it, **Then** it is rejected with the allowed range and the previous default is
   kept.

### Edge Cases

- Local mode never needs a hosted instance. If a hosted instance is unreachable, local
  mode and local files are unaffected.
- In hosted mode, losing the connection disables editing and shows a disconnected
  state. Accepted edits are held by the server session. The user can continue and save
  after reconnecting. Edits attempted while disconnected are not accepted.
- An expired sign-in in hosted mode asks the user to sign in again without discarding the
  session's accepted edits.
- A hosted save that exceeds the operator's storage limit is rejected with the reason.
  The edits remain in the session and the project can still be downloaded.
- An uploaded file that is not a valid project, or that uses a newer format version than
  the instance supports, is rejected with the reason, and no project is created. The same
  applies when local mode opens such a file.
- A local Streamable HTTP endpoint reachable from the local network still requires a
  grant. Local mode never requires an account for it.
- An interface string missing in French falls back to English and is never shown blank.
  A system language other than English or French starts the interface in English.
- Switching language keeps open dialogs, entered values and an in-progress gesture.
  Undo and redo labels appear in the new language.
- Unreadable or damaged stored preferences fall back to the factory defaults with a
  notice. No project is affected.
- Preferences are independent per mode. Local preferences belong to the user account of
  the computer. Hosted preferences belong to the signed-in user and are not synchronized
  with local ones.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Archi MUST start in local mode unless the deployment explicitly selects
  hosted mode. Both modes MUST come from the same build.
- **FR-002**: In local mode, Archi MUST work without an account and without network
  access. It MUST store projects only in files and folders the user chooses. It MUST
  serve its MCP server locally over stdio and loopback HTTP. Every capability of features
  001 to 020 MUST work in local mode. No capability is hosted-only.
- **FR-003**: In local mode, Archi MUST NOT contact a remote host for any capability.
- **FR-004**: In hosted mode, users MUST sign in through the identity provider configured
  by the operator before any project or MCP access. Each user MUST have a private
  server-side project store with create, open, rename, save and delete. Deletion MUST
  require confirmation. Projects MUST NOT be visible to or shared with other users.
- **FR-005**: In hosted mode, users MUST be able to download any of their projects as a
  project file in the same format as local mode (007, 013). They MUST be able to upload a
  project file, which MUST go through the same validation and migration as opening it
  locally.
- **FR-006**: In hosted mode, the MCP server MUST be reachable over Streamable HTTP. Its
  authorization MUST follow the MCP specification's authorization flow and be bound to
  the signed-in user and the projects and scopes the user grants. The grants, scopes,
  grant list and revocation of 007 MUST apply unchanged.
- **FR-007**: A request for a project the caller is not authorized for, including another
  user's project, MUST be rejected with the same access-denied error in both modes,
  without changing any project or revealing whether the project exists.
- **FR-008**: Editing rules, commands, validation, undo, the MCP tool list and schemas,
  MCP resources and the project format MUST be identical in both modes for the same
  version. The mode MUST affect only storage, authentication and transport. A conformance
  scenario MUST run against both modes and produce the same results.
- **FR-009**: In hosted mode, each project MUST have at most one editing session. A
  second editor session MUST open the project read-only and state that another session is
  editing it and since when. It MUST be able to take over editing. The previous session
  MUST become read-only with a notice. Accepted edits and the undo history MUST be kept.
  The user's authorized MCP clients MUST act within the editing session. Real-time
  collaboration MUST NOT be offered.
- **FR-010**: In hosted mode, accepted edits MUST be held by the server session so that a
  lost connection or expired sign-in loses no accepted edit. Closing a project with
  unsaved edits MUST prompt as in 001.
- **FR-011**: The interface MUST be available in English and French. This includes
  menus, panels, dialogs, tooltips, messages, accessible names, undo labels and 2D export
  labels. On first start, Archi MUST use French when the system language is French, and
  English otherwise.
- **FR-012**: Users MUST be able to switch language from the settings in the project menu
  without reloading the project. Switching MUST keep the open project, its unsaved edits,
  its undo and redo history, the current view, open dialogs and entered values.
  Switching MUST NOT create an undo step or change the revision.
- **FR-013**: Number display and input MUST follow the interface language. French MUST
  display a decimal comma and accept both comma and point as decimal separators. English
  MUST display and accept a decimal point. Unit suffixes from 010 MUST be accepted in both
  languages.
- **FR-014**: The language MUST NOT change project data. Names entered by users or
  generated at creation, such as level and room names, MUST be stored as they are and not
  translated. Catalog item names MUST be shown in the interface language when the pack
  provides a translation, and in English otherwise.
- **FR-015**: MCP tool names, schemas, resource contents, error codes and command names
  MUST be language-independent. Human-readable reasons in MCP results MUST be in English.
  A language switch MUST NOT change the MCP tool list.
- **FR-016**: Users MUST be able to set a default wall thickness, partition thickness,
  wall height, grid size and snapping state. The factory defaults MUST be 30 cm, 7 cm,
  250 cm, 10 cm and snapping on. Thicknesses MUST stay from 1 cm to 200 cm and the wall
  height from 60 cm to 600 cm, as in 009. The grid size MUST stay within the spacing
  range of 010. Users MUST be able to reset all defaults to the factory values.
- **FR-017**: Editor defaults and language MUST persist per user: per user account of the
  computer in local mode, and per signed-in user in hosted mode. They MUST NOT be stored
  in projects or exports. Changing them MUST NOT modify existing elements, create an
  undo step or change any project revision.
- **FR-018**: New elements drawn in the editor, templates (008), and commands from any
  origin that omit a thickness or height MUST use the defaults of the user who owns the
  session. Accepted results MUST report the applied values. The snapping default MUST set
  the initial state of the snapping toggle. Toggling snapping during a session MUST NOT
  change the default.
- **FR-019**: The MCP server MUST expose the effective editor defaults as a read-only
  resource, with lengths in millimetres. MCP clients MUST NOT be able to change
  preferences.

### Key Entities *(include if feature involves data)*

- **Hosting mode**: The deployment choice, local or hosted. It selects the project
  storage, authentication and MCP transport, and nothing else.
- **User account (hosted)**: The signed-in identity that owns a private project store,
  grants and preferences on a hosted instance.
- **Hosted project store**: The server-side collection of one user's projects, in the
  same format as local project files.
- **Editing session**: The single session that may change a project. In hosted mode, it
  can be taken over by another of the same user's editor sessions.
- **MCP authorization (hosted)**: A token obtained through the MCP authorization flow,
  bound to one user and to the projects and scopes of their grants.
- **User preferences**: Interface language and editor defaults (wall thickness, partition
  thickness, wall height, grid size, snapping state), stored per user outside projects.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With networking disabled, the full local workflow (create a two-level
  project, furnish, view in 3D, export GLB and PDF, save, reopen, accepted and undone MCP
  edit, rejected MCP edit) completes without sign-in. Zero requests to remote hosts are
  recorded.
- **SC-002**: For a local and a hosted instance of the same version, the MCP tool lists
  match 100% in names and schemas. The conformance scenario produces the same accepted
  results and error codes on both.
- **SC-003**: A reference multi-level project downloaded from a hosted instance and opened
  locally, and the reverse upload, restore 100% of elements, parameters and relationships.
  A re-save is byte-identical apart from timestamps.
- **SC-004**: In a check of 20 attempts by user B, through the editor and MCP, to read or
  edit user A's projects, 100% are rejected, and none reveals project content or
  existence.
- **SC-005**: In 10 takeover trials between two tabs, no project receives edits from two
  editing sessions at once, and 100% of accepted edits and undo steps are kept after each
  takeover.
- **SC-006**: Switching between English and French updates every visible label within
  1 second, with the same undo history length before and after. The reference workflow
  screens show zero untranslated labels in French.
- **SC-007**: In a usability check with at least five first-time users, at least 4 switch
  the language and set a default partition thickness of 10 cm, then draw a 10 cm
  partition, within 2 minutes and without assistance.
- **SC-008**: After a restart, the chosen language and all five editor defaults are
  restored in 100% of trials, and no project file contains them.

## Assumptions

- Hosted mode is optional and operated by a third party or the user's organization.
  The reference deployment uses OpenID Connect for sign-in, as decided in the OpenSpec
  design (D10). The choice of default provider affects only deployment documentation.
- Operators decide storage limits, retention and account deletion policies. This
  feature requires only that users can delete their own projects.
- Sharing projects between users and real-time collaboration are out of scope. A user can
  share a project by downloading and sending the file.
- Display units are specified in 010. This feature covers language and editor defaults
  only.
- An agent acting through a user's grant is expected to produce the same elements as the
  user drawing in the editor. Commands therefore use the session owner's defaults when a
  value is omitted, and clients that need fixed values pass them explicitly.
- Translations are maintained with the source. A release check rejects missing French
  strings in the reference workflow screens.
