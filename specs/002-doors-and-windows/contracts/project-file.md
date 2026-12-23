# Contract: Project File, Version 2

**Schema**: [project-file.schema.json](project-file.schema.json) |
**Example**: [example.archi](example.archi)

It replaces [version 1](../../001-draw-and-reshape/contracts/project-file.md). Only this changes:

- `version` is `2`.
- `openings` lists the doors, windows and plain openings, described in [data-model.md](../data-model.md). It is required, and
  empty when there are none.
- An opening has exactly the fields of its kind. Any other field is refused.

What is written, what isn't, how a file is checked and how it is saved stay the same. The rules for a possible plan now
include those of openings, so a file with a door outside its wall is refused as damaged.

A project in version 1 gives the existing message: "This project uses format 1. This version of Archi opens format 2."
