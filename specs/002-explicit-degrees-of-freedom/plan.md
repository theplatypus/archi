# Implementation Plan: Explicit Degrees of Freedom

**Branch**: `main` (current Git branch) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: [Feature specification](spec.md) in `specs/002-explicit-degrees-of-freedom`.

## Summary

Extend the local web editor with independent inside-length and corner-angle locks. A
server-side solver identifies valid ways to compensate for a dimension edit or corner drag.
The editor presents them nearest-first and commits the selected result as one undoable edit.
An explicit non-physical mode persists a tentative contour alongside the last validated
plan and offers a repair when a lock is released or draft geometry changes.

## Technical Context

**Language/Version** — Existing TypeScript 5.9 and Node.js 24 LTS application.

**Primary Dependencies** — Reuse `ml-matrix` for SVD, Ajv for versioned document validation,
the SVG editor, and the Three.js preview. Run the solve in a local Node worker thread.

**Storage** — One local project session and native `.archi` envelope v2. Keep the public
Archi Plan JSON v1 geometry schema. Read existing v1 native projects through migration.

**Testing** — Vitest for geometry, candidate ranking, transactions, and persistence.
Playwright on Chromium for locks, choice review, and offline draft and repair workflows.
Run export and MCP contract checks when their existing MVP paths are present.

**Target Platform** — The existing local web app in desktop Chrome. Assets and traffic
stay on loopback. WebGL 2 is required for the validated 3D preview.

**Project Type** — Extension of the existing browser editor and authoritative loopback service.

**Performance Goals** — On the baseline system, show a valid resolution within two seconds
of unlocking in the SC-003 fixture. Run 30 warmed repetitions and report p95 on fixtures
of up to 12 sides. Keep the editor responsive while a search runs or is superseded.

**Constraints** — Respect existing coordinate bounds, the 0.001 mm storage grid, the
selected fixed endpoint, measured-reading confirmation, and opening and partition validity.
Only structurally valid closed contours can be drafted.

**Scale/Scope** — One active project, one level, one closed inside contour. Solve length
edits and corner drags with existing locks. Geometry outside the contour participates
in validity checks.

## Constitution Check

| Principle | Entry gate | Design recheck |
|-----------|------------|----------------|
| I. 2D and 3D design | Surface edits and lock state in the editor | SVG shows lock badges and draft conflicts. 3D labels the validated snapshot while a draft is open. |
| II. Shared model | One authority for geometry and persistence | The local session owns validated geometry, explicit locks, and an optional tentative outline. Committed resolutions feed 2D, 3D, save, and MCP from one revision. |
| III. Local MCP | Keep hooks compatible with the local tool path | Planned reads expose draft status next to validated geometry. Existing authorization governs access. |
| IV. Edit integrity | Preserve prior state on failure | Revision-bound choices revalidate before a single atomic commit. Drafts require opt-in and have a recovery snapshot. |
| V. Compatibility | Reopen existing files and preserve supported consumers | Migrate native files separately. Preserve the v1 geometry exchange and coordinate the planned MCP response before release. |
| VI. Offline and portable | Keep workflows on the machine | The solver, save/reopen, validation, and preview use local resources. Export of validated geometry resumes once the draft is resolved or discarded. |

Both gates pass. Release review uses the [validation guide](quickstart.md).

## Project Structure

### Documentation (this feature)

```text
specs/002-explicit-degrees-of-freedom/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── editor-constraints.md
    └── project-interop.md
```

### Source Code (repository root)

```text
archi/
├── src/
│   ├── domain/
│   │   ├── constraints/        # Angle evaluation, equality solve, ranking, draft checks
│   │   ├── project-format.ts   # Native v1 migration and v2 validation
│   │   └── survey-commands.ts  # Existing command and measurement review integration
│   ├── local-server/
│   │   ├── constraint-worker.ts
│   │   ├── project-session.ts
│   │   ├── project-files-api.ts
│   │   └── survey-api.ts
│   └── web/
│       ├── editor-2d/          # Lock badges, previews, draft and recovery UI
│       ├── preview-3d/         # Validated projection and draft status
│       └── main.ts
├── scripts/build.mjs           # Bundle the local solver worker
└── tests/{unit,integration,e2e}/
```

**Structure Decision** — Extend existing command, snapshot, and revision flows. Keep
the numerical solver and structural draft validation in pure domain modules. Use a
worker to keep CPU-bound candidate search out of the serial session queue.

## Constraint and Candidate Design

1. **Capture intent.** A dimension edit pins the selected corner exactly and places the
   opposite end along its current bearing at the requested length. A corner drag pins
   the requested destination and a reference corner chosen by farthest outline distance,
   with ties in contour order. Show that reference in preview. Suppress rigid-only
   motion as compensation for a shape edit.
2. **Solve candidates.** Convert locks into required distance and signed interior-angle
   ranges using declared precision. Keep point pins exact. For each eligible free
   side or corner, leave its displayed value free and first try to retain the other
   free values. If those values are coupled, minimize their normalized changes, then
   displacement of the corners. The chosen value must change at displayed precision.
   Use bounded, damped, rank-aware iterations with a fixed seed order: current geometry,
   a bearing-preserving prediction where available, and deterministic perturbations.
   Normalize length and angular residuals before SVD. Reject degenerate intermediate
   directions, wrap angle residuals on the intended branch, and reduce steps that
   increase hard-constraint error.
3. **Validate and rank.** Quantize successful candidates to the existing point grid.
   Recheck pins, requested values, remaining locks, and the standard physical validator,
   including opening and partition contact. Collapse identical quantized contours with
   the same changed readings. Keep the nearest eligible label for duplicates. Rank by
   shortest path from the edited item in the alternating corner/side cycle and break
   ties by the stored order. Compare earlier unlocked laser readings using the existing
   confirmation and recheck path.
4. **Classify the result.** Apply one option automatically when the search resolves
   every eligible outcome as feasible, duplicate, or ruled out, subject to measurement
   review. Present multiple verified options. A certified contradiction produces a
   blocked result. Inconclusive work preserves the current plan and reports the search
   limitation. Verified previews remain selectable, and drafting is an explicit choice.

Start contradiction checks with forced-point path bounds and signed projection closure.
For the rectilinear fixture, propagate the perpendicular turn intervals from the fixed
edit bearing, then sum the possible side projections along that bearing. A range that
excludes zero proves that the locked outline cannot close. Use the full accepted length
and angle intervals so a merely rounded reading cannot cause a false rejection.

The worker processes one current request per editor. Each request carries a project
instance, revision, and intent generation. A newer intent supersedes earlier work.
The session queue checks the same values before publishing a choice and again before
applying it. Use a fixed iteration/seed limit with a time budget below the two-second
UI target. On expiry return an inconclusive result.

## Non-Physical Draft and Recovery

- Enter drafting only after explicit confirmation. Preserve the validated state and
  hold tentative coordinates, working locks, and the latest edit intent in one draft
  record with the same stable corner IDs. Validate the structure and label physical,
  lock, opening, and attachment conflicts separately. Render the raw closed SVG stroke
  when solid geometry is unavailable.
- Recheck after a draft edit or unlock. A repair starts from the tentative geometry and
  must satisfy the active intent, remaining locks, and physical validation. A valid
  result is offered for review even when it is the only one. Reopening derives the
  conflicts again and can request new choices.
- Acceptance writes the repaired validated geometry and working locks together and
  clears the draft in one revision. Undo restores the prior aggregate including a draft.
  Discard restores the original validated plan and its locks. Local save acknowledgements
  track the exact aggregate written.
- The [editor contract](contracts/editor-constraints.md) defines these operations and
  messages. The [interop contract](contracts/project-interop.md) defines persistence,
  projection, export, and MCP behavior.

## Delivery Sequence

1. Add explicit locks, geometry fixtures, and native migration. Render padlocks
   on unselected dimension and angle labels.
2. Add deterministic candidate search, previews, ranking, and revision-bound application.
3. Persist tentative drafts, add diagnostics and deferred repair, and verify recovery
   with local save/reopen and undo.
4. Integrate the validated projection and the export/MCP guards at their MVP boundaries.
   Run the offline acceptance and compatibility checks.
