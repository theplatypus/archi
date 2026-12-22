# Feature Specification — Angle Hover Display

**Feature Branch**: `codex/005-angle-hover-display`
**Created**: 2026-12-12\
**Status**: Draft\
**Input**: Show the hovered corner angle and nearby angles as illustrated in the supplied reference, reduce clutter from length dimensions, and distinguish locked angles at a glance.

## Clarifications

### Session 2026-12-12

- Q: Which other room angles should appear when a corner is hovered? → A: Show the interior angles at the two corners directly connected to the hovered corner along the same room outline.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read nearby corner angles (Priority: P1)

As someone refining a room layout in 2D, I want to hover over a corner and read its interior angle alongside neighboring measurements so I can check how the adjoining walls meet.

**Why this priority**: Seeing the related measurements together lets users inspect the room shape in one pass.

**Independent Test**: Open a five-corner room with length dimensions visible. Hover over one corner, move onto its angle badge, then move to another corner and finally onto empty canvas.

**Acceptance Scenarios**

1. **Given** a closed room outline with length dimensions visible, **when** the pointer enters a measurable corner, **then** the interior angle and the angles at both adjacent corners appear together. Each uses an interior arc and a round badge containing the value in degrees. The hovered angle is emphasized, and length dimension annotations are hidden.
2. **Given** the angle display is active, **when** the pointer moves onto the focused angle badge or into its open angle controls, **then** the display stays active and the controls remain usable.
3. **Given** the angle display is active, **when** the pointer enters another eligible corner, **then** the display follows that corner and its neighbors. **When** the pointer leaves the angle interaction, **then** the normal annotations resume with their previous visibility settings.
4. **Given** the room has a name and area label, **when** angle inspection starts or ends, **then** both remain visible according to their normal settings.

### User Story 2 - Recognize locked angles (Priority: P2)

As someone checking a constrained room, I want to recognize which shown angles are locked so I know which corners are fixed before editing.

**Why this priority**: An explicit lock cue helps users interpret two neighboring angles even when they have the same value.

**Independent Test**: Use two adjacent corners with equal degree values and different lock states. Hover over each in turn and check both annotations in color and in grayscale.

**Acceptance Scenarios**

1. **Given** visible angles in both lock states, **when** the user inspects their badges, **then** each locked angle has a closed padlock and a distinct color treatment. Each unlocked angle retains its standard treatment. The distinction holds for both focused and neighboring angles, and accessible names include the current lock state.
2. **Given** an angle stays in the active display, **when** the existing lock action changes its state, **then** the badge and accessible name reflect the new state without another hover.
3. **Given** a locked angle annotation is visible in the normal view, **when** it is unselected, **then** its existing padlock and accessible lock state are still available.

### Edge Cases

- A triangular room shows each of its three corners once. A concave corner shows the actual interior angle, including values above 180°.
- If a corner has no valid interior angle, hovering it leaves the normal view active. An unavailable neighboring measurement is omitted while valid measurements are still shown.
- If the active room or corner becomes unavailable during inspection, the normal annotation display resumes. If length dimensions were hidden before inspection, they stay hidden afterward.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** The 2D editor MUST enter angle inspection when the pointer hovers over a measurable interior corner of a closed room outline. It MUST show the hovered angle and each valid angle at the two corners directly connected to the hovered corner by the walls of the same room outline, without duplicate annotations.
- **FR-002** Each angle shown during inspection MUST use an arc spanning the measured interior angle and a round badge with the current value and a degree symbol. The editor MUST visually emphasize the focused angle while keeping the neighboring values readable.
- **FR-003** During angle inspection, the editor MUST temporarily hide length dimension annotations on the 2D canvas and preserve normal visibility for other plan information such as room names and areas.
- **FR-004** The editor MUST keep angle inspection active while the pointer moves between the focused corner, its badge and its open angle controls. The display MUST update when another eligible corner is hovered and restore the prior annotation visibility when inspection ends or its target becomes unavailable.
- **FR-005** The editor MUST use a closed padlock icon and a distinct color treatment for each locked angle during inspection. The badge MUST retain its degree value, and the annotation's accessible name MUST identify the lock state. Visible annotations MUST reflect changes made through the existing lock action.
- **FR-006** In the normal view, visible locked angle annotations MUST retain their existing padlock and accessible lock state, including when unselected.
- **FR-007** Hovering, switching corners and leaving inspection MUST preserve room geometry, measurement values and lock states.

### Key Entities

- **Interior corner angle** — The measured angle between two walls at a corner of a closed room outline, with a value in degrees and an existing lock state.
- **Length dimension annotation** — A measurement label and its associated marks for a linear distance on the 2D plan.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** In test plans with a triangle, a five-corner room and a concave room, every eligible hover shows the correct focused value and each eligible neighboring value exactly once within 200 ms.
- **SC-002** All tested transitions into and out of inspection hide length dimensions during inspection and restore their prior visibility afterward, including when dimensions started hidden. The inspected geometry and lock states are identical before and after each hover-only sequence.
- **SC-003** At least 9 of 10 participants can identify the locked angle on their first attempt within 5 seconds in a grayscale view showing adjacent angles with equal values.

## Assumptions

- The supplied image guides the arc and round degree badge. Archi's own visual style and existing angle controls provide the surrounding interface.
- The feature concerns pointer hover in the 2D editor and uses the existing angle values and locks.
