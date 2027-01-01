# Research: Window Openings

**Date**: 2026-12-31 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

The questions were settled by reading the code and the earlier contracts. Nothing was measured, and no outside source was needed. The
choices of the earlier features still apply, and there is no new dependency.

## 1. How a window records the way it opens

**Decision**: The three fields that doors have, `type`, `hinges` and `opensTo`, plus `alsoTilts`. A window always has all four. Its types
are `double` (Two leaves), `single` (One leaf), `sliding`, `tilting` and `fixed`. The first three have the same name and meaning as for a door.

**Rationale**: Drawing, flipping, saving and describing work on the same fields for both kinds. An assistant that can turn a door
can turn a window. Because all fields are always there, going from Two leaves to Fixed and back finds everything again (FR-007) without any code
for it. Double doors already keep their hinges in this way.

**Alternatives considered**:
- *Fields only where the type uses them*: the earlier hinges would be lost, or kept somewhere outside the plan.
- *Another name for the type of a window, such as `opening`*: two names for one idea, in the commands, the file and the tools.
- *Tilt and turn as a sixth type*: the user chose a switch, and it also exists with two leaves.

## 2. Which side is the inside

**Decision**: A function in the core gives the side of a wall that has a room at a given place along it, or nothing when both or neither do. It
uses the faces of the rooms, which the core already works out and keeps for each plan. The same search exists in the editor today, to choose
the side of the sizes. It moves to the core, and the editor uses it from there.

**Rationale**: The commands need it for assistants (FR-018) and the editor for the pointer (FR-003). It has to look at the place and not only at the
wall, because a long wall can have a room beside one part only. An opening never crosses an attached wall, so its middle is enough.

**Alternatives considered**:
- *Storing "inside" instead of left or right*: a window would turn over when a room appears or disappears, which FR-010 rules out.
- *The side from the way the wall was drawn*: only true for the starting outlines.

## 3. The side of a new or moved window

**Decision**: When no side is given:

| Command | Side |
| --- | --- |
| `place-opening` | The inside, or `right` when there is no single inside |
| `move-opening` along the same wall | As it was |
| `move-opening` to another wall | The outside of the new place if it opened to the outside, otherwise its inside. When the new place has no single inside, `right` |

A given side always wins. The editor gives the side of the pointer, but only where there is no single inside.

**Rationale**: `right` is already the documented side of a new door. The specification doesn't say what happens to a window that opens
outwards when it is moved. Keeping it outwards is the same rule seen from the other side, and is what "keep its way of opening" suggests. A
window whose old place had no single inside is treated like a new one. So an assistant and a pointer only differ where the specification
says so.

**Alternatives considered**: *left and right as written, as doors do*: a window dragged to the opposite wall would open outwards half of the time.

Doors don't change: they still open to the pointer's side, and `move-opening` still keeps what is written. The hinges of a window also stay as
written, at the start or the end of the wall, as for doors.

## 4. The signs

**Decision**: Approved by the project owner in the mockup on 2027-01-01. All windows keep their glass in the wall.

| Type | In addition to the glass |
| --- | --- |
| One leaf, two leaves | Each leaf open at a right angle, with the arc of its edge, as for a door. The leaf is a thin double line, as glass, and not the thick line of a door |
| Sliding | Two panes in the wall, one behind the other, that overlap in the middle, and the arrow of a sliding door beside the wall |
| Tilting | A dashed outline in front of the wall, 15 cm deep and a little narrower there than the window |
| Also tilts | The same dashed outline, with the open leaves |
| Fixed | Nothing: today's sign |

**Rationale**: They come from what the plan already draws, so there are few new shapes. They differ by shape and not by colour (FR-013). Dashes already
mean what is above the floor. A door has no glass, so a French window can't be taken for a double door.

**Alternatives considered**: *leaves half open, at 45°*: they take less space, but don't show how far a leaf sweeps, which FR-012 asks for.

**To watch**: two leaves sweep 60 cm into the room above the furniture that stands there. If the owner finds the plan too busy, the mockup
is the place to make the lines lighter.

## 5. Where sizes, toolbar and field go

**Decision**: A window that opens is treated like a door: its sizes go to the side where it doesn't open, and its toolbar and field past
its leaves. A fixed window keeps today's places. One function tells how far an opening of any kind comes out of its wall.

**Rationale**: FR-015, with rules that exist and are tested. Consequence: for most windows the sizes move from the room to the outside. Where several
sizes are close together, the existing rule for doors already replaces the size of the wall on that side.

**Alternatives considered**: *sizes past the leaves, in the room*: far from the window, and over the furniture.

## 6. Changing the type doesn't change the width

**Decision**: The rule that gives a door the usual width of its new type stays for doors only.

**Rationale**: FR-007.

## 7. What is refused

**Decision**: `tilting`, `fixed` and `alsoTilts` for a door, and all four fields for a plain opening, are invalid inputs with the existing message. For a window,
hinges, side and `alsoTilts` are accepted whatever its type, and kept for later when the type doesn't use them.

**Rationale**: A double door already accepts hinges. An assistant can then give the settings in any order within one change. The descriptions of the
tools say which type uses what.

**Alternatives considered**: *refusing what the type doesn't use*: the same settings would be accepted or refused depending on their order.

## 8. Project files

**Decision**: Format 4. A window needs its four new fields. Files in formats 1 to 3 are refused with the existing message and left untouched.

**Rationale**: FR-021 and principle V, which allows no compatibility code before 1.0. The user confirmed on 2026-12-31 that this is acceptable until 1.0 is
tagged. Reading a format 3 file would only take four default values, so it stays cheap to add if the principle is changed one day.

## 9. Older tools and older pages

**Decision**: Archi becomes 0.4.0, so the downloaded tools of an earlier version are refused with the existing message. The number of what the online
page and the relay say to each other goes from 1 to 2. A page that was opened before the update then asks to save and reload.

**Rationale**: The inputs of three commands change, and the [relay contract](../006-online-version/contracts/relay.md#number) asks for a new number in that case. An
existing test fails until its fingerprint is written again.

**Consequence**: Someone who saves such a page and reloads gets the new version, which refuses the file just saved, because it is in format 3. That is
what breaking the format means. The README says it.
