# Contract: Project File, Version 5

**Schema**: [project-file.schema.json](project-file.schema.json) | **Example**: [example.archi](example.archi)

It replaces [version 4](../../007-window-openings/contracts/project-file.md):

- `version` is `5`.
- `floors` lists 1 to 20 floors, from the lowest to the highest. `ground` is the id of the ground floor.
- A floor has `id`, `name`, `ceiling` and `thickness`, described in [data-model.md](../data-model.md#floor), then `corners`, `walls`, `openings`, `pieces` and `rooms`, which were at the top of the file before. `name`
  is left out when the user gave none. The lists are required, and may be empty.

What is written for a wall, an opening, a piece or a room stays the same, each still on a line of its own. Everything on a floor only refers to that floor.

A file is refused as damaged when two floors have the same id, `ground` isn't one of them, a height is out of range, or the plan of any floor isn't possible by the existing rules. Floors aren't compared with each other.

**Not written**: the floor that is shown, whether the others are shown, usual names, where floors lie, and what is too tall. A file with a wardrobe that is too tall is opened, with its mark.

A project in version 1 to 4 gives the existing message, such as "This project uses format 4. This version of Archi opens format 5.", and the file isn't touched.

The example has a basement, a ground floor, a Floor 1 and an attic that is smaller, where a wardrobe is too tall.
