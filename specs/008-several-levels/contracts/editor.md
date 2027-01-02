# Contract: Editor for Floors

This adds to the earlier editor contracts. The look and the zones come from the [approved mockup](../../../design/README.md), under "Floors of the building". Every change goes through the session, using the
[commands](commands.md).

## Controls by zone

| Zone | Control | Does |
| --- | --- | --- |
| Top bar | The name of the floor, after the menu of the project | Opens or closes the list of floors |
| Top bar, list | A floor, with its area | Shows it and closes the list |
| Top bar, list | Add above, Add below: Same outside walls, Blank | `add-floor`, then shows it and closes the list |
| Top bar, list | Whole home | Its area. Only with several floors |
| Top bar, list | Show Ground floor faded, or Show where other floors differ on the ground floor | Shows or hides all of the other floors. Only with several floors |
| Top bar, list | Settings of Ground floor | Opens the settings of the shown floor and closes the list |
| Top bar | Total area | That of the shown floor |
| Left panel, settings of a floor | Name, ceiling height, thickness | `set-floor` |
| Left panel, settings of a floor | Lies at | Says how high it lies. Can't be typed |
| Left panel, settings of a floor | Delete this floor | `delete-floor`. Not possible for the only one, with the reason under it |
| Canvas, message | Undo | Undoes the deletion that the message is about |

The list is in the order of the building, with the highest floor first. Names that are too long end with "…", and the whole name is in the tooltip.

The settings of a floor stay open when another one is shown, and are then about that one. Selecting something doesn't close them. They close like the other panels.

## Pointer

Everything works as before on the shown floor. Other floors don't react: a click on one is a click on what is there on the shown floor, or on nothing.

| Distance | |
| --- | --- |
| Attraction to walls and corners of other floors | 8 pixels, like the others |

- A wall is attracted to another one in the same direction: its middle on the middle, or a face on the same face. Ends of walls are also attracted to corners.
- A guide shows what attracts. Alt, or Snap off, stops it. Hiding the other floors does too.
- Joining a corner or a wall of the shown floor comes first. At the same distance, the shown floor wins.

## Shown on the plan

The other floors are drawn over the white of the rooms, and under the furniture, walls and everything else of the shown floor.

- **Faded floor**: flat and pale, with the shapes of its walls and openings. No sizes, names of rooms or furniture.
- **Outside walls that don't line up**: also faded, each with the name of its floor on it, turned along the wall. Two floors with a wall at the same place share one label. A label avoids the names of rooms, and is left
  out when the wall is shorter than it on screen.
- **Distance to another floor**: while one outside wall is selected or dragged, a white label with a line, from outside face to outside face, for the floor above and the one below. Near the lower or left end of the
  wall, away from the toolbar. None where they line up.
- **Marks**: those of furniture, now also for what is too tall. Something that is both has one mark.
- **Fit**: the shown floor. On a blank one, the floor next to it, so that it doesn't jump.

## Keyboard and screen readers

| Key | Does |
| --- | --- |
| Escape in the list | Closes it, and nothing else |
| Tab in the list | Goes through its buttons, from top to bottom |

The button in the top bar is announced as "Floor: Floor 1". The shown floor is the current one of the list. Changing floor is announced. Undo and redo add the floor when it isn't the shown one: "Undo: Move wall, on Floor 1". An outside wall of another floor isn't announced,
because it can't be used, but the distance is part of what is said about the selected wall.

## Messages

| When | Message |
| --- | --- |
| A floor was deleted | Attic deleted, with Undo |
| An assistant changed floors that aren't all shown | Claude: Add two bedrooms, on Floor 1 |
| An assistant deleted the shown floor | Claude: Delete floor. Floor 1 is gone, this is Ground floor |
| An assistant changed more than three floors | Claude: Smaller rooms, on 4 floors |
| An assistant took such a change back | Claude: Undo “Add two bedrooms”, on Floor 1 |
| No walls to copy | Ground floor has no closed room, so there are no outside walls to copy |
| 20 floors | A home can have 20 floors at most |
| Ceiling height or thickness out of range | From 100 to 1 000 cm, or from 0 to 100 cm |
| A gesture makes something too tall | Its sentence from [data-model.md](../data-model.md#sentences-for-what-is-too-tall), in amber |

What an assistant changed is only highlighted on the shown floor. When a gesture both covers an opening and is too tall, the label gives the covering and the settings give both.

## Width of the top bar

Snap and Sizes lose their words when the workspace is 740 pixels wide or less, and the assistant button at 640. At 540, the two names lose their arrows. The bar then still fits in the smallest window, 760 pixels, with the chat open. When there is still no space for all of it, as with long names or a wider font, the two names get shorter, and nothing else.
