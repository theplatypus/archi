# Feature Specification: Window Openings

**Feature Branch**: `claude/window-openings-config-c6e5d5`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "I found out that one thing is missing in the current version: window openings do not appear nor are configurable (e.g. french openings)."

**Builds on**: [Doors and Windows](../002-doors-and-windows/spec.md), called "the openings feature" below,
[MCP Server](../003-mcp-server/spec.md) and [Furniture](../005-furniture/spec.md). Their requirements still apply, except that
the openings feature had left out how a window opens, and French windows. This feature adds both.

**Words used here**: the *way of opening* of a window is what its moving parts do. A *leaf* is one moving part with its glass.
A *French opening* has one or two leaves with hinges on their sides, like a door, and usually opens into the room. A *French
window* is a window with a French opening that goes down to the floor. The *inside* of a wall is its side with a room, where the
window has a room on one side only.

## Clarifications

### Session 2026-12-31

- Q: May projects saved before this feature stop opening? → A: Yes. Archi isn't truly released until 1.0 is tagged, although it is online.
  Opening them would be nice, but isn't required.
- Q: Should tilt-and-turn windows be a choice of their own? → A: One leaf and Two leaves get an extra switch, "Also tilts".
- Q: How should someone add a French window? → A: Through the settings of a window. The Build panel gets no new entry.

## Why This Is Missing

A window is always drawn as the same strip of glass. Nothing on the plan says whether it opens, how, or to which side, and its
settings only have its sizes. Doors have had all of this since the openings feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how a window opens (Priority: P1)

The user places a window and sees at once, as for a door, its leaves and the space they sweep in the room.

**Why this priority**: This is the first half of the request, and it helps even with the usual opening alone.

**Independent Test**: In the starting room, place a window in an outside wall. It shows two leaves that open into the room. Save,
reopen, and see the same.

**Acceptance Scenarios**:

1. **Given** an outside wall of a room, **When** the user picks Window and points at the wall from either side, **Then** the window
   shown there has two leaves that open into the room, before the click and after it.
2. **Given** a wall between two rooms, or a wall without a room, **When** the user points at it with a window, **Then** the window
   opens to the side of the pointer.
3. **Given** a window with two leaves, **When** its width is changed with a handle or by typing, **Then** both leaves
   and what they sweep follow continuously.
4. **Given** a plan with windows of every kind, **When** it is saved and reopened, **Then** each one opens as before.

---

### User Story 2 - Choose how a window opens (Priority: P1)

The user gives the bathroom window one leaf with its hinges on the left, makes the wide window of the living room sliding, and the window
of the stairs fixed.

**Why this priority**: This is the other half of the request.

**Independent Test**: Give one window each way of opening in turn, then change its hinges and its side, and undo until it is as it was.

**Acceptance Scenarios**:

1. **Given** the settings of a window, **When** the user chooses One leaf, Two leaves, Sliding, Tilting or Fixed, **Then** the
   plan shows the sign of that way of opening, and nothing else about the window changes.
2. **Given** a selected window with one leaf, **When** the user presses the hinge button, **Then** its hinges go to the other side.
3. **Given** a selected sliding window, **When** the user presses the same button, **Then** it slides the other way.
4. **Given** a selected window that isn't fixed, **When** the user presses the side button, **Then** it opens to the other side of
   the wall.
5. **Given** a window with one or two leaves, **When** the user switches "Also tilts" on, **Then** the plan shows that it also
   tilts, and its leaves, hinges and side stay.
6. **Given** a fixed window, **When** the user selects it, **Then** its toolbar offers neither button.
7. **Given** any of these changes, **When** the user undoes once, **Then** the window is exactly as before.

---

### User Story 3 - Make a French window (Priority: P2)

The user wants a window with two leaves down to the floor, to go out to the terrace.

**Why this priority**: It is common in homes and close to the request, but the settings of story 2 are enough to make one.

**Independent Test**: Turn a new window into one of 140 × 215 cm on the floor, with two leaves that open into the room.

**Acceptance Scenarios**:

1. **Given** the settings of a window with two leaves, **When** the user types 0 as its height above the floor and 215 as its height,
   **Then** both are accepted, and the window keeps its way of opening.
2. **Given** a French window, **When** a piece of furniture stands against it, **Then** both are marked as for any window that
   furniture covers.

---

### User Story 4 - Ask an assistant (Priority: P2)

The user asks their assistant to make all the bedroom windows open into the room, with two leaves.

**Why this priority**: Whatever the screen can change, an assistant must be able to change too.

**Independent Test**: From an assistant, read how each window opens, change one, have one change refused, and undo the first in Archi.

**Acceptance Scenarios**:

1. **Given** a connected assistant, **When** it reads the plan, **Then** it gets the way of opening of each window, its hinges or
   the direction it slides, the side it opens to, and whether it also tilts.
2. **Given** an assistant that may change the plan, **When** it changes how a window opens, **Then** the plan shows it at once, and
   one undo in Archi takes it back.
3. **Given** a way of opening that only doors or only windows have, **When** the assistant asks for it on the other kind, **Then** the change is refused with the
   reason, and the plan stays as it was.

### Edge Cases

- The leaves of a window reach a wall, a door, another window or a piece of furniture: this is allowed and not marked, as for doors.
- A window goes from Two leaves to Fixed and later to One leaf: it finds its earlier hinges, side and "Also tilts" again.
- A window that opens to the inside is dragged to another wall: it still opens to the inside there. Where the new wall has no
  single inside, it opens to the side of the pointer.
- A room appears or disappears beside a wall after its window was placed: the window stays as it is.
- A wall is split, turned or moved: its windows keep their way of opening, and their hinges and side stay the same relative to
  the wall.
- A window is 30 cm wide and has two leaves, or 10 m wide and has one: both are allowed. Archi doesn't check what can be built.
- The leaves would be drawn under the toolbar, the size field or the sizes of the selected window: these keep out of the way, as they do for
  doors.
- The plan is zoomed far out: a window that opens can still be told from a fixed one whenever a door shows its swing.

## Requirements *(mandatory)*

### Functional Requirements

**Ways of opening**

- **FR-001**: Every window MUST have exactly one of these ways of opening:

  | Way of opening | What moves | Hinges or direction | Side |
  | --- | --- | --- | --- |
  | One leaf | One leaf, with hinges on one side | Yes | Yes |
  | Two leaves | Two leaves of the same width, with hinges on the outer sides | No | Yes |
  | Sliding | A leaf that slides in front of the other | Yes | Yes |
  | Tilting | One leaf, with hinges at the bottom, whose top comes forward | No | Yes |
  | Fixed | Nothing | No | No |

  One leaf and Two leaves MUST also have a switch, "Also tilts", for windows that turn and tilt.
- **FR-002**: A new window MUST have two leaves that don't also tilt. Its other usual sizes MUST stay as they are.
- **FR-003**: A new window MUST open to the inside of its wall or, where a wall has a room on both sides or on neither, to the side of the pointer.
- **FR-004**: A new window that is given one leaf or slides MUST start with its hinges, or the direction it slides, on the side of the
  nearest neighbour, as doors do.

**Changing them**

- **FR-005**: Users MUST be able to choose the way of opening of the selected window in its settings and, for one or two leaves, to
  switch "Also tilts" on and off there.
- **FR-006**: Users MUST be able to change the hinges or the direction, and the side, of the selected window with one action each,
  where the table of FR-001 has them. An action that doesn't apply MUST NOT be offered.
- **FR-007**: Changing the way of opening MUST NOT change the place, the width, the height or the height above the floor of the
  window. Hinges, side and "Also tilts" that the new way of opening doesn't use MUST be found again when a later one does.
- **FR-008**: Windows with any way of opening MUST accept any height above the floor that the openings feature allows, 0 included.
- **FR-009**: Moving a window to another wall MUST keep its way of opening. If it opened to the inside, it MUST open to the inside of
  the new wall and, where that wall has no single inside, to the side of the pointer. An assistant has no pointer: there, the
  side named in FR-018 applies instead.
- **FR-010**: Any other change to walls, rooms or openings MUST NOT change how a window opens.
- **FR-011**: How a window opens MUST NOT limit where a window, a wall or a piece can be, and MUST NOT change the marks of furniture that
  covers a window.

**On the plan**

- **FR-012**: The plan MUST show each way of opening with its own sign, to scale, including the side and the hinges or direction where
  there are any. For one and two leaves, it MUST show the open leaves and what they sweep, and
  a window that also tilts MUST look different from one that doesn't.
- **FR-013**: The five signs MUST be distinguishable from each other and from those of doors and plain openings, in black
  and white too. A window MUST still show its glass, so that a French window isn't taken for a double door.
- **FR-014**: The sign MUST be shown while the window is placed, moved and resized, and not only afterwards.
- **FR-015**: The toolbar and the size field of a window MUST NOT cover its leaves or its sizes when there is room elsewhere in the workspace.

**Edits, undo, files and assistants**

- **FR-016**: Each of these changes MUST be one undo step, and MUST NOT open a dialog.
- **FR-017**: These changes MUST go through the shared commands, with the same checks and the same undo history from the screen and
  from an assistant.
- **FR-018**: An assistant that reads the plan MUST get what FR-001 gives each window. It MUST be able to choose it when it places a
  window and to change it later. When it places a window without saying to which side it opens, FR-003 MUST apply, with
  one side of the wall, named in the description of the tool, in place of the pointer's.
- **FR-019**: Asking for a way of opening, hinges, a side or "Also tilts" that this kind of opening doesn't have MUST be refused with the reason, and MUST
  leave the plan as it was.
- **FR-020**: A project file MUST record how each window opens, including what FR-007 keeps for later.
- **FR-021**: Files with this information MUST have a new format version. Archi MUST refuse earlier project files with a clear message and leave
  them unchanged.

**Screen**

- **FR-022**: The screen MUST keep the zones of the approved mockup. The mockup and `design/README.md` MUST be updated with
  these controls and the five signs, and approved, before they are built:

| Zone | New controls in this feature |
| --- | --- |
| Left panel | Settings of the selected window: its way of opening, and "Also tilts" |
| Canvas | The sign of each way of opening |
| By the selection | On the toolbar of a window: hinges or direction, and side |

### Key Entities

- **Window**: as in the openings feature. It now also has a way of opening, a side it opens to, a side for its hinges or
  the direction it slides, and whether it also tilts.

### Effects on the Rest of Archi

- **2D view**: delivered by this feature.
- **3D view**: not delivered yet. What is recorded here is what it will need to show the leaves.
- **Saved projects**: the format changes and gets a new version. As the constitution requires before Archi 1.0, there is no
  migration, so projects saved before this feature can't be opened, whether they come from the online or the downloaded Archi. Opening them
  would be nice, but would need a change of the constitution first, and is left out.
- **MCP tools**: the existing tools that read the plan and that place and change openings also cover how windows open. Their descriptions say so. No
  tool is added.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Someone new to Archi places a window and gives it one leaf that opens into the room, with its hinges on a given side, in
  under 1 minute and without help.
- **SC-002**: With a window selected, any way of opening is at most two clicks away, and the other hinges or the other side one
  click.
- **SC-003**: At least 4 out of 5 people who look at a plan with all five kinds of windows say correctly which ones open like a door, to which side,
  and which one doesn't open.
- **SC-004**: In 100% of the tested walls with a room on one side only, a new window opens into that room.
- **SC-005**: 100% of saved projects reopen with every window opening as before, with the internet disconnected.
- **SC-006**: After 10,000 random edits that mix walls, openings and pieces, no window has changed how it opens unless it was asked to or was
  moved to another wall, and no error has occurred.
- **SC-007**: With a plan of 50 walls, 30 openings and 60 pieces, each movement of a drag is still shown within 50 milliseconds.
- **SC-008**: Asked in plain words to change how the windows of one room open, an assistant does it for the right windows in at least 9
  out of 10 tries.
- **SC-009**: The project owner, comparing the result side by side with the updated mockup, confirms that the signs and the buttons are the
  same.

## Assumptions

- The assumptions of the openings feature about the user, the screen, the language and the units still apply.
- "French openings" is read as leaves with hinges on their sides that open into the room, as in the French "ouverture à la
  française". French windows ("portes-fenêtres") are covered too, as windows down to the floor, and are not a new kind of opening.
- Two leaves are the usual choice for the usual window, which is 120 cm wide.
- The width stays when the way of opening changes, unlike for doors, because windows of the same kind come in many widths.
- The usual sizes and the way of opening of a new window can't be configured yet.
- When a window with two leaves also tilts, which leaf does so isn't recorded.
- The names on the screen and the exact signs are settled with the mockup.
- Out of scope: hinges at the top or in the middle, folding, accordion and sash windows, three leaves or more, leaves of different
  widths, a leaf beside a fixed part, bay and roof windows, frames, handles, shutters, blinds, materials and colours, changing several windows at once from
  the screen, checking what the leaves run into, building rules, a French window as an entry of its own in the Build panel, 3D, printing and export.
- Constitution: IX needs the approved mockup of FR-022 before building. Principles that don't apply yet: the 3D parts of I and II, and
  the export part of VI.
