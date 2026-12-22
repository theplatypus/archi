# Editor Contract

| Entry point | Interaction and result |
| --- | --- |
| Build → Wall | Show one Wall action and an editable 30 cm starting thickness in current editor units. Start or continue a perimeter on a new or open plan, or add walls to an existing plan including after closure. A valid join to a host interior follows existing automatic split behavior. Cancelling leaves the plan intact. |
| Select segment | Highlight it and show Delete, Partition, Lock Length or Unlock Length, and Settings. Offer Slide on non-perimeter walls. Changing or clearing selection updates or dismisses the menu. Use accessible action names and current lock state. |
| Delete | Show existing impact confirmation for openings or connected walls and apply the existing cascade on confirmation. |
| Partition | Preview on the selected segment and commit on a valid interior click. Invalid points show the reason and allow another attempt. The resulting segments are independently selectable and share a draggable handle. |
| Lock Length | Toggle and display the current constraint. Preserve the displayed length on direct and connected edits to open boundary walls, closed boundary walls, and non-perimeter walls. Opening a perimeter preserves locks on surviving segments. |
| Settings | Edit height and thickness together in current units. Keep the form and prior geometry on error. |
| Slide | Activate, drag and preview affected geometry. Use free mode by default and switch to perpendicular while Shift is held, even with a stationary pointer. Preview the common vector rounded once to the 0.001 mm plan grid and commit it on valid release. Escape and pointer cancellation discard it. |

All commits use the project revision that produced the preview. Conflicts explain why the edit could not be applied. The editor displays accepted MCP slides with MCP origin and supports one-step undo.
