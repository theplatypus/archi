# Research: Several Levels, Part B

**Date**: 2027-01-02 | **Spec**: [spec.md](../spec.md) | **Plan**: [plan.md](plan.md)

This is about levels within a floor. "Tried" means with throwaway code on the real core, on the project owner's computer, that isn't kept. The choices of [Part A](../research.md) still apply, and there is no new dependency.

## 1. Where steps are kept

**Decision**: The `Plan` of a floor gets two more lists, `steps` and `levels`. A step is one chain with its points. It isn't a wall, and has no corners in the list of corners.

**Rationale**: FR-028 says that steps never change a room, an area or the size of a wall. All of these are worked out from corners and walls, so what isn't in those lists can't change them.

**Alternatives considered**:
- *A third kind of wall, without thickness*: every rule about walls, every size, lock, opening and room would have to leave it out. One that is forgotten breaks FR-028.
- *A graph of points and lines, as for walls*: an id for every line, and more commands. Users delete a whole step, and one step seldom has more than a few lines.

## 2. What divides a room

**Decision**: Levels are worked out for each room, from its outline, the walls that stand free in it, and the lines of steps, cut where they cross. The spaces between these are the levels. What is left open, such as a step with a free end,
divides nothing. An end that is attached counts as reaching 1 mm further, so that it always meets the face of its wall.

**Rationale**: FR-030 lets walls and steps cross. A wall across a step then gives four levels without cutting or changing the step, and deleting that wall gives two again.

**Tried**: on 4,000 random plans with up to three partitions and four steps, from wall to wall or closed, and crossed by walls. Free ends and a step that ends on another one were only tried on single examples. The 21,733 levels filled their rooms each time. The largest difference in a whole plan was 80 mm², less than a square centimetre.

**Measured**: with 50 walls and 10 closed steps, which make 63 levels, half of the times were under 1 ms. The slow ones, 5 in 100, took from 2.5 to 8 ms or more, and differed a lot between five runs, as other programs were running.
Working out the rooms of the same plan takes 0.4 to 0.8 ms, with slow ones too.

**Consequence**: a drag tries several plans for one movement, so this is too much to do again each time. The levels of a room are kept as long as its outline, the walls in it and its steps are the same. A room without a step is one level, without
dividing anything. A plan without steps and heights does none of this work.

## 3. How a height stays with its level

**Decision**: A height is kept with a point inside its level, as the name of a room is. After each edit, every level looks for the level that it was:

1. If walls or steps moved: the one with which it shares a part of a wall or the side of a step, between the same ends. If there are several, the larger one. If there is none, as in 2.
2. If nothing moved, but something was added or deleted: the level that it was a part of, or the largest of those that became part of it.

Its height and its own ceiling are taken from there, and the point is put inside it again if it no longer is. A height whose room is open keeps its point, and comes back when the room is closed.

**Rationale**: FR-032 and the edge cases follow from this rule, without one for each command. Every movement of a drag starts from the plan before the drag, as today, so dragging back gives the first heights again.

**Tried**: 9,710 random divisions and joinings, all right. A partition was dragged by up to 5 m into the next room, a step across a whole room, and a platform to its other end. Each level kept its height. Comparing all
levels takes up to another 1 ms on the plan above, and 1.3 to 6 ms in the slow cases. So only rooms that changed are compared.

**Alternatives considered**:
- *Only the point, without comparing*: a wall that is dragged past the point would give its height to the room next door.
- *Only what overlaps most*: a partition that is dragged far would do the same.

## 4. Steps that follow walls

**Decision**: An end of a step says to which wall or other step it is attached. When that one moves, the end slides in the direction of its own line, as the end of a partition does. If it would no longer be on it, the edit isn't possible,
with the reason "There is a step here". Splitting a wall gives the end to the half where it is. Deleting a wall, or a step, leaves a free end.

**Rationale**: FR-030 and FR-031, in the way that users know from partitions.

## 5. What counts as not possible

**Decision**: Steps must not cross or touch each other or themselves, except where one is attached. A line has at least 8 cm, as a wall. Nothing else is refused: a step may lie anywhere beside or under a wall, and a level may be very small.

**Rationale**: A wall that is dragged over a step makes very small levels for a moment. Refusing these would stop the wall, which the specification doesn't want. Its label appears after zooming in, as for rooms.

**Adding** is stricter than moving: a new step has to stay inside one room. Otherwise, it wouldn't be clear which side is the smaller one, which gets the height.

## 6. What something stands on

**Decision**: One function gives the height under a piece, and one that beside an opening: the highest level that touches it. A piece touches a level when its middle is in it, or when an edge of the level goes through the piece. An
opening touches the levels along its width on both faces of its wall. Outside rooms, it is the main height.

A piece keeps its height above the floor. An opening keeps its place in the wall: its lower edge is stored from the main height, as `bottom`, for doors and plain openings too. Its height above the floor, which people and assistants see and give,
is worked out from the highest level beside it.

**Rationale**: FR-033 to FR-035, as the owner decided on 2027-01-02. Both are stored in the way that changing a level changes neither (FR-034).

**Consequence**: a door that stood on the floor no longer does when the rooms on both sides go down. So doors need a height that can be typed, which they don't have today. It is only shown where there are levels, so that a home without them stays as it is.

**Alternatives considered**:
- *Openings that move with the floor*: the first version of the specification. A window would leave its place in a real wall because someone builds a platform in front of it.
- *Only windows keep their place*: simpler, but not what the owner decided, and a garden door doesn't move either when the floor inside is lowered.
- *Giving assistants the height from the main height*: two ways to count, one for furniture and one for openings.

## 7. The ceiling of a level

**Decision**: A level stores its own ceiling height only when the user gave one. Whether a level that follows the floor stays below its ceiling is checked on all heights that are kept, those of open rooms included, each time a height or a
ceiling changes.

**Rationale**: Then no other edit can be refused for it. Otherwise, closing a room could fail because of a ceiling that was lowered while it was open.

**Consequence**: commands about a plan get the ceiling of their floor too, which a new step needs for its first 15 cm (FR-024). The registry gives it to them.

## 8. Names in the code

**Decision**: `FloorStep` for a step, because `Step` is one in the history. Ids are `t1`, `t2` and so on, because `s1` is a floor. A level has no id: as for rooms, a point inside says which one is meant.

## 9. How a level is chosen on screen

**Decision, approved in the mockup on 2027-01-02**: a click on the label with its height selects a level and opens its settings. In a room with several levels, the ones at the main height have a label too, "0 cm". A room without a step has no such label, so a
small button, "Height", is under the field that opens when its name is clicked.

**Rationale**: FR-022 wants a height for a whole room without drawing, but the specification doesn't say where to start. A click on the empty floor of a room clears the selection today, and homes at a single height must feel as before (SC-011).

**Alternatives considered**:
- *A click on the floor selects the level*: changes what the most frequent click does.
- *A tool in the Build panel, then a click on the room*: in a zone that the specification names, but two steps away from the room.

## 10. Versions

**Decision**: Format 6, Archi 0.6.0 and number 4 of the relay, built on Part A. Main has windows since 2027-01-01, in format 4, and merges with this branch without a conflict.

**Rationale**: FR-042 asks for a new format with each part.
