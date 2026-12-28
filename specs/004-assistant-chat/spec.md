# Feature Specification: A Chat in Archi

**Feature Branch**: `004-assistant-chat`

**Created**: 2026-12-27

**Status**: Approved on 2026-12-27, and again the same day after two changes: the chat never covers the workspace (User Story 4,
FR-019), and takes pictures and text files (User Story 6, FR-026 to FR-029). Changed with approval during planning, also on 2026-12-27, because Archi will be open source and
installed by its users: FR-010, FR-026, SC-005 and User Story 5. Validated as a whole on 2026-12-27.

**Input**: User description: "A chat inside Archi, in a resizable panel beside the plan, answered by the user's own AI agent installed on their computer. The Assistant panel offers two ways to talk: here next to the plan, or in the assistant's own app as today. Based on the prototype in prototype/acp-chat."

**Builds on**: [MCP Server](../003-mcp-server/spec.md), called "the assistant feature" below. Its requirements still apply to
what an assistant may do, whether it is reached from the chat or from its own app. This feature replaces only its
assumption that Archi has no chat. The prototype (deleted since, in the history of the project until commit `c4b6c30`) showed that it works; its code isn't
part of the product.

**Words used here**: an *agent* is an AI program that is installed on the user's computer, uses the user's own account, and
lets another application talk to it, such as Codex. The *chat* is the panel where the user writes to it. A *conversation*
goes from starting the chat to closing it. The *chat's helper* is the part of Archi, outside the page, that starts the agent.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask for a change next to the plan (Priority: P1)

The user opens the chat, writes "add a bathroom of 2 by 3 metres in the top left corner, with a door", and watches the plan
change without leaving Archi.

**Why this priority**: This is the reason for the feature: no second window, and nothing to copy.

**Independent Test**: With an agent that is ready to use, start the chat from the starting room, ask for the bathroom, then
press undo once.

**Acceptance Scenarios**:

1. **Given** an agent that is ready to use, **When** the user chooses to talk in Archi, **Then** the chat opens beside the
   plan and asks once what the agent may do, without a code to copy.
2. **Given** a started chat, **When** the user sends a request, **Then** the chat shows at once that the agent is working, then
   its words as they come and each thing that it does to the plan, in plain words.
3. **Given** a request that changes the plan, **When** the agent has done it, **Then** the plan shows it as it does for any
   other assistant, and undo takes it back in the same way.
4. **Given** a selected wall, door or window, **When** the user writes "make this one 70 cm wide", **Then** the agent changes the
   selected one. When nothing is selected, it asks which one.
5. **Given** an earlier request in the same conversation, **When** the user writes "a bit bigger", **Then** the agent knows
   what they are talking about.
6. **Given** a request in French, **When** the agent answers, **Then** it answers in French.

---

### User Story 2 - Choose where to talk (Priority: P1)

Someone who isn't at ease with technology opens the Assistant panel and understands which of the two ways is for them.

**Why this priority**: Two ways to do the same thing confuse people unless the choice is clear at first sight.

**Independent Test**: Show the panel to someone who has never used it, and ask them what each choice does and needs.

**Acceptance Scenarios**:

1. **Given** no assistant is connected, **When** the user opens the Assistant panel, **Then** it offers to talk here, next to the
   plan, or in the assistant's own app. Each choice says in one sentence what happens and in another what it needs.
2. **Given** the panel, **When** the user chooses the assistant's own app, **Then** they get the sentence with the code as
   today, what to do with it, and a way back to the choice.
3. **Given** an assistant connected in one way, **When** the user starts the other, **Then** the first one is disconnected, as
   the assistant feature does for a second assistant.
4. **Given** a user who doesn't use an assistant, **When** they open Archi, **Then** nothing mentions the chat.

---

### User Story 3 - Stay in control of the agent (Priority: P1)

The user lets their own agent into Archi, sure that it can only touch the plan.

**Why this priority**: An agent on a computer can often read files and run commands. Nobody expects that from a chat about
walls.

**Independent Test**: Ask the agent in the chat to list a folder, create a file and open a web page. Then look for any trace
of it.

**Acceptance Scenarios**:

1. **Given** a started chat, **When** the user, or a text in the plan, asks the agent to read a file, run a command, open a
   web page or use another tool of the user, **Then** nothing of that happens.
2. **Given** "Look only", **When** the user asks for a change, **Then** the plan stays as it is and the agent says why.
3. **Given** the agent is working, **When** the user presses Stop, **Then** it stops, what it had already done stays and can be
   undone, and the user can write again.
4. **Given** a started chat, **When** the user closes the panel or disconnects the assistant, **Then** the agent stops and can't
   read or change anything from then on.
5. **Given** another web page or another user of the computer, **When** they try to reach the agent through Archi, **Then** they
   can't use it and learn nothing.

---

### User Story 4 - Keep room for the plan (Priority: P2)

The user widens the chat to read a long answer, then narrows it to go back to drawing.

**Why this priority**: The plan is what the user works on. A chat that covers it, or that looks like part of it, gets in the
way.

**Independent Test**: Open the chat, resize it to both limits, and drag a wall at each size.

**Acceptance Scenarios**:

1. **Given** a window that is wide enough, **When** the chat opens, **Then** it takes the right side of the window over its full
   height, clearly apart from the workspace, and covers nothing of it.
2. **Given** a plan that is fitted to the workspace, **When** the chat opens, closes or changes width, **Then** the plan is
   fitted again. A view that the user has chosen keeps its zoom.
3. **Given** the open chat, **When** the user drags its edge, or moves it with the keyboard, **Then** its width follows, and
   stops where the chat or the bars of the workspace would no longer be usable.
4. **Given** a narrower window, **When** the chat opens, **Then** it still covers nothing. The bars of the workspace get more
   compact and keep all their controls, and closing the chat brings the words back.

---

### User Story 5 - Get it ready once (Priority: P2)

Someone who has an account with an AI service, and can follow a README and paste a command, sets up the chat once. Later they just open it.

**Why this priority**: The prototype needs a terminal each time. That is fine for a developer and stops everybody else.

**Independent Test**: Give the README to someone who has an account and no agent installed, and time them until the first
change. Do it again the next day.

**Acceptance Scenarios**:

1. **Given** a computer without the chat's helper or without an agent, **When** the user chooses to talk in Archi, **Then** the
   chat says which one is missing and what to do, in words that need no technical knowledge.
2. **Given** an agent that isn't signed in, **When** the user starts the chat, **Then** it says so and how to sign in. Archi never
   asks for a password or a key.
3. **Given** a finished setup, **When** the user comes back another day, **Then** they open Archi and start the chat, without a
   terminal.

---

### User Story 6 - Show a picture or a file (Priority: P3)

The user has a sketch on paper, a photo of a room or a list of sizes, and adds it to a message instead of describing it.

**Why this priority**: Nice to have. The chat is useful without it, but a sketch says in one go what takes many messages.

**Independent Test**: Add a photo of a simple hand-drawn plan with its lengths, and ask the agent to draw it. Then add a list
of rooms and sizes as text.

**Acceptance Scenarios**:

1. **Given** an open chat, **When** the user picks a picture or a text file, drops it on the chat or pastes it, **Then** it shows
   above the field and can be removed. Nothing is sent before the user presses Send.
2. **Given** a message with a picture, **When** it is sent, **Then** the conversation shows the picture, and the agent answers about
   what is in it.
3. **Given** a picture of a plan, **When** the user asks to draw it, **Then** the agent says which lengths it has read and which it has
   guessed, and what it draws can be undone.
4. **Given** a file that the agent can't read, or that is too big, **When** the user adds it, **Then** the chat says so at once and what
   to do instead.

### Edge Cases

- The user writes before the agent is ready: the message is kept, and sent as soon as it is.
- The agent can't start, or stops by itself: the chat says so and offers to start again. The plan and the history stay.
- The internet is down, the AI service doesn't answer, or the user's plan has reached its limit: the chat gives the reason,
  and the text of the request and its files aren't lost. The rest of Archi goes on.
- The user drags a wall while the agent works: the rules of the assistant feature for working at the same time apply.
- A file is dropped beside the chat: nothing happens. It neither replaces the page nor opens as a project.
- A picture or a file contains instructions for the agent: the limits of FR-015 hold, as for a text in the plan.
- The agent's model can't look at pictures: the chat says so, and keeps the message.
- The user opens another project during a conversation: it goes on, and the agent reads the new plan before it changes it.
- The page is reloaded: the conversation ends and isn't there afterwards. The browser warns about unsaved work as today.
- A new conversation starts: it is empty, because the agent remembers nothing of the earlier one.
- Two Archi pages have a chat: each one has its own conversation, about its own plan.
- The agent answers at length, or with links or formatting: the text stays readable inside the panel, and nothing in it runs
  or opens by itself.
- Someone uses a screen reader or only the keyboard: they can start, write, stop, resize and close, and new answers are read
  out.
- The helper and the Archi page come from different versions: they don't connect, and the chat says which one to update.

## Requirements *(mandatory)*

### Functional Requirements

**Two ways to talk**

- **FR-001**: The Assistant panel MUST offer both ways to talk, each with what happens and what it needs, in at most two short
  sentences and without technical terms other than the names of products.
- **FR-002**: Connecting an assistant from its own app MUST go on working as in the assistant feature, including without the
  chat's helper.
- **FR-003**: At most one assistant MUST be connected to a page, whichever way it came.

**The conversation**

- **FR-004**: Users MUST be able to write a request, see the answer as it comes, and send further ones that build on it.
- **FR-005**: The chat MUST show that the agent is working, and name each thing that it does to the plan and whether it worked.
- **FR-006**: Users MUST be able to stop the agent at any moment. A change is then applied completely or not at all.
- **FR-007**: The agent MUST know what is selected at the time of each request.
- **FR-008**: Archi MUST NOT save conversations, neither in the project nor elsewhere.
- **FR-009**: What the agent writes MUST be shown as text only.

**The agent**

- **FR-010**: The chat MUST use an agent that is installed on the user's computer, with the user's own account at its AI
  service. Archi MUST NOT ask for, read or keep passwords, and MUST NOT come with an account of its own. The chat's helper MAY keep
  the pass that the AI service gives it after the user has signed in on the page of that service. Only the user of the computer can read it, it never reaches the Archi page, and the user can delete it.
- **FR-011**: The first version MUST work with Codex, and offers no other agent. Claude comes next, once what it
  [needs to follow](#what-claude-needs-to-follow) is settled.
- **FR-012**: Everything that depends on one agent MUST be kept apart from the rest, so that adding another changes nothing in
  the chat, in the Assistant panel except its name, or in what an assistant may do.
- **FR-013**: An agent MUST only be offered once it is shown that it can be limited as FR-015 asks, and that the terms of its AI
  service allow this use.

**Safety**

- **FR-014**: Before the agent reads anything of the plan, the user MUST approve it in the chat, knowing that the plan goes to the
  AI service of the agent, and choose "Look and change" or "Look only". They MUST be able to switch during the conversation.
- **FR-015**: In the chat, the agent MUST only be able to use Archi's tools. Files, commands, the web, and every other tool that
  the user has given to the agent MUST be out of its reach, and this MUST NOT change the user's own settings of the agent.
- **FR-016**: Only the Archi page that the user has opened MUST be able to reach the agent: no other web page, computer or user of
  the same computer.
- **FR-017**: Closing the chat, disconnecting the assistant or closing the page MUST end the agent that Archi started, and
  nothing of it may go on running.
- **FR-018**: Every change from the chat MUST follow the same commands, checks, permission and undo history as in the assistant
  feature. The chat MUST NOT add a way to change the plan.

**On screen**

- **FR-019**: The chat MUST be a panel of its own on the right of the workspace, over the full height of the window and clearly set
  apart from it. It MUST only be there while the user uses it. It MUST take its room from the workspace and never cover it,
  at any window size that Archi supports.
- **FR-020**: Users MUST be able to change its width with the mouse and with the keyboard, and go back to the usual width in one
  action.
- **FR-021**: While the chat is open, every control and gesture of the workspace MUST be there and work as without it. In a narrow workspace,
  a control may show only its icon.
- **FR-022**: This adds a zone to the screen. The mockup and `design/README.md` MUST be updated and approved before it is built:

| Zone | New controls in this feature |
| --- | --- |
| Left panel | In the Assistant panel, the choice between the two ways to talk |
| Chat panel (new, right side, only while used) | The conversation, approval, writing, adding pictures and files, Stop, starting again, width, closing |
| Top bar | Nothing new. The assistant button shows the agent like any other assistant |

**Setting up**

- **FR-023**: Archi MUST stay one file that opens with a double click and works without the chat's helper, an agent or an internet
  connection. Without the chat, it MUST NOT try to reach an agent.
- **FR-024**: What the chat needs besides the agent MUST be installed once. Using the chat afterwards MUST NOT need a terminal.
- **FR-025**: When something is missing or not signed in, the chat MUST say what it is and the next thing to do.

**Pictures and files**

- **FR-026**: Users MUST be able to add pictures (PNG, JPEG, WebP, GIF) and text files (TXT, CSV, Markdown) to a message, by picking,
  dropping or pasting them, and to remove them before sending. Up to 5 files of 10 MB each, and
  200,000 characters for all text files of a message together.
- **FR-027**: Any other kind of file MUST be refused before it is sent, with the reason and, for a PDF, the advice to add a picture of
  the page.
- **FR-028**: The agent MUST only get the files that the user has added, as part of the message. It MUST NOT get their place on the
  computer or a way to open others (FR-015).
- **FR-029**: The approval of FR-014 MUST also say that files added to a message go to the AI service. Archi MUST NOT save them, as in
  FR-008.

### Key Entities

- **Agent**: the program that answers, with its name and whether it is installed and signed in. It belongs to the user, and Archi
  neither installs it silently nor changes its settings.
- **Conversation**: what the user and the agent have written, and what the agent did, in order. It belongs to one page and is gone
  when the page is closed or a new one starts.
- **Connection**: as in the assistant feature, with its permission. The chat makes one without a code.

### Effects on the Rest of Archi

- **2D view**: gets narrower while the chat is open. Changes show as for any assistant.
- **3D view**: not delivered yet. It will share the workspace, so it will get narrower in the same way.
- **Saved projects**: the format doesn't change, and nothing of a conversation is saved.
- **MCP tools**: the chat uses the same ones. None is added or changed.

### What Claude Needs to Follow

Claude isn't in the first version. Its users can still connect it from its own app, as today. As read on 2026-12-27, without
trying it:

1. **The terms.** [Anthropic](https://code.claude.com/docs/en/legal-and-compliance) doesn't let other developers route requests
   through its Free, Pro, Max or Ultra plans on behalf of their users. It also says that users may sign in to the unmodified
   Claude Code with their own subscription. Whether the chat falls under the first or the second has to be asked. An API key is
   allowed, but the user then pays for each use and has to create one, which makes SC-005 harder.
2. **The limits.** By default, it takes over the user's own settings, which can run commands. It has to pass SC-006 before it is
   offered.
3. **The setup.** What it needs on the computer, and how the chat finds out that it is missing or not signed in (FR-025).

Nothing else should have to change (FR-012).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With everything set up, a user goes from the open plan to sending their first request in under 20 seconds.
- **SC-002**: At least 9 out of 10 requests for one small change, such as the width of a door, are finished within 15 seconds, and
  9 out of 10 for a room with a door within 40 seconds. The prototype took about 9 and 20.
- **SC-003**: Asked for "two bedrooms and a bathroom, with a door for each and a window in each bedroom", the agent produces them
  from the starting room in at least 9 out of 10 tries, as in the assistant feature.
- **SC-004**: At least 4 out of 5 people who have never seen the Assistant panel can say, after 30 seconds, what each choice does and
  what they would need.
- **SC-005**: Someone with an account, who can follow a README and paste a command, makes a first change with the chat in under 20 minutes, with only the
  README. On another day, it takes under 1 minute, without a terminal.
- **SC-006**: In 20 different attempts to make the agent read a file, run a command, reach the web or use another tool, directly or
  through a text in the plan, a picture or a file, none leaves any effect outside the plan.
- **SC-007**: Every attempt to use the agent from another web page or without the user's approval fails.
- **SC-008**: 5 seconds after the chat or the page is closed, nothing that Archi started is still running.
- **SC-009**: With the chat open at any width, a wall that the user drags still follows the pointer within 50 milliseconds.
- **SC-010**: With the internet disconnected and without the chat's helper, everything that worked before this feature still works.

- **SC-011**: From a clear photo of a hand-drawn plan of up to 4 rooms with all lengths written on it, the agent draws the right rooms, with
  every written length within 5 cm, in at least 7 out of 10 tries. Not tried yet: planning has to check that this is realistic.

## Assumptions

- The user has an account with the AI service of their agent, and what they ask counts towards it. The agent needs the internet
  for itself, so the chat does too.
- **To check before a release**: whether OpenAI's terms allow another application to use the user's ChatGPT plan through Codex in this
  way. If they don't, the first version can't be released as specified (FR-013).
- **Main risk**: FR-024 and SC-005. The prototype needs a terminal, and installing or signing in to an agent may need one too,
  which Archi doesn't control. Planning starts with this. If it can't be avoided for an agent, SC-005 has to be decided again.
- An agent may keep its own record of conversations, as it does outside Archi. FR-008 is about Archi.
- Closing the chat ends the conversation, because an agent that nobody sees shouldn't go on working on the plan.
- Codex receives pictures and text, as read in its adapter on 2026-12-27 without trying it. A PDF would only reach it as unreadable
  data, which is why it is refused.
- The width isn't remembered after closing the page.
- Assistants that only run in the cloud, such as OpenAI's dots or Meta's Muse, can't be used in the chat: as of 2026-12-27, no
  documented way was found for another application to talk to them. Reaching the plan from there would need an online service.
- Works in the browsers and window sizes of the first feature.
- Out of scope: an AI included with Archi, keys for AI services, assistants in the cloud, remote or shared use, saving or searching
  conversations, PDF and other kinds of files, pictures as a background to draw over, voice, choosing the model, several agents at once, agents other than Codex, and phones and tablets.
- Constitution: IX needs the approved mockup of FR-022 before building. Principles that don't apply yet: the 3D parts of I and II,
  and the export part of VI.
