# Data Model: Shape Templates

## Template input

A template is an input to an editor or MCP command. A resolved input describes one closed inside-face outline or the blank choice. Use millimetres throughout the domain and MCP contract. The editor labels its fields in centimetres.

| Fields | Rules |
|---|---|
| `shape` | `square`, `rectangle`, `l`, `t`, `u`, or `blank`. Blank carries only its shape. |
| `sideMm` | Required for square and used for both spans. |
| `lengthMm`, `widthMm` | Required for rectangle, L, T, and U. Length spans X and width spans Y. Each overall size is 500–100,000 mm inclusive. |
| `heightMm`, `thicknessMm` | Required for every nonblank shape. Height is 600–6,000 mm and thickness is 10–2,000 mm, inclusive. |
| Arm dimensions | Optional shape-specific dimensions. Omitted values follow the proportions below. Values explicitly entered in the editor survive changes to the overall size within the same shape. |
| `mirrorX`, `mirrorY` | Optional flags for L. T and U accept only `mirrorY`. Omit both for square, rectangle, and blank. X reverses left and right. Y reverses top and bottom. Omitted flags are false. |

Validate supplied scalar bounds before rounding inputs to the nearest millimetre. Validate the final shape and wall footprints using those rounded inputs. Show the effective dimensions in the preview. Keep derived geometric positions at the existing plan coordinate precision so the outline can be centered even when the spans are odd.

## Outline conventions

Let `L` and `W` be the resolved inside-face length and width. Model X increases to the right and model Y increases toward the top of the editor. The bounding rectangle is `[-L/2, L/2] × [-W/2, W/2]`.

| Shape | Independent dimensions and defaults | Unmirrored outline |
|---|---|---|
| Square, rectangle | Overall spans only | Use the bounding rectangle. |
| L | `legWidthMm` defaults to half of L. `barDepthMm` defaults to half of W. | Keep the left leg and bottom bar. The upper-right notch spans `L - legWidthMm` by `W - barDepthMm`. |
| T | `stemWidthMm` defaults to a third of L. `barDepthMm` defaults to half of W. | Keep the top bar and a centered stem extending downward. The two notches each have width `(L - stemWidthMm) / 2` and depth `W - barDepthMm`. |
| U | `armWidthMm` defaults to a third of L. `armDepthMm` defaults to W minus the rounded half-W base depth. | Keep the bottom base and two equal arms extending upward. The base depth is `W - armDepthMm`. The top notch spans `L - 2 × armWidthMm` by `armDepthMm`. |

Apply both mirror flags to an L independently about the bounding rectangle center. Reestablish counterclockwise ring order after reflection. An L has six junctions and a T or U has eight. All edges are perpendicular to their neighbors. Every arm or bar thickness and every derived notch span and depth must be at least 500 mm in the inside-face outline. Reject overlapping walls and vanishing interior space after offsetting outward. For a U, the clear width between the facing exterior walls is the resolved notch width minus twice the wall thickness and must be positive. Associate each failure with the affected inputs and bounds or conflicting values.

## Editor draft and preview

The dialog holds transient field text, the optional arm overrides, the shape and mirror selections, the originating project instance and revision, and the most recent validation result. It computes a dimensioned preview from the same pure outline and footprint logic used for validation. A valid preview carries inside-face points, wall footprints and dimension labels. A blank choice has no drawing dimensions. Field diagnostics disable submission while the shape is invalid. No preview identifier enters project state.

Opening, editing, mirroring, and cancelling the dialog are local actions. Validation submits the active choice against the captured revision. The server verifies the target again because the project can change while the dialog is open. If a level has walls, report their IDs and leave the session unchanged. An unresolved draft blocks template validation. An eligible blank choice is a successful no-op. A nonblank commit creates one undoable edit and clears the dialog. A stale or rejected submission leaves the current project and history intact.

## Committed outline and result

The command creates one ordinary boundary wall per ring edge and one junction per ring vertex. Each wall uses the selected height and thickness, and its room-side face is its reference face. The new walls have null measurements and the junctions carry no perpendicular locks. The existing room boundary links the walls in order. Other project data, including any furnishings on a wall-free level, is preserved.

The editor, saved project envelope, structured export, and MCP reads use existing representations. The command result identifies newly created walls and junctions. Dry runs use provisional result labels instead of committed IDs. Redo restores the same committed IDs from history. Feature 009 will add the detected room identifier to the result once that entity exists.
