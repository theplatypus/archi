# Contract: Commands, Files and Tools

**Nothing changes**: no command, input, refusal, file format or tool is added or changed. The numbers of the format and the relay stay.

What is done in 3D uses commands that exist:

| In 3D | Command |
| --- | --- |
| Pull an arrow along the floor | `move-piece`, with the place and without an angle |
| Pull the arrow upwards | `set-piece`, with `aboveFloor` only |
| Settings of a wall, opening, piece or floor | As on the plan |
| Turn by a quarter, copy, delete, lock, flip | As on the plan |

Each is run with `origin: { kind: "user" }` on the shown floor. One letting go is one step to undo.

A test checks that the descriptions of all tools are the same before and after this feature.
