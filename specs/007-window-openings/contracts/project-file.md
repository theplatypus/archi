# Contract: Project File, Version 4

**Schema**: [project-file.schema.json](project-file.schema.json) | **Example**: [example.archi](example.archi)

It replaces [version 3](../../005-furniture/contracts/project-file.md). Only this changes:

- `version` is `4`.
- A window has `type`, `hinges`, `opensTo` and `alsoTilts`, after `aboveFloor`. All are required, also when its type doesn't use them. They are described in
  [data-model.md](../data-model.md#window).

What is written, how a file is checked and how it is saved stay the same. A window without one of these fields, or with another value, is refused as damaged.

A project in version 1, 2 or 3 gives the existing message, such as "This project uses format 3. This version of Archi opens format 4.", and the file isn't
touched.
