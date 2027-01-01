# Contract: Commands for Window Openings

This changes three of the [commands for openings](../../002-doors-and-windows/contracts/commands.md). No command is added, and everything else about them stays.

| Name | New inputs for a window | Requirements |
| --- | --- | --- |
| `place-opening` | Optional: `type`, `hinges`, `opensTo`, `alsoTilts` | FR-001 to FR-004, FR-018 |
| `set-opening` | One or more of the same | FR-005 to FR-007 |
| `move-opening` | Optional: `opensTo` | FR-009 |

Values and defaults are those of [data-model.md](../data-model.md#window).

## Behaviour

- **Side**: when `opensTo` isn't given, the table of [data-model.md](../data-model.md#side) applies, with `right` where there is no single inside.
- **`set-opening`**: a new type changes nothing else of a window. The rule about the usual width stays for doors only.
- **Kept for later**: `hinges`, `opensTo` and `alsoTilts` are accepted for a window of any type. They show once its type uses them.
- **Nothing changes**: setting what is already there gives no undo step, as for any command.

## Refusals

| Input | Code | Message |
| --- | --- | --- |
| `tilting` or `fixed` for a door | `invalid-input` | A door has no such setting. `type: tilting is only for a window` |
| `alsoTilts` for a door | `invalid-input` | A door has no such setting. `alsoTilts: only for a window` |
| Any of the four for a plain opening | `invalid-input` | A plain opening has no such setting. `type: only for a door or a window` |
| A type that doesn't exist | `invalid-input` | The existing message |

A refused command leaves the plan as it was. How a window opens is never a reason for `impossible`.
