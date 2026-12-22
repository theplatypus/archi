# Feature Specification: Editor Action History

**Feature Branch**: `codex/006-editor-action-history`

**Created**: 2026-12-12

**Status**: Draft

**Input**: Open a history of previous actions in the floor-plan editor alongside Undo and Redo.

## Clarifications

### Session 2026-12-13

- Q: Should selecting a previous action in History return the plan to the state immediately after that action? → A: History is read-only. Undo and Redo move one edit at a time.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review Recent Edits (Priority: P1)

As someone designing a home, I want to open the plan's action history so I can check what I changed while refining a room.

**Why this priority**: Seeing the sequence of edits helps users recognize the change they want to undo.

**Independent Test**: Add a wall, move a door, and open the history. Check that the labels identify both actions in order. Close the history and continue editing.

**Acceptance Scenarios**

1. **Given** a wall addition followed by a door move, **when** I open History from the editor, **then** I see the door move followed by the wall addition, with a readable label for each.
2. **Given** an open history, **when** I close or reopen it, **then** the plan and the availability of Undo and Redo stay the same.
3. **Given** a project with an empty history, **when** I open History, **then** I see an explicit empty state.
4. **Given** a wall move committed through an authorized local MCP client, **when** I open History, **then** I can identify the move and its MCP origin and undo it with Undo.
5. **Given** a history with applied and undone entries, **when** I click either type of entry, **then** the plan, entry statuses, and Undo and Redo availability stay the same.

---

### User Story 2 - Follow Undo and Redo (Priority: P2)

As someone comparing room layouts, I want History to show which edits are currently applied and which I can redo so I can predict what the two controls will do.

**Why this priority**: The action list helps users keep track of their place while trying different edits.

**Independent Test**: Make two edits, leave History open, undo once, redo once, undo again, then commit a different edit. Compare the entries, button availability, and plan after each step.

**Acceptance Scenarios**

1. **Given** two applied edits, **when** I undo the latest edit, **then** the plan returns to the preceding state and the latest edit is marked as undone and available to redo.
2. **Given** an undone edit, **when** I select Redo, **then** the plan reflects that edit again and its existing entry is marked as applied.
3. **Given** two consecutively undone edits, **when** I select Redo twice, **then** both edits are reapplied in their original order, one per selection.
4. **Given** at least one undone edit, **when** I commit a different edit, **then** the previous redo entries disappear, Redo becomes unavailable, and the new edit appears as applied.

### Edge Cases

- A cancelled, rejected, or no-op edit leaves the entries and redo availability unchanged.
- At either end of the history, the unavailable control is disabled. Undoing every edit keeps those entries visible while they can still be redone.
- Saving during an editing session retains the available history. Opening or creating a project starts a fresh history for that project.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** The editor MUST provide a History control alongside Undo and Redo. Users MUST be able to open and dismiss the history without changing the plan or the availability of either edit control. History entries MUST be read-only. Users navigate between edit states one step at a time using Undo and Redo.
- **FR-002** History MUST show one entry per committed undoable edit in reverse commit order, including edits that can currently be redone. Each entry MUST describe the action and what it affected in plain language. Edits made through a local MCP client MUST identify that origin.
- **FR-003** History MUST distinguish applied entries from undone entries. It MUST show an empty state when no entries are available.
- **FR-004** Undo MUST reverse the most recent applied edit, and Redo MUST restore the next undone edit in original commit order. Each invocation MUST move one step, update the plan and open history, and update control availability without adding a separate history entry. The 2D and 3D views MUST reflect the same resulting plan.
- **FR-005** A new committed edit after Undo MUST remove all entries that were available to redo. Cancelled, rejected, and no-op edits MUST leave history and redo availability unchanged.
- **FR-006** History MUST be scoped to the current project editing session. Saving MUST retain the in-session history, and opening or creating a project MUST start with an empty history. History MUST be available offline.

### Key Entities

- **History entry** — A committed undoable edit with an action label, an affected element or group of elements, an origin, a position in the edit sequence, and an applied or undone status.
- **Project editing session** — The period from opening or creating a project until closing or replacing it, during which the project's available edits can be reviewed, undone, or redone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** Users can open History and return to editing in one action each from the editor.
- **SC-002** In a walkthrough with three distinct committed edits, users can identify all three from their labels and correctly identify both the next edit to undo and the next edit to redo after one undo.
- **SC-003** In the undo and redo acceptance scenarios, every step produces the expected plan and history status without duplicate entries, and a new edit after Undo leaves zero entries available to redo.
- **SC-004** In an offline walkthrough, saving retains the action list for the active session and reopening the file restores the saved plan with zero history entries.

## Assumptions

- History follows the editor's undoable edits. Selection, view changes, and saving are outside that sequence.
- Project files store the resulting plan. History is session data. Existing local MCP tools continue to apply their usual validation and authorization.
