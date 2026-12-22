# 2D Editor Contract — Angle Inspection

| Interaction | Observable result |
| --- | --- |
| Hover an eligible corner of a closed room outline | Within 200 ms on the reference fixtures, show one focused badge and one badge for each valid adjacent corner. Each has a whole interior arc and a round degree label. The focus is visually emphasized. |
| Hover a convex or reflex corner | The arc follows the actual interior side and its badge shows the existing formatted measurement. A reflex angle is above 180°. |
| Read or select an angle badge | The badge retains its degree text and exposes the corner, value and lock state through its accessible name. Selecting it uses the existing corner selection flow. A locked badge shows a closed padlock and a distinct color. |
| Move from the corner onto its focused badge or associated open controls | Inspection stays active along a usable pointer path, and the existing controls can be operated. A lock change is reflected without requiring a second hover. |
| Switch to another corner or leave inspection | The overlay follows the new focus or closes. On exit, normal visibility resumes, including the padlock and accessible state on visible unselected locked angle annotations. |
| Inspect while the plan contains other annotations | Canvas length dimension annotations are hidden and cannot receive pointer or keyboard focus. Other plan labels retain normal visibility. |
| Inspect a triangle or encounter missing measurements | Each valid corner appears once. Invalid neighbors are omitted. An invalid focus leaves or returns the canvas to normal display. |

Hover by itself has no project effects. Existing corner selection, drag, and lock actions retain their usual behavior.
