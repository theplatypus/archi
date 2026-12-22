# MCP client migration — 007

The Archi editor and local MCP service now use a shared command catalog and undo history. Connect with the existing stdio grant-file configuration and use `archi_list_commands` to discover versioned command inputs. Use `archi_apply` with `dryRun: true` to preview an edit, then apply it against the returned revision.

| Existing tool | Migration |
|---|---|
| `archi_get_plan` | Read summaries, levels, and elements through `archi_read_plan`, `archi_read_level`, `archi_read_element`, and the matching project resources. |
| `archi_move_door` | Submit `opening.move` through `archi_apply`. |
| `archi_slide_partition` | Submit `wall.slide` through `archi_apply`. |

The three existing tools retain their inputs, results, and errors for at least one minor release and identify their replacements in response metadata. Existing grants retain the operations and effects they previously allowed. Create an edit grant for the replacement commands.
