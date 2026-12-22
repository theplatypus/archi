# Data Model: Wall Context Actions

| Entity | Fields and relationships | Rules |
| --- | --- | --- |
| Wall segment | Existing ID, reference, height and thickness in mm. Boundary references identify perimeter walls, and centreline references identify non-perimeter walls. | Preserve role when editing dimensions, splitting or round-tripping. Thickness and height use existing valid ranges. Only non-perimeter walls can Slide. |
| Wall junction | Existing point or face anchor shared by incident segments. | Manual split adds one shared handle. Slide carries point joins and preserves face anchors on their original host and face. Reject if both desired endpoints cannot be retained. |
| Opening | Existing ID, host wall ID, offset, width, height and sill. | Split rehosts to the surviving span and preserves world placement. Slide keeps the host ID and relative offset. Deletion uses existing cascade. |
| Length lock | Existing target ID, kind and length value in the constraint state. | Toggle stores or removes the displayed length in millimetres using the existing rounding rule. Targets include open and closed boundary walls and non-perimeter walls. Opening the perimeter retains locks on surviving segments and deletion removes the deleted segment’s lock. Splitting a locked segment requires unlocking first. Slide preserves the wall’s lock and validates affected neighbors' constraints. |
| Slide candidate | Project instance and revision, wall ID, mode, requested and applied vectors, affected geometry or rejection. | Transient. The applied vector is rounded once to the 0.001 mm plan grid after mode selection and projection where applicable, with at most 0.0005 mm rounding error per axis. Both endpoints share the applied vector. Zero movement produces no state change. |
| Build selection | Starting thickness for the current Build visit. | Transient. Defaults to 300 mm. Invalid input prevents starting a drawing. Placement derives the wall role from plan state and targets. |

## State transitions

Selection only changes editor state. An edit proceeds from selection or Build to a transient preview and then to commit or cancellation. Commits validate the complete candidate and produce exactly one undo entry. A stale base, failed validation, cancellation or zero Slide leaves the project and undo stack intact.

Splitting retains the existing upstream ID and allocates a downstream ID, remapping the openings and attachment chains. Deletion preserves surviving references under existing rules. Closing or opening a boundary uses the existing reference conversions. Saving preserves current project envelope and graph versions, and the existing decoder remains responsible for versions 1 through 3.
