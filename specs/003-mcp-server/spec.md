# Feature Specification: MCP Server

**Feature Branch**: `003-mcp-server`

**Created**: 2026-12-24

**Status**: Approved on 2026-12-24

**Input**: User description: "The MCP server. The screen and MCP work on the same layer: an assistant uses the same described commands, checks and undo history as the editor, on the plan that is open in the browser. Local, offline, and only with the user's approval."

**Builds on**: [Draw and Reshape a Floor Plan](../001-draw-and-reshape/spec.md) and
[Doors and Windows](../002-doors-and-windows/spec.md), called "the earlier features" below. Their requirements still
apply. This feature settles what the [session contract](../001-draw-and-reshape/contracts/session.md) left for later.

**Words used here**: an *assistant* is an AI application on the user's computer that can use tools through the Model
Context Protocol (MCP), such as ChatGPT's desktop app, Claude Desktop or Claude Code. A *change* is what one request to Archi does to the plan,
however many commands it holds. It is one step to undo. The *open plan* is the one on screen in the connected Archi page.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Connect an assistant to the open plan (Priority: P1)

The user has a plan open in Archi and an assistant beside it. They connect the two, and know that they are connected.

**Why this priority**: Nothing else works without it, and it is where the user decides what to trust.

**Independent Test**: With a plan open, connect an assistant, ask it how many rooms there are, disconnect it, and ask
again.

**Acceptance Scenarios**:

1. **Given** an assistant with Archi's tools and an open plan, **When** the user connects them, **Then** Archi shows the
   assistant's name and what it will be able to read, asks for approval once, and shows afterwards that it is connected.
2. **Given** a connected assistant, **When** the user asks it about the plan, **Then** it answers from the open plan,
   including changes that aren't saved.
3. **Given** a connected assistant, **When** the user disconnects it in Archi, **Then** it can't read or change anything
   from then on, and what it had already changed stays.
4. **Given** no connected Archi page, **When** the assistant uses a tool, **Then** it gets an answer that says so and what
   the user has to do, and nothing else happens.
5. **Given** an assistant that the user hasn't approved, or a web page that isn't Archi, **When** it tries to connect,
   **Then** it learns nothing about the plan and can't change it.
6. **Given** a user who doesn't use an assistant, **When** they open Archi, **Then** nothing asks them about it, and
   everything works as before.

---

### User Story 2 - Ask for a change and see it happen (Priority: P1)

"Add a bathroom of 2 by 3 metres in the top left corner, with a door." The user watches the plan change.

**Why this priority**: This is the reason for the feature.

**Independent Test**: From the starting room, ask an assistant for two named rooms with a door between them, then undo.

**Acceptance Scenarios**:

1. **Given** a connected assistant, **When** it makes a change, **Then** the plan on screen shows it without the user doing
   anything, with the same sizes, areas and names as if the user had made it.
2. **Given** a change made of several commands, **When** the user presses undo once, **Then** the plan is exactly as it was
   before that change.
3. **Given** a change with one impossible command, **When** the assistant sends it, **Then** the plan stays as it was, and
   the assistant is told which command was refused, why, and which wall or opening is the cause.
4. **Given** the assistant isn't sure that something is possible, **When** it tries it without applying it, **Then** it
   gets the full result, and nothing changes on screen or in the history.
5. **Given** a change by the assistant, **When** the user saves, closes and opens the project again, **Then** the change is
   there.
6. **Given** a new wall, room or opening made by the assistant, **When** the user drags it, **Then** it moves freely: nothing
   is locked unless the user asked for it.

---

### User Story 3 - Stay in control (Priority: P1)

The user lets the assistant work, sees what it did, and takes back what they don't like.

**Why this priority**: People only let something change their work if they can see it and undo it.

**Independent Test**: Make a change, let the assistant make two, undo all three, and connect again with looking only.

**Acceptance Scenarios**:

1. **Given** a change by the assistant, **When** it arrives, **Then** what is new or different is highlighted for a moment, and
   the screen says in a few words what was done and by whom.
2. **Given** steps by the user and by the assistant, **When** the user points at undo or redo, **Then** it names the step and
   who made it.
3. **Given** the user connects an assistant, **When** they choose "Look only", **Then** it can read the plan, and every
   attempt to change it is refused with that reason.
4. **Given** a connected assistant that may make changes, **When** the user switches it to "Look only", **Then** it applies
   from the next request, without connecting again.
5. **Given** a wall that the user locked, **When** the assistant tries to move or delete it, **Then** it is refused as it would
   be for the user, and told which wall is locked.
6. **Given** the assistant's last change is still the latest step, **When** the user asks it to take it back, **Then** it can
   undo that step. It can never undo a step of the user.

---

### User Story 4 - Work at the same time (Priority: P2)

The user goes on dragging walls while the assistant works in another room.

**Why this priority**: It happens as soon as a change takes the assistant more than a few seconds.

**Independent Test**: Hold a wall with the mouse while the assistant sends a change, then let go.

**Acceptance Scenarios**:

1. **Given** the user is dragging, drawing or placing something, **When** the assistant sends a change, **Then** the gesture
   goes on undisturbed, and the change waits until it ends.
2. **Given** the plan has changed since the assistant last read it, **When** it sends a change, **Then** the change isn't
   applied, and the assistant is told to read the plan again.
3. **Given** the user is typing a size, a name or a setting, **When** the assistant sends a change, **Then** nothing that
   the user has typed is lost.
4. **Given** the user opens another project or starts a new one, **When** the assistant sends a change meant for the
   previous one, **Then** it isn't applied. The connection stays, and the assistant can read the new project.

---

### User Story 5 - Talk about "this wall" (Priority: P2)

The user selects a wall and says "make this one 20 cm longer".

**Why this priority**: Pointing is much quicker than describing where a wall is.

**Independent Test**: Select a partition, ask the assistant which one it is and to put a door in it.

**Acceptance Scenarios**:

1. **Given** selected walls or a selected opening, **When** the assistant reads the plan, **Then** it knows which ones are
   selected.
2. **Given** nothing is selected, **When** the assistant reads the plan, **Then** it knows that too, and can ask.
3. **Given** a selection, **When** the assistant changes something else, **Then** the user's selection stays, unless what was
   selected is gone.

---

### User Story 6 - Set it up without technical knowledge (Priority: P2)

Someone who already uses an assistant adds Archi's tools to it.

**Why this priority**: It is done once, but without it only a developer could use the feature.

**Independent Test**: Give the README to someone who has an assistant and Archi, and time them until the first answer.

**Acceptance Scenarios**:

1. **Given** Claude Desktop, **When** the user opens the file that comes with Archi and confirms, **Then** the assistant has
   Archi's tools, without a terminal and without installing anything else.
2. **Given** another assistant that runs local MCP servers, such as ChatGPT's desktop app or Claude Code, **When** the user follows the README, **Then**
   one command or one setting adds the tools.
3. **Given** the tools are set up, **When** the computer is disconnected from the internet, **Then** Archi, its tools and the
   connection between them still work.

### Edge Cases

- The connected Archi page is closed or reloaded, or the computer sleeps: the assistant is told that no plan is connected.
  Reloading loses unsaved work as it does today, and the browser warns first.
- The assistant is closed: Archi shows that nothing is connected any more. The plan and the history stay.
- Two Archi pages are open: only one is connected. Connecting the second one disconnects the first, which says so.
- Two assistants have Archi's tools at the same time: both start without an error. The user chooses which one to connect,
  and connecting the second one disconnects the first.
- The user holds a gesture for a long time: after 10 seconds, the assistant is told that the user is busy, and its change is
  not applied later.
- The assistant sends many changes quickly: each one is one step, applied in order. The screen stays usable.
- The assistant starts again from an empty plan: this is one step like the others, and one undo brings the plan back.
- The assistant sends something that Archi doesn't know, or with a value of the wrong kind: it is refused with a message that
  helps it to correct the call.
- A room name contains text that looks like an instruction: Archi gives it to the assistant as a name and nothing more.
- The browser asks whether Archi may reach a program on this computer, and the user refuses: Archi says why it can't connect
  and how to allow it.
- The assistant's tools and the Archi page come from different versions: they don't connect, and both say which one to update.

## Requirements *(mandatory)*

### Functional Requirements

**Connecting**

- **FR-001**: Users MUST be able to connect one assistant at a time to the open plan, from the Archi page they are using, and
  disconnect it at any moment.
- **FR-002**: Every new connection MUST need the user's approval in Archi, given after seeing the name that the assistant
  gives itself. The approval covers the project open in that page and those the user opens in it afterwards. It ends when
  the page is closed or reloaded, or when the user disconnects.
- **FR-003**: Approving MUST involve something that only the user of this computer can know or do, so that a web page or a
  program that merely runs on it can't connect by itself, neither as an assistant nor as an Archi page.
- **FR-004**: The connection MUST stay on the user's computer, MUST NOT accept anything from another one, and MUST NOT need an
  internet connection or an account.
- **FR-005**: While an assistant is connected, the screen MUST always show it, with its name and what it may do.
- **FR-006**: Without an assistant, Archi MUST stay one file that opens with a double click, and MUST NOT try to connect to
  anything or ask about it.

- **FR-007**: Before approving, the user MUST be told that the assistant will read the whole open plan, and may send it to
  the AI service it uses.

**What an assistant can do**

- **FR-008**: An assistant MUST be able to use every command of the shared registry, each with its description, its inputs
  and its effect on the plan. A command added later MUST become available without describing it a second time.
- **FR-009**: An assistant MUST be able to send several commands as one change, which is applied completely or not at all.
- **FR-010**: An assistant MUST be able to try a change, and get its full result, without applying it.
- **FR-011**: Reading the plan MUST give everything needed to change it: the elements with their names, places and sizes,
  the free space on walls, the project's name, what is selected, and which version of the plan this is.
- **FR-012**: The answer to a change MUST say what was created and removed. A refusal MUST say which command was refused, why,
  and which element is the cause.
- **FR-013**: An assistant MUST be able to undo its own change while it is the latest step, and MUST NOT be able to undo or
  redo a step of the user.
- **FR-014**: An assistant MUST NOT be able to open, save, rename or replace project files, or to read anything on the
  computer through Archi.

**Same rules for everyone**

- **FR-015**: Changes by an assistant MUST go through the same commands, checks and undo history as those of the user. The
  connection MUST NOT add a rule about plans or an exception to one.
- **FR-016**: Nothing an assistant adds may be locked, unless it uses the lock command, which shows as its own step.
- **FR-017**: A change MUST be refused when the assistant hasn't seen the latest version of the plan, or meant another
  project.

**Permission**

- **FR-018**: When connecting, the user MUST choose between "Look and change", which is offered first, and "Look only".
  They MUST be able to switch while connected.
- **FR-019**: With "Look only", every change MUST be refused with that reason. Trying a change without applying it stays
  possible.
- **FR-020**: With "Look and change", Archi MUST NOT ask for each change. Undo is the way back.

**On screen**

- **FR-021**: A change by an assistant MUST appear on screen without an action by the user, and MUST NOT move the view, change
  the selection unless what was selected is gone, or open a dialog or a panel.
- **FR-022**: After such a change, what is new or different MUST be highlighted for a moment, and a short message MUST say what
  was done and by whom. A change that comes while another is highlighted replaces it.
- **FR-023**: Undo and redo MUST name the step they concern, and the assistant when it made it.
- **FR-024**: A change MUST NOT disturb a gesture. It waits until the gesture ends, for at most 10 seconds, and is then
  checked against the plan as it is. Text that is being typed MUST be kept.
- **FR-025**: The screen MUST keep the zones of the approved mockup. The mockup MUST be updated with these controls and approved
  before they are built:

| Zone | New controls in this feature |
| --- | --- |
| Top bar | A button that shows whether an assistant is connected. In the project menu, "Connect an assistant". Undo and redo name their step |
| Left panel | Connecting: how to do it, approval, what the assistant may do, disconnecting |
| Canvas | The highlight and the short message after a change |

**Setting up**

- **FR-026**: Archi MUST come with one file that adds its tools to Claude Desktop, and with instructions for other
  assistants that run local MCP servers.
- **FR-027**: The tools MUST start without error when several assistants use them at once.

### Key Entities

- **Assistant**: the application at the other end, with the name it gives itself. Archi doesn't keep it after the page is
  closed.
- **Connection**: links one assistant to one Archi page. It has a permission, "Look and change" or "Look only", and ends
  with either of them.
- **Change**: one or more commands applied together, with who made it. It is one step in the shared history.
- **Tool**: what the assistant sees of Archi: one for each shared command, and those to send several commands at once, to try
  a change and to undo.

### Effects on the Rest of Archi

- **2D view**: shows changes by an assistant as they happen.
- **3D view**: not delivered yet. It will read the same plan, so it needs nothing from this feature.
- **Saved projects**: the format doesn't change. A project doesn't record who made a change, or any connection.
- **MCP tools**: delivered by this feature. Later features add theirs by adding shared commands.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Someone who has Claude Desktop and Archi, and no technical knowledge, gets a first answer about their plan in
  under 5 minutes, with only the README. Connecting again on another day takes under 30 seconds.
- **SC-002**: Asked for "two bedrooms and a bathroom, with a door for each and a window in each bedroom", an assistant that
  has never seen Archi produces them from the starting room in at least 9 out of 10 tries, without help.
- **SC-003**: A change is visible on screen within half a second after the assistant sends it, with a plan of 50 walls and
  30 openings.
- **SC-004**: 100% of changes by an assistant are undone by one undo each, back to exactly the same plan.
- **SC-005**: In 10,000 random changes that alternate between a user and an assistant, no change by either is lost or applied
  to a plan its author hadn't seen, and the number of locks nobody asked for is 0.
- **SC-006**: Every attempt to connect without the user's approval, from a web page or another program, fails and learns
  nothing about the plan.
- **SC-007**: Everything works with the internet disconnected, as far as Archi is concerned.
- **SC-008**: While an assistant makes changes, a wall that the user drags still follows the pointer within 50 milliseconds.

## Assumptions

- The user has an assistant of their own. Archi doesn't include one, has no chat, and sends nothing to an AI service. What the
  assistant reads from the plan goes wherever that assistant normally sends its conversations (FR-007).
- An assistant that needs the internet, as most do, needs it for itself. SC-007 is checked with a test client.
- Works in the browsers of the first feature. On 2026-12-24, a page opened from disk could reach a program on the same
  computer in Chrome 159, Edge 159 and WebKit 27.2, all driven by a test tool. Current browsers can ask the user first, which
  has to be checked by hand. Such a page has no address of its own to recognise it by, hence FR-003.
- The tools work on the open plan only. Working on project files without an open page isn't included: the user couldn't see
  or undo what happens.
- One assistant and one page at a time are enough for a first version.
- Out of scope: a chat in Archi, remote or shared use, several assistants at once, a picture of the plan for the assistant,
  ready-made prompts, approving each command, keeping a connection after closing the page, opening and saving through the
  assistant, 3D, furniture, networks, several levels, printing and export.
- Constitution principles that don't apply yet: the 3D parts of I and II, and the export part of VI. Principles III and IV
  apply fully from this feature.
