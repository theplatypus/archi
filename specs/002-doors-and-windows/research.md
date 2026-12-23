# Research: Doors and Windows

**Date**: 2026-12-23 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Measured" means tried on the project owner's computer that day, with throwaway code that used the real core of
the first feature. That code isn't kept. The choices of the
[first feature](../001-draw-and-reshape/research.md) still apply, so nothing about the stack was looked at again.

## 1. How an opening is stored

**Decision**: As its own element, with the id of its wall and the distance from the start corner of that wall to the
middle of the opening.

**Rationale**: It moves with its wall for free, can't leave the line of the wall, and stays one number to change.
The wall itself doesn't change when an opening does, so a lock on the wall doesn't concern its openings (FR-028).

**Alternatives considered**:
- *A list inside each wall*: moving an opening to another wall would change two walls, and a locked wall would
  refuse it.
- *Two corners that cut the wall*: every door would make three walls out of one, and sizes, thickness and locks
  would have to be kept in sync. The first feature avoids this for partitions too.
- *A position in the home*: it would have to be brought back onto its wall after every edit.

## 2. Where there is space on a wall

**Decision**: From the wall faces that Archi computes for its sizes. The attached corners cut a wall into parts. In
each part, the free space is what the faces on both sides have in common.

**Rationale**: The faces already stop at the real corners and at the sides of attached walls, whatever their angle
and thickness. The distances shown by a door are then always consistent with the sizes of the room.

**Measured**: the starting room with a partition at 400 cm gives 0 to 396.5 cm and 403.5 to 1,000 cm on the top wall,
which are the inside sizes shown on screen.

**Alternatives considered**: working from wall outlines, as the mockup does. An outline stops at the reference line of
the wall it is attached to, not at its face, so that case needs a second calculation.

**Limit**: in very sharp corners, under about 20°, faces stop square at the corner. An opening may then touch the
other wall by a little. The same goes for a corner where three or more walls meet with less than about 60° between two of
them, or between one and the line of another, and for two walls of different thickness that are almost in line, because
their shapes overlap each other there. Measured on three walls of 30, 30 and 7 cm: 6 mm, inside the joint.

**Added in phase 5**: a face can go past a corner where two walls are almost in line. Free space stops at the corner. Without
that, an opening could be placed before the start of its wall, and the saved project couldn't be opened.

## 3. How openings follow walls

**Decision**: One step in the core, after every command that changes walls or corners:

1. Each opening goes back to its place in the home. If its wall turned, it keeps its distance to the end that didn't
   move.
2. It belongs to the part of the wall where its middle is.
3. In each part, openings are pushed just enough to fit, in their order.
4. The usual rules then accept or refuse the whole plan.

An opening that the command itself placed or moved isn't carried or pushed. It has to fit where it was put.

**Rationale**: A drag always starts again from the plan before the drag, so dragging back restores every opening
without any extra code (FR-024). Point 2 lets a partition go past a window, as approved in the mockup.

**Measured** on 3,505 random wall edits with up to 9 openings: 3,381 accepted and 124 refused. Of the openings on walls
that kept their direction, 26,865 stayed exactly in place and 1,205 moved. All 1,205 touched what pushed them. None
was lost, left its wall or overlapped another one.

**Measured** with 50 walls and 30 openings: 0.2 ms on top of the 2.1 ms of a wall move.

**Alternatives considered**:
- *In each command that moves walls*: seven places to keep the same, and an eighth one to forget.
- *In the editor*: an agent would get other results than the user (principle IV).
- *Refusing any wall move that touches an opening*: the locked feeling this project started over to avoid.

## 4. Rounding

**Decision**: The place worked out for an opening that follows a wall is rounded to a millionth of a millimetre.

**Rationale**: **Measured** in the same trial: adding and removing the same distance left differences far below a
micrometre on 16,843 of the 26,865 openings that hadn't moved. They would slowly build up, and could make two equal
plans look different, and so show an unsaved mark for nothing.

**Alternatives considered**: whole tenths of a millimetre, which would visibly move openings on slanted walls after
many edits.

## 5. The reason shown when a drag stops

**Decision**: Show the reason of the refused try nearest to the place where the drag stops, not that of the place under
the pointer.

**Rationale**: FR-025 asks for the opening that blocks. When the pointer is far beyond, the plan there is often impossible
for another reason first. The mockup had this problem too: it said "Past the end of the wall" when a window was in the
way.

**Consequence**: walls without openings may also show a more precise reason than before. Two did, in the existing tests:

| Drag | Before | Now | Why |
| --- | --- | --- | --- |
| A wall onto the opposite one | No space left | Too short | The walls between them can't be shorter than 8 cm |
| The end of a partition onto another partition | Walls can't cross | Walls overlap | They touch before they cross |

## 6. Commands

**Decision**: Four commands: `place-opening`, `move-opening`, `set-opening` and `delete-openings`. See
[contracts/commands.md](contracts/commands.md).

**Rationale**: They match what a person says, and what an agent would look for. A typed distance is a move, and
dragging a handle is a new width that keeps the other edge, so neither needs a command of its own. The rules of
FR-004 and FR-019 about hinges and usual widths live in the commands, so that an agent gets them too.

**Alternatives considered**: one command for each kind of opening, which triples the list, or one command that does
everything, whose inputs would mostly not apply.

## 7. Seeing where things fit

**Decision**: `describe-plan` also lists the free space on each wall. The core gives the editor the nearest possible
place for a width.

**Rationale**: An opening that slides always lands on a possible place at the first try, so sliding needs no search and
never stops with a reason. An agent can place a door without guessing.

## 8. Selection

**Decision**: The editor holds one selected opening beside the selected walls. Setting one clears the other. The
settings panel shows what is selected.

**Rationale**: FR-035. The existing code for walls doesn't have to learn about another kind of element.

**Alternatives considered**: one list of mixed elements, useful once several kinds can be selected together. Nothing asks
for it yet.

## 9. Drawing an opening

**Decision**: Draw it over the wall: first a shape in the colour of the floor, then its sign. It is drawn in millimetres
like walls, with lines that keep the same width at any zoom.

**Rationale**: Walls are drawn as before, and an opening only redraws when the plan changes.

**Alternatives considered**: cutting holes in the wall shapes or masking them, which costs more for the same picture.

## 10. File format

**Decision**: Format 2 adds a list of openings, required even when it is empty. Format 1 is refused with the existing
message. The example of the first feature becomes the test for it.

**Rationale**: Principle V rules out compatibility code before Archi 1.0. Keeping the number at 1 would make files
that an earlier Archi calls damaged instead of unsupported.
