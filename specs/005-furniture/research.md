# Research: Furniture

**Date**: 2026-12-27 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Measured" means tried on the project owner's computer that day, with throwaway code that used the real core. That code isn't
kept. The computer was busy with other work, so the times are only good for comparing them with each other. The choices of the
earlier features still apply, and there is no new dependency.

## 1. How a piece is stored

**Decision**: As its own element of the plan: a kind, the place of its middle, an angle, a width, a depth, a height, a height above the
floor, and a name if it has one. Lengths are in millimetres and the angle in degrees. At 0° its back is towards the top of the
plan, and it turns to the right.

**Rationale**: A piece belongs to no wall and no room (FR-016, FR-022), so it stays where it is without any code when walls leave. The
middle doesn't move when the piece turns.

**Alternatives considered**:
- *A wall and a distance, as openings have*: the piece would follow its wall, which the specification rules out.
- *One corner instead of the middle*: turning would move the stored place.
- *The room stored in the piece*: it would have to be kept right after every wall edit. It follows from the place instead.

## 2. What counts as overlapping a wall

**Decision**: The rectangle of the piece against the shapes of the walls as they are drawn, each made convex, and the joints where
three or more walls meet. An overlap of up to 0.5 mm is accepted.

**Rationale**: What the user sees is what is checked. The tolerance is above any rounding, and half of what walls themselves
are allowed. The place for a piece is looked for with 0.5 mm, and the plan checked with 0.51 mm. With the same number for both, a wall that went exactly 0.5 mm into a piece could be
accepted because of a rounding, and the saved project refused as damaged. Overlaps don't add up, because each check looks at the plan and not at the last move.

**Measured**: 333,206 points taken 1 mm inside the faces of rooms, on 1,500 randomly reshaped plans. None was inside one of these
shapes, so a piece can touch every face of every room, corners included.

**Alternatives considered**: checking against the outline of the room. Pieces may be outside rooms, and walls that stand free
in a room aren't part of its outline.

## 3. The nearest possible place

**Decision**: For each wall, work out where the middle of the piece can't be: the shape of the wall grown by the rectangle of the
piece. The nearest possible place is then the wanted one, the nearest point of an edge of these shapes, or a point where
two edges cross. Edges are taken from the nearest, and the search ends at the first edge that is further than the best place found.

**Rationale**: It is exact, whatever the angles of the walls and of the piece, and finds corners by itself. The mockup uses the same
method.

**Measured**: on 400 random plans and pieces, a fine grid never found a nearer place. The ordered search and a plain one
gave the same places in 14,048 cases. One search took 1 ms in a home of 50 walls when a place was found, and 4 ms when there was none.

**Alternatives considered**:
- *Pushing the piece out of one wall after another*: it can go back and forth between two walls and never settle.
- *Trying places on a grid*: slower, and never exactly against a wall.

## 4. How pieces follow walls

**Decision**: One step in the core, after every command that changed walls or corners, once walls and openings are found possible:

1. A piece that overlaps no wall stays. One that was in a room also has to be in a room still.
2. Any other piece goes to the nearest possible place to where it was. If it was in a room, only places in a room count.
3. Without such a place, the command is refused, naming the piece.

Deleting walls opens rooms, so after `delete-walls` a piece doesn't have to be in a room. `start-plan` has no pieces to
follow.

**Rationale**: A drag always starts again from the plan before the drag, so dragging back restores every piece without more code. Pieces
don't depend on one another, so their order doesn't matter. Checking walls and openings first gives their reasons priority, and saves
the work for plans that are refused anyway.

The room in point 1 matters when an outside wall is dragged past a piece in one movement: nothing overlaps, but the
piece would be left outside.

**Measured** on 1,757 random wall edits with up to 8 pieces, some at an angle: 1 refused for a piece. In the others, 12,284 pieces stayed
exactly in place and 1,764 moved aside. None was in a wall as drawn or outside every room.

**Consequence**: a piece that no longer fits in its room can end up in the next one, as an opening goes past a partition.
The approved mockup does this.

**Alternatives considered**: following in the editor, which would give an assistant other results than the user (principle IV).

## 5. Keeping up with the pointer

**Decision**: Compare bounding boxes first. The exact shape of a wall, and the shapes of section 3, are only worked out for a piece near that
wall. What follows from the walls is kept with the plan, as rooms and outlines are now.

**Rationale**: A blocked drag tries about 12 plans for each movement, so everything that follows a wall counts 12 times.

**Measured** with 50 walls, 30 openings and 60 pieces, for the 12 tries of one blocked movement, alternating with and without pieces:

| | Median | 95% |
| --- | --- | --- |
| Without pieces | 23 ms | 52 ms |
| With 60 pieces | 30 ms | 60 ms |
| Of which following | 7 ms | 17 ms |

The slow 5% are there without pieces too. The limit of SC-007 has to be confirmed in a browser, on a computer that isn't busy.
The first version, which worked out every shape for every piece, cost about 20 ms instead of 7.

**Alternatives considered**: fewer tries in a blocked drag. That would change how walls feel, which SC-011 forbids.

## 6. Which pieces cover an opening

**Decision**: Worked out from the plan each time it changes, and never stored. On both sides of the wall, the zone in front of the opening is
as wide as the opening and 10 cm deep. A piece covers it when its rectangle reaches into the zone and their heights
overlap.

**Rationale**: There is nothing to keep right: marks appear and go away with the plan, whoever changes it and
however (FR-011). It can't refuse anything, because it isn't one of the rules for a possible plan.

**Measured**: 0.14 ms for 30 openings and 60 pieces.

**Alternatives considered**: a list of warnings in the plan. It could go stale, would be in every undo step, and FR-031 forbids saving it.

## 7. How a warning reaches the assistant

**Decision**: The answers "changed" and "tried" get a list of warnings: each piece and opening that go together now and didn't
before, with one sentence. `describe-plan` always gives all of them.

**Rationale**: The change is applied, so it can't be a refusal. Only what is new is said, so that an assistant isn't told
about an old choice of the user with each change. The panels use the same sentence.

**Alternatives considered**:
- *A warning in the result of each command*: a list of changes can cover a window in one step and free it in the next. Only
  the end matters.
- *Only in `describe-plan`*: the assistant would have to read again after each change, and FR-029 asks for it in the answer.

## 8. Commands

**Decision**: Four: `place-piece`, `move-piece`, `set-piece` and `delete-pieces`. A copy is a `place-piece` with the
values of the original. An angle is part of a place, so turning is a `move-piece`.

A place is either a point with an angle, or *against a wall*: the wall, its side and the distance from its start. The command
then works out the middle and the angle once. No link to the wall is kept.

**Rationale**: As for openings, commands go exactly there or are refused, and the editor looks for the nearest place first. An assistant
reads walls and sizes, so "against this wall, 1.2 m from its start" is easy for it, while a middle and an
angle beside a slanted wall are not. SC-009 depends on this.

**Alternatives considered**:
- *`copy-piece` and `turn-piece`*: two more tools for the assistant to choose from, which do nothing new.
- *Commands that go to the nearest place by themselves*: an assistant would believe that a piece is where it asked.
- *Giving the nearest place in a refusal*: to be added if assistants need it to reach SC-009.

## 9. The list of pieces

**Decision**: In the core, as data: 39 kinds with their name, types of room, usual sizes and heights. A project file stores the kind,
such as `base-cabinet`, and its own sizes. The signs on the plan are drawn in the user interface, one for each kind.

**Rationale**: The editor, the commands, the file and the assistant need the same list. A later change of a usual size
doesn't change saved projects.

**Measured**: the kinds with their sizes and heights are 3,974 characters in `describe-plan`, which is little next to a furnished
home.

**Alternatives considered**:
- *A command of its own to read the list*: FR-029 asks for it with the plan, and all tools that read share one way today.
- *Any text as a kind*: a file could then hold a piece that Archi can't draw.

## 10. Turning, copying and resizing on screen

**Decision**: The editor chooses the place, and the core offers what it needs for that: overlapping a wall, the nearest place, the distance to the
nearest wall, the room.

- **Quarter turn**: the nearest place at the new angle, in a room if the piece was in one.
- **Copy**: beside the original, on the first side with no wall and no piece at its height, up to six places away. Otherwise the nearest possible place.
  Pieces entirely above or below it don't count, so that the copy of a wall cabinet stays in its row above the base cabinets. The project
  owner asked for this on 2026-12-28, after the mockup, where every piece counts.
- **Handles**: the search by halves stops where a wall is reached. It checks the piece alone, not the whole plan.
- **Drag**: a dry run of `move-piece` at the nearest place. If that is further from the pointer than half the longest side of the piece plus 40 cm,
  the piece stays where it was.

**Rationale**: These are the distances and rules that were tried and approved in the mockup.

## 11. Selecting one of several pieces

**Decision**: Pieces are drawn from the lowest top to the highest, so the browser finds the highest one under the pointer. A click on
the selected piece, without dragging, selects the next one below that point. Dragging always moves what is under the pointer
and selected, or else the highest piece.

**Rationale**: No list and no menu are needed, and a wall cabinet over a base cabinet stays reachable.

## 12. Order after the chat

**Decision**: Build this after [the chat](../004-assistant-chat/plan.md) is merged. The version of Archi goes up at the start.

**Rationale**: Both change `store.ts`, the left panel, the messages between the page and the tools, and the wording for assistants. The page and
the tools refuse to work together when their versions differ. Their messages change here, so an old tools file must be recognised.
