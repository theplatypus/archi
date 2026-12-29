# Feature Specification: Archi Online

**Feature Branch**: `006-online-version`

**Created**: 2026-12-29

**Status**: Approved on 2026-12-29. The same day, the owner had chosen how assistants reach the online Archi: through a server, with nothing to
install. The downloaded Archi keeps its tools on the user's computer.

**Input**: User description: "An online version of Archi: the same page, hosted on the web, so that people can use it without installing or building anything. Assistants connect to it through MCP only. The chat in Archi and Codex are not offered there. No payment and no AI service of Archi's own in this version."

**Builds on**: [Tools for assistants](../003-mcp-server/spec.md), called "the assistant feature" below. What an assistant may see and do stays the same.
Online, this specification replaces three of its requirements: FR-004 (the connection stays on the computer), FR-026 (a file to install) and FR-027 (several
assistants on one computer). They still apply to the downloaded Archi. [The chat](../004-assistant-chat/spec.md) isn't part of the online Archi.

**Words used here**: the *online Archi* is the page that people open at Archi's web address. The *downloaded Archi* is the one that people build or
keep as a file on their computer, with its *local tools*. The *relay* is the server that passes messages between an assistant and the open page. The
*assistant address* is what the user gives to their assistant, once, so that it finds the relay. The *code* links the assistant to one open plan.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open Archi and draw (Priority: P1)

Someone hears about Archi, opens its address, draws their flat and saves it on their computer. They install nothing and create no account.

**Why this priority**: Today, using Archi takes a terminal. This alone opens it to everyone, also without an assistant.

**Independent Test**: On a computer that has never had Archi, open the address, draw a room, save, close the browser, come back and open the
file again.

**Acceptance Scenarios**:

1. **Given** a computer that has never had Archi, **When** the user opens the address, **Then** Archi shows its starting room, ready to change, without
   a welcome page, an account or a question about cookies.
2. **Given** a plan drawn online, **When** the user saves it, **Then** they get the same project file as with the downloaded Archi.
3. **Given** a project file, **When** it is opened online and then in a downloaded Archi of the same version, or the other way round, **Then** both show the same plan.
4. **Given** the online Archi is open, **When** the internet connection is lost, **Then** drawing, undo and saving go on.
5. **Given** a plan with changes that aren't saved, **When** the user closes or reloads the page, **Then** the browser asks first, as in the downloaded Archi.

---

### User Story 2 - Connect one's own assistant without installing anything (Priority: P1)

The user already talks to an assistant such as Claude, ChatGPT or Mistral's. They add Archi's address to it once. Then they ask it for a bathroom, and see it
appear in their plan.

**Why this priority**: It is what sets Archi apart, and people who aren't at ease with technology can't use it today. It needs the first story.

**Independent Test**: With an assistant that has never known Archi, follow only what the Assistant panel says, ask for a room, and undo it.

**Acceptance Scenarios**:

1. **Given** no assistant is connected, **When** the user opens the Assistant panel, **Then** it shows two steps: adding Archi to the assistant, which is done once,
   and connecting this plan. It offers neither the chat nor a file to install.
2. **Given** the first step, **When** the user chooses their assistant by its name, **Then** the panel gives the assistant address to copy, where to put it, and what
   their plan at that assistant must allow.
3. **Given** an assistant that knows Archi, **When** the user gives it the sentence with the code, **Then** Archi asks whether this assistant may connect, and nothing of
   the plan is sent before the answer.
4. **Given** the user has allowed it, **When** they ask for a change, **Then** the plan shows it with the same permission, names, checks and undo as in the downloaded Archi.
5. **Given** a connected assistant, **When** the user clicks "Disconnect", closes the page or replaces the assistant, **Then** that assistant can't read or change
   anything any more, also with the old code.
6. **Given** the user comes back another day, **When** they open the panel, **Then** only the second step is needed.

---

### User Story 3 - Know what happens to one's plan (Priority: P2)

Before drawing their own home, the user wants to know who can see it.

**Why this priority**: A plan shows how someone lives, and with an assistant it now passes through a server that somebody else runs. People are right to ask.

**Independent Test**: Record everything that the page sends, without and with an assistant, look at what the relay keeps, and compare both with the privacy notice.

**Acceptance Scenarios**:

1. **Given** the online Archi, **When** the user looks for it, **Then** they find in one click what is sent to whom, and what isn't.
2. **Given** no assistant is connected, **When** the user draws, saves and opens plans, **Then** nothing of them leaves the computer.
3. **Given** an assistant asks to connect, **When** Archi asks for approval, **Then** it says that the whole plan goes through Archi's server to that assistant and the company behind
   it, and that the server keeps nothing of it.
4. **Given** a connection has ended, **When** someone looks at everything the relay has kept, **Then** they find no plan, no project name, no request and no code.

---

### User Story 4 - Keep everything on one's own computer (Priority: P2)

Someone doesn't want their plan to pass through any server. They use the downloaded Archi with the local tools, also with a model that runs on their own computer.

**Why this priority**: It is a promise of the project, and what makes the relay a choice rather than a condition. It works today and must not be lost.

**Independent Test**: Disconnect the internet, open the downloaded Archi, connect a test assistant with the local tools, and change the plan.

**Acceptance Scenarios**:

1. **Given** the downloaded Archi, **When** an assistant connects with the local tools, **Then** everything works as before this feature, without the internet, and
   nothing is sent to the relay.
2. **Given** the online Archi, **When** the user reads about the relay, **Then** they learn that the downloaded Archi does without it, and where to get it.

---

### User Story 5 - Get the source, or host it oneself (Priority: P3)

Someone who likes Archi wants to read its source, keep a copy of their own, or host it for their association, relay included.

**Why this priority**: The licence asks for it, and it is the reason for open source. Few users need it on the first day.

**Independent Test**: From the online page, reach the source of exactly that version, and host both the page and the relay with only the README.

**Acceptance Scenarios**:

1. **Given** the online Archi, **When** the user looks at what it is, **Then** they see its version, its licence, and a link to the source of that version.
2. **Given** that source, **When** someone follows the README, **Then** they can put the same page and the same relay on a web address of their own, without
   depending on the company that hosts Archi's.

---

### Edge Cases

**Connection**

- The assistant uses a code that is wrong, old or already used: it gets the same refusal each time, and learns nothing about any plan. It is told to ask the user for a new code.
- Somebody else has seen the code, for example on a shared screen: they still need the approval in the user's page. Only one assistant can use a code.
- Somebody sends the user a sentence to paste, to get them to open their plan to a stranger: a code only comes from the user's own page, and the approval is given there.
- An assistant gives itself a false name: Archi shows it as the name that the assistant gives, not as something it has checked.
- The user has two plans open in two tabs: each has its own code, and an assistant only reaches the one it was given.
- The internet is lost for a moment: the connection comes back by itself within a short time, without a new approval. After that, the panel says that it has ended. No
  change is applied twice.
- The computer sleeps, or the browser slows down a page in the background: the assistant learns that the plan doesn't answer, and why, instead of waiting for ever.
- The assistant's plan doesn't allow such an address, or a company forbids it: the panel says this before the user tries, and names the downloaded Archi as the other way.

**Relay**

- The relay is down, or its daily allowance is used up: drawing and saving go on, the panel says that assistants can't connect for now, and nothing asks the user to repair it.
- Someone tries codes at random, or sends far too much: they are held back, without holding back others.
- A plan is too large to pass: the assistant and the user both learn that, and nothing is cut in silence.
- A new version goes online while someone is drawing: their page doesn't change until they load it again. If the relay no longer understands it, the panel asks
  them to save and reload, and nothing is lost.

**Page**

- A phone or a small window: the page says that Archi is made for a computer with a mouse and a window at least 760 pixels wide.
- A browser that can't write to a file again: saving downloads a new copy, as today.
- Another website shows Archi inside its own page: it can't, so that nobody can lead a user to approve something they don't see.

## Requirements *(mandatory)*

### Functional Requirements

**The page**

- **FR-001**: Anyone MUST be able to use Archi at one web address, without an account, an installation or a payment.
- **FR-002**: The online Archi MUST draw, change, check, undo and save plans exactly as the downloaded Archi of the same version. Only what this specification
  names may differ.
- **FR-003**: Project files MUST be the same in both, and stay on the user's computer. Archi MUST NOT store plans online.
- **FR-004**: Once it is open, the page MUST go on working without an internet connection, except for assistants.
- **FR-005**: A page that is open MUST NOT change its version by itself.
- **FR-006**: On a screen that is too small, or without a mouse, the page MUST say what Archi is made for.
- **FR-007**: The online Archi MUST NOT offer the chat, or ask anyone to install or sign in to Codex.
- **FR-008**: The online Archi MUST NOT try to reach programs on the user's computer, so that no browser has to ask about it.

**Connecting an assistant**

- **FR-009**: Users MUST be able to connect their own assistant by giving it one web address, once, and a code for each plan they open. They MUST NOT have to install
  anything, use a terminal, or create an account at Archi.
- **FR-010**: The panel MUST give the steps for Claude, ChatGPT and Mistral's assistant, each checked with the real one, and say which plans of theirs allow it. For any other
  assistant it MUST give the address and what the assistant has to support.
- **FR-011**: What an assistant can read and do, the choice between "Look and change" and "Look only", the checks, the names on changes and the undo MUST be the same as in the
  assistant feature.
- **FR-012**: Every connection MUST need the user's approval in the page, after seeing the name that the assistant gives. Before it, the relay and the assistant MUST NOT
  get anything about the plan.
- **FR-013**: A code MUST be made by the page, work for one connection, stop working after 10 minutes without use, and be so hard to guess that trying codes is hopeless,
  also for many computers at once.
- **FR-014**: An assistant MUST only reach the plan whose code it was given. After "Disconnect", after closing the page, or when another one takes its place, it MUST NOT reach
  it any more.
- **FR-015**: After a short loss of the internet, of at most 2 minutes, the same connection MUST come back without a new approval. A change MUST NOT be applied twice.
- **FR-016**: When the page doesn't answer, the assistant MUST get an answer that says so within 30 seconds.
- **FR-017**: Archi MUST NOT bring, pay for or choose an AI service.

**The relay**

- **FR-018**: The relay MUST only pass messages on. All checks of a change MUST stay in the page, which MUST treat everything that comes from the relay as untrusted.
- **FR-019**: The relay MUST NOT keep any part of a plan, a project name, a request, a label or a code after passing it on or after the connection has ended, also not in its logs
  and error reports.
- **FR-020**: What passes between the page, the relay and the assistant MUST be encrypted on the way. The privacy notice MUST say that the relay itself could read it.
- **FR-021**: The page MUST only open a connection to the relay once the user has asked to connect an assistant, and MUST close it when that has ended.
- **FR-022**: The relay MUST limit how much and how often one visitor or one connection can send, so that one of them can't stop the others, and so that the costs can't grow without
  a limit that the maintainer has set.
- **FR-023**: When the relay can't be reached or is full, the page MUST say so in the panel only, and everything else MUST go on.
- **FR-024**: The maintainer MUST be able to see whether the relay works and how much it is used, from numbers alone, without anything about a person or a plan.
- **FR-025**: A page opened up to 7 days before a new version MUST be able to go on using its assistant, or say that it has to be saved and loaded again.

**The downloaded Archi**

- **FR-026**: The downloaded Archi MUST keep its local tools and the chat as they are, and MUST NOT use the relay or look for it.
- **FR-027**: What assistants can do MUST be described once in the project, and be the same through the relay and through the local tools of the same version.
- **FR-028**: The online Archi MUST say that the downloaded one works with assistants without the relay, and where to get it.

**Trust**

- **FR-029**: Without an assistant, the page MUST NOT send anything about the plan or its user anywhere. It MUST NOT count visits, use cookies, or load anything
  from another address.
- **FR-030**: The approval MUST say that the plan goes through Archi's server, and to whom it goes after that.
- **FR-031**: The privacy notice MUST be one click away, and say what the online Archi adds: who runs the page and the relay, which company hosts them and where, what they see of a
  visit and of a connection, what is kept and for how long, and whom to ask.
- **FR-032**: The page MUST show its version and licence, that no maker of an assistant endorses it, and a link to the source of exactly that version, relay included.
- **FR-033**: Other websites MUST NOT be able to show Archi inside their pages, or to open a connection to the relay in the name of Archi's page.
- **FR-034**: Nothing that isn't part of Archi MUST be hosted at the same web address, because browsers would give it the same rights.

**Putting it online**

- **FR-035**: A version MUST only go online after all checks of the project have passed on that same version, page and relay together.
- **FR-036**: The maintainer MUST be able to go back to the version before in at most 10 minutes, and to stop the relay alone at once.
- **FR-037**: The README MUST say how to host the page and the relay elsewhere. The relay MUST be able to run without the services of one particular company.

**Screen**

- **FR-038**: No zone is added. The Assistant panel holds the two steps, the approval and the state of the connection. The version, the licence, the source and the
  privacy notice go into the menu of the project, in the top bar. The mockup MUST show them, and be approved, before they are built.

### Key Entities

- **Release**: a version of Archi that is online: the page, the relay that fits it, and the source of both.
- **Code**: made by one open page, for one connection. Never stored by Archi after its use.
- **Connection**: one assistant, one open page and one permission, for as long as the page is open or until the user ends it. It holds no plan.
- **Project file**: unchanged. It never leaves the user's computer. An assistant that is allowed to gets the open plan, not the file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 9 of 10 people who have never used Archi open it, draw a room and save it within 5 minutes, without help.
- **SC-002**: On an ordinary home connection, a first visitor can draw within 3 seconds after opening the address.
- **SC-003**: 4 of 5 people who use an assistant that allows it, and who have no technical knowledge, get a first change in their plan within 5 minutes, with only what the panel tells
  them. The next time, within 1 minute.
- **SC-004**: The same request works with the real Claude, and with at least one of ChatGPT and Mistral's assistant, on a plan that an ordinary person can have.
- **SC-005**: With a plan of 50 walls, 95 of 100 changes are visible within 1 second after the assistant has sent them.
- **SC-006**: With 200 plans connected at the same time and each getting one request a minute, SC-005 is still met.
- **SC-007**: Of 100,000 attempts to reach a plan with guessed, old, used or foreign codes, or from another website, none succeeds, and none learns whether a plan exists.
- **SC-008**: After 100 connections with marked plans, names and requests, a search in everything the relay has kept finds none of the marks.
- **SC-009**: In a recording of 30 minutes of drawing, saving and opening without an assistant, the page sends nothing after it has loaded.
- **SC-010**: While the relay is stopped, everything but assistants passes the checks of the first features.
- **SC-011**: The project files used for the project's checks give the same plan online and downloaded, in both directions, in every case.
- **SC-012**: The downloaded Archi with its local tools passes all its earlier checks, with the internet disconnected.

## Assumptions

- **Who it is for**: people with a computer, a mouse or a trackpad, and Chrome, Edge or Safari, as for the downloaded Archi. As the page doesn't reach into the
  computer, assistants should work in all three.
- **What assistants allow**, read on 2026-12-29, not tried yet: Claude takes such an address on every plan, one of them on the free one. Mistral's does so for the owner of an account,
  apparently also a free one, and without a sign-in. For ChatGPT, OpenAI's help names business and school plans, and the pages disagree about personal ones. Google's Gemini app
  only allows it in the United States and in English. The plan has to begin with a trial with the real ones, because the rest depends on it.
- **No account**: the code and the approval say who may reach which plan. If the trial shows that an assistant people need asks for a sign-in, this comes back to the owner before anything is built.
- **The load is small**: a plan is 1 to 17 KB, and the relay does no drawing and no AI. Hosting should be free or cheap at first.
- **Who runs it**: the owner runs and pays for both, decides on the web address, and creates the accounts it needs. Cloudflare is a candidate for hosting, to be decided in the plan.
- **What the law asks for**, such as naming who publishes the site and who handles the data that passes through, depends on the country and has to be checked before the release.
- **To do before**: the source has to be public, with its address in `NOTICE`, as FR-032 links to it.
- **Saving** stays with files. Reopening the page without the internet isn't included: the downloaded Archi is for that.
- **A model on the user's own computer** works with the downloaded Archi when its application can use local tools. It hasn't been tried, and isn't promised for a particular one.
- **Constitution**: principle III (tools on the same machine, without the internet) and VI (offline, own files) stay met by the downloaded Archi, and the relay is a second way beside it.
  Principle IV is met because changes go through the same commands, checks and undo in the page. Principle IX is met by FR-038. Nothing changes in the project model, the 2D view, the project file or what the tools do. 3D doesn't
  exist yet.
- **Out of scope**: payment, accounts, the chat, Codex, plans stored online, sharing a plan or drawing together, several assistants on one plan, an assistant that works while the page is closed, the relay
  for the downloaded Archi, statistics about visitors, phones, other languages, an app store.
