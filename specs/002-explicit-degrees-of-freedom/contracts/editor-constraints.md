# Editor Constraint Contract

The local web service owns constraint and draft operations. Extend the existing survey
edit, confirmation, cancellation, project snapshot, and undo flows. Keep the same
same-origin browser authorization.

## Inputs and Results

Every edit or draft transition identifies the project instance and expected revision.
Geometry commands carry a perimeter wall or inside corner ID. Dimension edits carry
the fixed corner ID and whole-millimetre value. Pointer release carries the requested
inside corner position. A lock request supplies its target identity and captures
the current displayed value on the service. In validated editing, a direct edit of a
locked measurement fails with an instruction to unlock it.

| Operation | Observable result |
|-----------|-------------------|
| Lock or unlock | Update the selected lock and its padlock. In draft mode update the working locks, refresh diagnostics, then search for a repair. |
| Request an edit | Commit an identified single result if classification is complete and no reading confirmation is needed. Otherwise return a proposal, a certified block, an inconclusive search, or an input error. |
| Preview a choice | Display the candidate contour, the fixed or reference corner, changed values, and any earlier readings affected. The authoritative snapshot is unchanged. |
| Apply a choice | Send the opaque proposal and option IDs. Recheck authorization, instance, revision, generation, and physical validity. Commit one undo entry. |
| Enter non-physical mode | Accept an offered fallback explicitly. Open a structurally valid draft with retained lock targets and the latest requested edit. |
| Change draft geometry | Update tentative geometry, diagnostics, and intent. Schedule another repair search. |
| Accept a repair | Review any proposed geometry and reading changes, then use the same revision-bound application flow. Commit the repaired plan and clear the draft in one revision. |
| Cancel or discard | Cancel closes a preview. Discard removes the draft and restores the baseline state. |

A choice exposes only the geometry and measurements needed to preview it. The
service keeps the authoritative candidate and accepts opaque IDs on confirmation.
Stale choices trigger a fresh search on the current state if the intent is still
applicable. If the target was removed, show the reason and require a new edit.

A certified block explains the conflicting lock or geometric bound and offers
Cancel and Non-physical mode. An inconclusive search reports that the search did
not settle the edit. It can expose verified options for explicit review, offer a
retry, and offer the same drafting action. Neither state applies an edit by itself.
A structurally invalid input is an error that the user can correct before drafting.

## Drawing and Review

Show a small padlock beside locked dimension and angle labels, including unselected
ones. Give each control an accessible name with the type, value, and lock status.
Keep the fixed/reference corner visibly marked in overlays.

Show the mode label and affected values throughout non-physical editing. For an
unsatisfied lock show the target and actual value. For a failed opening or partition
placement mark its host and describe the conflict. A closed raw SVG stroke is the
fallback for an invalid solid projection. Keep the original reading text available
for measurement confirmation when accepting a candidate or repair.

Candidate reviews are transient and stay in the local editor. Save and reopen preserve
the underlying validated project, locks, and open draft.
