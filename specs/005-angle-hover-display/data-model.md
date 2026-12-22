# Data Model — Angle Hover Display

| Entity | Fields and relationships | Rules |
| --- | --- | --- |
| Angle inspection | Active outline identity and focused corner ID, or no active inspection | Local to the 2D editor. Resolves against the latest scene. |
| Interior corner angle | Corner ID, current incident wall directions, measured value, lock state | Read from the active outline and existing angle constraints. A finite, measurable interior angle is required. |
| Visible angle badge | Corner ID, formatted degrees, focused or neighboring role, arc and badge placement, accessible lock state | Derived each render. Use ordered wraparound neighbors, omit invalid measurements, and deduplicate by corner ID. |
| Canvas length visibility | Normal visibility from the editor, plus temporary suppression during inspection | On exit, apply normal visibility. Inspection does not mutate a preference or project. |

| Event | Transition |
| --- | --- |
| Pointer enters a valid corner | Activate that corner and derive its current neighbors. |
| Pointer moves to the focused badge or associated open angle controls | Retain the focused corner and keep controls interactive. |
| Pointer moves to another eligible corner | Replace the focus and derive its neighbors. |
| Current positions or lock state change | Re-derive values and styling from the active scene. Clear the inspection if the focus becomes unavailable. |
| Pointer leaves the inspection area or a canvas gesture takes over | Clear the overlay and restore normal annotation visibility. |

The same corner IDs and constraint values continue to back selection and lock actions. Hover transitions do not write document data or add history entries.
