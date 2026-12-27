# Contract: Project File, Version 3

**Schema**: [project-file.schema.json](project-file.schema.json) | **Example**: [example.archi](example.archi)

It replaces [version 2](../../002-doors-and-windows/contracts/project-file.md). Only this changes:

- `version` is `3`.
- `pieces` lists the furniture, after `openings`. It is required, and empty when there is none. Its fields are described in
  [data-model.md](../data-model.md#piece). `name` is left out when a piece has none.

What is written, what isn't, how a file is checked and how it is saved stay the same. The rules for a possible plan now include that of
pieces, so a file with a piece inside a wall is refused as damaged. The same goes for a kind that isn't in the list, a size out of range and an
unknown field.

A file whose pieces cover openings is opened, with its marks. Coverings aren't written, because they follow from the plan.

A project in version 1 or 2 gives the existing message, such as "This project uses format 2. This version of Archi opens format 3.", and the file isn't
touched.
