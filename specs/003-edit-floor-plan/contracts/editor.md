# Topology Editor Contract

## Authorized operations

Use the existing same-origin editor session and the serialized project queue.
Submit each operation with the current project instance and expected revision.
Extend the current editor command endpoint and proposal flow with these intents.

| Intent | Input | Accepted effect |
| --- | --- | --- |
| `delete-opening` | `openingId` for an editable door | Remove the opening and restore the solid host at its former cut. |
| `delete-wall` | `wallId` | Remove the segment, remove hosted openings and detach affected surviving ends. Offer an impact review if other elements, measurements or locks are affected. |
| `add-wall` | Two end targets, wall dimensions and drawing role | Add one segment, resolve endpoint joins and apply any host splits as one edit. Use the same command for each completed initial-layout segment. |
| `move-endpoint` | Source wall and end, source `junctionId`, and one end target | Move the shared junction and all its incident ends, or join it to the explicitly selected target plus any required host split. |

An end target is a free point, an existing junction ID, or a wall ID with the
selected interior station in millimetres from its directed reference start. When
a junction has multiple potential contact faces, the target may identify the
host wall and face selected during preview. A display candidate carries the same
target identity used on release. The service revalidates that exact target and its
physical contact. The client never sends an authoritative plan or a replacement
preview mesh.

The impact review returns a single-use proposal ID, base revision, IDs and display
labels for hosted removals, detached endpoints, dropped readings and affected
locks. Apply with the opaque ID through the existing confirmation path. Reject
stale confirmations with actionable feedback. A rejected or cancelled action
changes neither the plan nor undo history. Draft state, grants, revision checks
and undo continue to use existing authorization rules.

## Interaction and precision

1. Show an actionable endpoint on pointer hover and a distinguishable focus state.
   Clear passive hover on leave. Capture the drag on the stable SVG root only
   after a pointer press. Retain the source identity and a small movement threshold
   so a click remains selection.
2. With snapping enabled, use a 12 CSS-pixel target radius as the initial setting.
   Project candidates in the current screen transform. Rank eligible candidates
   by distance, then endpoints before interiors for ties, then stable IDs. Include
   the target's point and face when applicable. When visibly near a target end,
   prefer the existing node to creating a near-zero child segment.
3. Keep the snap toggle available during a drag, including a keyboard action.
   Recompute from the last pointer on each toggle. Free mode uses the pointer's
   model-grid location independent of nearby targets or the right-angle sketch aid.
   Keep the incident walls of the source junction connected in either mode.
4. Preview the actual proposed point, affected outlines and join marker. Use the
   shared projection and worker validation. Mark unresolved, invalid or pending
   candidates distinctly. Coalesce pointer events per frame and discard stale
   async previews. Never retarget on release. A valid release submits the displayed
   intent once. If lock compensation needs review, offer the resulting outline
   before accepting and preserve the requested reference point and join.
5. Escape, pointer cancellation, unexpected lost capture, tool change, or project
   revision invalidation clears the gesture and restores the current accepted
   drawing. Suppress the synthetic click following a drag. A pointer release at
   an invalid candidate explains the conflict without submitting an edit.

Expose deletion in selection properties. A Delete shortcut may act on drawing
selection while focus is outside inputs and dialogs. Cancelling an unfinished
draw or drag returns to selection, including in an open room.
