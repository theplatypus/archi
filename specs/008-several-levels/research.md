# Research: Several Levels, Part A

**Date**: 2027-01-01 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

This is about the floors of the building. Levels within a floor (Part B) get their own plan. "Measured" means tried that day on the project owner's computer, with throwaway
code that used the real core and isn't kept. The choices of the earlier features still apply, and there is no new dependency.

## 1. What the home is made of

**Decision**: A new `Home` holds the floors, from the lowest to the highest, and says which one is the ground floor. Each floor has an id, a name if the user gave one, a ceiling height, a
thickness and a `Plan`. **`Plan` doesn't change**: it stays what it is today, the walls, openings, furniture and room names of one floor.

**Rationale**: FR-004 says that floors never change each other. When each has a plan of its own, no code can break that, and the rules, the geometry and the 19 commands that change a plan
work on any floor without knowing that there are others. What is worked out for a plan is kept with it, so floors that don't change cost nothing.

**Alternatives considered**:
- *One plan whose walls each have a floor*: every rule, gesture and drawing would have to leave out the other floors. One that is forgotten would push a wall on another floor.
- *A session for each floor*: there has to be one undo history (FR-018, constitution IV).

## 2. How a command says which floor it is about

**Decision**: Every command about a plan takes one more input, `floor`. The registry adds it, takes it out again and hands the command the plan of that floor, so those commands
don't change. With a single floor it can be left out. With several, a command without it is refused, and the message lists the floors with their ids.

**Rationale**: FR-039 asks for that refusal. Falling back to the floor that the user sees would make the same request do different things, depending on a click that the assistant
doesn't know about.

**Alternatives considered**:
- *A "current floor" in the session, set by a command*: a hidden state shared by the user and the assistant, which one could change under the other.
- *One `floor` for a whole transaction*: an assistant couldn't add a floor and change another one in a single step.

## 3. Ids

**Decision**: The id of a wall, corner, opening or piece is unique on its floor, not in the home. Floors have ids of their own, such as `s1`. Results and warnings always come with their floor.

**Rationale**: Commands choose free ids from their plan, and copied walls keep theirs. Ids that are unique in the home would need every command to see the whole home.

**Accepted drawback**: an assistant that names the wrong floor may find a wall with the same id there. It always has to name a floor, the answer names it again, the message in Archi too, and one
undo takes it back. SC-010 checks it.

## 4. Undo

**Decision**: A step keeps the home before and after it. The floor that a step is about is worked out by comparing both: the floors that are new, gone or different. When undoing, Archi
shows one that the step is about: the one shown already if it is among them, else the lowest. If it is gone afterwards, the nearest one below is shown, or else above.

**Rationale**: Unchanged floors are the same objects in both homes, so a step costs no more than today, and comparing them is immediate. Nothing has to be recorded that could be wrong.

## 5. What gestures work on

**Decision**: `session.on(floor)` gives a small view of the session: the plan of that floor, and `run`, which adds the floor to each command and answers with the plan of that floor. The gestures of the
editor take this view in place of the session.

**Rationale**: Gestures need exactly these two things today. 24 places in the editor read the plan of the session, and they stay as they are. Only the type of what they get changes.

**Alternatives considered**: passing the floor to each gesture. More code, and one that is forgotten would change another floor.

## 6. Which outside walls are copied

**Decision**: A wall is copied, whole, when one side of it is in a room and the other outside. It keeps its place, thickness, kind and id, and is unlocked. A corner that was attached along a wall that isn't
copied becomes a free one. What is called outside leaves out walls that stand free inside a room.

**Rationale**: The core already works out the faces of each room and those seen from outside. Walls that stand inside a room are in that second list too, as a group of their own, so they have to be left out:
a small closed store room in the middle of a hall would otherwise be copied. The mockup doesn't do this yet.

**Alternatives considered**: cutting a wall where only a part of it is outside. The copy would then have other walls than the floor below, and no wall is ever cut by itself.

## 7. Where outside walls line up

**Decision**: Two faces line up where they have the same direction and are within half a millimetre of the same line. Only the parts where both are there count, so one wall can line up over a part of its
length. The thickness doesn't matter. It is worked out for what is shown, also during a gesture, and never stored. Only the drawing and the distance use it.

**Measured**: comparing the outside faces of a floor of 50 walls with two others takes less than 0.01 ms. Working out the rest of such a plan takes 0.4 to 0.6 ms, as today. So nothing has to be kept or put off during a drag.

**Rationale**: The specification says to the millimetre, which is how lengths are typed. Half of one is above any rounding.

## 8. Snapping to another floor

**Decision**: The functions that choose where a wall or a corner lands get one more list: the corners and the lines of walls of the faded floor, as plain points and lines without ids. A
wall is attracted middle on middle, or one face on the same face. At the same distance, the own floor wins. Joining a corner or a wall comes before all of this, as today.

**Rationale**: What has no id can't be attached to, so FR-016 holds by itself. The constitution (VII) is met in the same way: only the place is kept.

## 9. Too tall for the ceiling

**Decision**: One more function beside coverings gives what is too tall, from a plan and its ceiling height: pieces whose middle is in a room, and openings in a wall of a room, whose top is more than 0.01 mm
above the ceiling. It gives the sentence too. The marks, the label during a gesture, the reasons in the settings and the warnings for assistants take both lists.

**Rationale**: FR-045 wants the same mark as for coverings. As with these, no rule and no command may ask for it, and a test checks this.

**Alternatives considered**: writing both kinds as one list in the core. Coverings depend on the plan alone and are kept with it, while this also depends on the floor.

## 10. What an assistant reads

**Decision**: `describe-plan` gives all floors with everything on them, from the lowest to the highest, plus which one is shown. The kinds of furniture are given once. It takes an optional `floor`: that one is then given in
full, and the others with their name, heights and area only.

**Measured**: a floor of 50 walls, 30 openings and 60 pieces takes 51,000 characters, 4,000 of which are the kinds of furniture. Five of these take about 240,000, a quarter of the largest message. Twenty would take about 940,000,
just under it. A home that is larger still can be read one floor at a time, which the answer says. Trying a change in it gives the existing message, that it is too large to be sent.

**Rationale**: FR-038 asks for everything, and one reading keeps the version check simple. But some assistants cut long answers, and most changes are about one floor, so they can ask for less.

## 11. Ceiling height, thickness and position

**Decision**: Each floor stores its ceiling height and its thickness up to a floor above, in millimetres. Where it lies is never stored: it is the sum of the floors between it and the ground.

**Rationale**: FR-010 then holds by itself after every change. The highest floor keeps a thickness too, which counts once there is a floor above.

## 12. The file, and the feature that comes before

**Decision**: The project file becomes **format 5**, and Archi **0.5.0**. This is built after [window openings](../007-window-openings/spec.md) is merged.

**Rationale**: That feature is being built now in another branch. It takes format 4, Archi 0.4.0 and number 2 of the relay, and changes the same parts of the core. Both at once would mean two different formats with
the same number. The [example](contracts/example.archi) here already has its windows.

**Alternatives considered**: putting both in format 4. They would have to be merged on the same day, because main goes online by itself.

## 13. The list of floors

**Decision**: A popover of Radix under the name of the floor in the top bar, with plain buttons. Not a menu.

**Rationale**: It also holds a switch and pairs of buttons, which a menu doesn't allow for screen readers. Radix is there already, moves the focus in and back, and closes with Escape or a click elsewhere.
