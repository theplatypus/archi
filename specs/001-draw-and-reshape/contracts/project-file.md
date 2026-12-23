# Contract: Project File, Version 1

**Schema**: [project-file.schema.json](project-file.schema.json) |
**Example**: [example.archi](example.archi)

A project is one UTF-8 JSON file with the extension `.archi`.

- `format` is always `"archi"`.
- `version` is `1`. Before Archi 1.0 it goes up with any change to the format, and older
  versions are refused rather than converted (constitution, principle V).
- `unit` is always `"mm"`. Every length and position in the file uses it.
- `corners`, `walls` and `rooms` are described in [data-model.md](../data-model.md).
- Numbers are written in full, so a reopened plan is identical to the saved one.
- Unknown fields are refused, so that nothing is lost silently when the file is saved again.

The project's name is the file's name and isn't stored inside. Undo history, zoom, selection, Snap and
Sizes aren't stored either.

## Opening

Checks run in this order. The first failure stops, shows its message, and changes neither the current
plan nor the file.

| Check | Message |
| --- | --- |
| It is JSON with `format: "archi"` | This file isn't an Archi project. |
| `version` is supported | This project uses format *n*. This version of Archi opens format 1. |
| It matches the schema and the rules for a possible plan | This project is damaged and can't be opened. |

The warning about unsaved changes comes after these checks, just before the current plan would be replaced: Save,
Don't save or Cancel. A file that can't be opened therefore never asks about saving first.

## Saving

- The whole file is written, or the previous one is left as it was.
- After a failure: "The project couldn't be saved." with the system's reason. The plan stays marked as unsaved.
