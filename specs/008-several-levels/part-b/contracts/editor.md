# Contract: Editor for Levels

This adds to the [editor for floors](../../contracts/editor.md). **The look is in the [mockup](../../../../design/README.md#levels-within-a-floor)**, approved on 2027-01-02 (FR-044).

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| Left panel, Build | Level step, after Partition | Takes or leaves the tool |
| Left panel, settings of a level | Height, its own ceiling height | `set-level` |
| Left panel, settings of a level | Area, height up to the ceiling | Can't be typed |
| Left panel, settings of a level | Same ceiling as the floor, a tick box | Ticked: follows the floor. Without the tick: a field for its own ceiling, which starts with the height that it has |
| Left panel, settings of an opening | Height above the floor | From the highest level beside it. Windows always have it. Doors and plain openings have it where a level beside them, or their lower edge, isn't at the main height |
| Canvas | Label with the height of a level | Selects it and opens its settings |
| Canvas, under the field for the name of a room | Height | The same, for a room without steps. See [research.md](../research.md#9-how-a-level-is-chosen-on-screen) |
| Canvas | A line or a point of a step | Selects the step. Dragging moves it |
| By the selection | Delete | `delete-steps` |
| By the selection | Size field | The distance from the selected line to the nearest wall, on either side |

## Drawing a step

| Do | What happens |
| --- | --- |
| Click on or near a wall or a step | It starts there. Elsewhere, it starts a closed step |
| Click | One more point. Snap, guides, typed lengths and Alt as for walls |
| Click on a wall, a step or the first point | It ends: one undo step, the smaller side is selected, and its height is ready to be typed |
| Click on a wall or a step after starting elsewhere | Nothing is added. A label says "Go back to the start to close it" |
| Escape, or another tool | What was drawn goes |

The last line is a dry run, so a step that isn't possible says why before the click.

## Shown on the plan

For FR-026 and FR-027. Under the furniture and the walls, over the faded floor:

- **Step**: thinner than a partition, with marks towards the lower side. Without a difference, a plain line. Where it divides nothing, dashed.
- **Height of a level**: a label such as "+15 cm" or "-30 cm", when it isn't at the main height. In a room with several levels, also "0 cm". It avoids the name of the room. Where it doesn't fit, it appears
  after zooming in, as the name of a small room does, and the marks on the step stay. Approved in the mockup, although FR-026 asks for the height of every level.
- **Door or plain opening between two heights**: a line across it, with marks towards the lower side and the difference.
- What is below the main height is also shaded, the lower the darker. The shade is never the only sign.

Names of rooms, areas and sizes of walls stay where they are.

## Pointer

What is on top is taken first: furniture, openings, walls, steps, then labels. A step is caught 8 pixels away, as a partition. Other floors show no steps, and nothing is attracted to them.

Dragging stops at the last possible plan, with the reason. Steps never stop furniture or openings. Heights of levels, marks and labels follow at every movement. Openings keep their height in the wall, also when they are dragged to a part at another height.

## Keyboard and screen readers

Escape and Delete work as for a partition. The label of a level is a button, announced with its room, such as "Living room, 30 cm lower". A selected step says which side is lower and by how much.

## Messages

| When | Message |
| --- | --- |
| Height out of range | From -300 to 300 cm |
| Own ceiling height out of range | From 100 to 1 000 cm |
| The level would reach the ceiling | Its sentence from [commands.md](commands.md#refusals) |
| A drag stops | Its reason from there |

An assistant's change is highlighted on the shown floor, steps and changed levels included.
