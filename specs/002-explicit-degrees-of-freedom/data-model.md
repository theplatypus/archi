# Data Model: Explicit Degrees of Freedom

## Persistent Entities

| Entity | Fields | Relationships and rules |
|--------|--------|-------------------------|
| Project state | `validated`, `draft` | Owns one validated plan and zero or one open draft. |
| Validated plan | `plan`, `locks` | `plan` is an existing Archi Plan JSON v1 payload. All physical and lock checks pass. |
| Geometry lock | `kind`, `targetId`, `value`, `rule` | Keyed by kind and target ID. A length targets a perimeter wall and stores a whole mm. An angle targets an inside corner and stores integer tenths of a degree. |
| Non-physical draft | `positions`, `workingLocks`, `intent` | Uses the validated contour's corner IDs and order. The validated state is the recovery baseline. |
| Tentative position | `cornerId`, `position` | Exactly one stored point per validated inside corner, on the existing coordinate grid. |
| Edit intent | `kind`, `targetId`, `target`, `referenceCornerId`, `referencePosition` | Length or drag. Captures which side or corner is edited, the requested length or point, and the original fixed reference. For a length intent, `target` also carries the bearing from the reference to the moving end. |
| Project file | `format`, `version`, `validated`, `draft` | Native envelope v2. Read legacy v1 with the existing schema, then migrate in memory. |

For a `length` lock, `rule` is `display`. For an `angle` lock, `rule` is
`display` or `perpendicular`. A regular lock captures the current rounded
value without moving geometry. Match displayed lengths to whole millimetres and
angles to the nearest tenth of a degree, with positive half ties rounded up.
The `perpendicular` rule is used for right-angle sketching, setting a right angle,
and migrated right-angle locks. Its angle target is 900 or 2700, and the actual
angle stays within 0.01° of the declared target. These display rules allow an
ordinary 90.0° lock at an actual 89.96° without introducing a geometry edit.

The interior angle of a CCW corner is `180° − atan2(cross, dot)`, with the signed
turn computed from incoming and outgoing vectors. Values are between 0° and 360°
for a nondegenerate corner. Preserve reflex angles and permit a straight 180°
angle. A backtracking cusp in a draft has no reliable angle and produces a
diagnostic. Mirror only `perpendicular` rules into the geometry exchange's
`rightAngle` flag. Releasing a lock clears the compatibility flag, so the legacy
validator cannot reintroduce it. Existing recorded measurements retain their
own confirmation and recheck status.

## Runtime Entities

| Entity | Fields | Lifetime |
|--------|--------|----------|
| Solve request | `instanceId`, `revision`, `generation`, `intent` | Captures one immutable state. New requests supersede older work. |
| Compensation option | `optionId`, `primary`, `distance`, `positions`, `changedValues`, `affectedMeasurements` | One verified physical candidate with a named adjusting wall or corner. Position and value changes drive the preview. |
| Choice set | `proposalId`, `base`, `status`, `options` | Session-only. Bound to instance, revision, and intent generation. |
| Draft diagnostic | `code`, `elementIds`, `target`, `actual` | Derived on edit and reopen. Target and actual are present when they explain a lock conflict. |
| Undo and save records | Prior aggregate and origin, or exact written aggregate and file acknowledgement ID | Reuse the session queue and idempotent file acknowledgement with full project state. |

Option proximity is the number of edges on the shortest path in the alternating
cycle `corner₀, side₀, corner₁, side₁, …`. The rank key is proximity followed by
index in this cycle. Use the pre-edit contour and deduplicate equivalent results
before showing the chooser. A preview identifies each changed actual value and
any earlier measurement that needs confirmation.

## Invariants and Transitions

- **Validated edits** — Only fully checked candidates can be published. Keep the
  chosen reference point exact and compare every active lock after point
  quantization. Reuse room, joined-wall, opening, and partition validation.
- **Enter draft** — Explicitly accept a structurally valid tentative contour. Start
  with the current geometry and apply the requested corner target directly, retaining
  all other corners as the initial provisional shape. Capture baseline and working
  locks separately. For a length edit, the fixed corner stays at its saved position
  and the moving corner follows the recorded bearing. If the tentative contour
  collapses a side, prompt for a different edit.
- **Change or reopen draft** — Preserve IDs, closed adjacency, positive existing
  side lengths, coordinate bounds, and existing reference integrity. Structural
  checking allows crossings and failed physical joints. Derive and display conflicts
  from raw outline and existing host data. A failed solid projection leaves the raw
  stroke and diagnostics available. Never call the validated preview with draft points.
  Unlocks modify working locks only. A draft geometry edit sets the latest intent.
- **Offer repair** — Evaluate the latest intent against working locks, starting
  from tentative corners. A validated candidate remains a preview until accepted.
  Save the draft independently of the pending search. Recreate diagnostics and
  search from the saved intent on reopening.
- **Accept or discard** — A repair replaces validated geometry and locks and clears
  the draft atomically. Discard drops the working draft and reveals the unchanged
  baseline. Cancel drops only the current preview. Undo of an accepted repair
  restores the complete prior draft. Every committed lock, draft, or plan change
  advances the revision. Pending proposals, diagnostics, and undo history are
  session state outside the project file.

See the [interop contract](contracts/project-interop.md) for wire and file shapes
and the [editor contract](contracts/editor-constraints.md) for operation outcomes.
