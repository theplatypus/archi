# Implementation Plan: Shape Templates

**Feature branch**: `008-shape-templates` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

## Summary

Offer square, rectangle, L, T, U, and blank starting shapes on a level without walls. Share parametric geometry and diagnostics between a live editor preview and the version 1 `template.apply` command. Add an MCP intent tool that delegates to the existing apply path. A successful nonblank command creates one ordinary unlocked wall boundary in a single edit. The same geometry drives 2D and 3D rendering, local save and export, and MCP reads.

## Technical Context

| Area | Design context |
|---|---|
| Language and runtime | TypeScript 5.9, Node.js 24, and the existing Vite browser frontend |
| Dependencies | Existing DOM/SVG drawing, Three.js rendering, AJV schemas, and MCP stdio bridge |
| Storage | Local Archi project envelope v4 and current plan representations. Shape parameters and preview state are transient. |
| Testing | Vitest unit and integration suites, Playwright with installed Chrome by default, and a real MCP stdio client |
| Target platform | Existing local browser and Node desktop workflow, with no external network dependency |
| Project type | Single TypeScript application with a local server, browser editor, and MCP entry point |
| Performance goals | Recompute preview on input without a request. Fit the resulting outline at supported sizes. Validate the existing two-minute first-use scenario. |
| Constraints | Inside-face dimensions, exact centering, whole-millimetre input resolution, existing plan grid for coordinates, existing geometry and edit validation |
| Scope | Five wall outlines plus blank, one current level, at most eight boundary walls, one catalog command, and one intent tool |

## Constitution Check

Initial gate passed. The design works within the existing local session, uses ordinary walls, and preserves existing file and tool contracts. No exception is required.

| Principle | Post-design check and implementation verification |
|---|---|
| I. 2D and 3D home design | Both views consume the accepted snapshot. Verify an unsaved footprint, its dimensions, fit at the size limit, and wall height in 3D. |
| II. Shared model | The generator produces the existing wall and junction model with explicit unit conversion. Verify geometry equivalence across editor, MCP, save/reopen, and export. |
| III. Local MCP | Discover both tool and command, document schemas and effects, and verify accepted and rejected stdio calls without external networking. Exercise the editor without an MCP client. |
| IV. Authorization and edit integrity | Reuse the command queue, capability checks, draft and revision guards, and one-edit history. Assert unchanged state and notifications on failure, dry run, and blank. Verify undo attribution in the editor. |
| V. Compatibility | Save the new geometry in the current envelope, reopen a pre-feature fixture, and retain existing tool and command payloads. New discovery is additive. |
| VI. Offline portability | Run create, edit, save, reopen, export, and a local MCP call offline. Parse the structured export independently and recover the units, dimensions, and element references. |

The Phase 1 [data model](data-model.md), [interface contract](contracts/template-apply.md), and [validation guide](quickstart.md) satisfy the design gates. Execution evidence belongs to implementation and release validation.

## Project Structure

### Planning artifacts

```text
archi/specs/008-shape-templates/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   └── template-apply.md
└── quickstart.md
```

### Source and tests

Paths below are relative to the Git checkout root.

| Area | Intended changes |
|---|---|
| `archi/src/domain/` | Add pure template normalization, diagnostics, and geometry. Reuse `room-outline.ts`, `wall-footprints.ts`, and `project-geometry.ts`. Connect the reducer and catalog through `survey-commands.ts` and `command-catalog.ts`. |
| `archi/src/local-server/` | Use the shared survey evaluator and project session from both edit entry points. Add a template-specific History description, retain structured diagnostics, and extend per-command results and dry-run ID mapping in `command-execution.ts`. Normalize the intent tool through `mcp-api.ts`. |
| `archi/src/mcp/` | Publish the intent tool in `tools.ts` with its input and result schema. Dispatch with the existing stdio forwarding and result serialization. |
| `archi/src/web/` | Add the chooser in `editor-2d/`, wire it into the empty-level actions and snapshot flow in `main.ts`, and support fit at the maximum span in `editor-2d/canvas.ts`. |
| `archi/tests/` | Add template geometry and diagnostic coverage. Extend editor-command parity, MCP discovery and command behavior checks, and offline Playwright coverage. |

Use the existing application layout and renderer, file, export, and history paths. Add shared logic at the domain and command boundaries.

## Implementation Design

### Geometry and validation

- Normalize shape-specific inputs, apply the proportional defaults to omitted arm values, and report conflicting fields before materializing geometry. Validate supplied scalar ranges and round accepted input dimensions to whole millimetres. Compute exact centered coordinates, then mirror and normalize winding.
- Use the existing inside-face outline builder, without perpendicular locks, and validate the ordinary outward wall footprints. Apply the 500 mm minimum to pre-thickness spans. For a U, reject zero or negative clearance between facing exterior walls. Use the same rules for preview and the authoritative server check.
- Gate on the active level having zero walls. Preserve any unrelated elements. Before the mutation is accepted, run project validation on the complete candidate. The blank result preserves the original state.

### Command and tool

- Register template application as one validated survey command so it passes through the same browser and MCP reducer. Keep the existing unresolved-draft guard. Retain the current file formats and leave the geometry editable through the same wall, junction, survey, and lock commands.
- Route the intent tool through the existing queued `archi_apply` operation. Use the same grant, deadline, and revision checks, one history entry per committed operation, and one atomic change notification. Failed batches leave the original state.
- Add a template result to individual command results so a dry run can describe the proposed junction coordinates, wall lengths, height, and thickness. Reuse existing provisional labels and report real IDs on apply. Return parameter and geometry conflicts as `INVALID_ARGUMENT` with field-specific reasons, including when a discovery schema detects the problem.

### Editor and verification

- Offer the chooser on an empty level, including immediately after the normal New project flow. Keep manual drawing available alongside it. Show an accessible dialog with live dimensions and field feedback. Capture the project identity and revision at open and surface conflicts if the project changes before submission.
- Render accepted templates from the same authoritative geometry as manual edits. Fit the 2D drawing on the zero-wall to closed-outline transition, including from MCP, without fitting every subsequent edit. Verify legitimate maximum-size geometry fits a smaller supported viewport.
- Complete the [validation guide](quickstart.md), including test coverage for hand-drawn parity, no-op behavior, legacy compatibility, and the offline MCP-to-editor workflow.
