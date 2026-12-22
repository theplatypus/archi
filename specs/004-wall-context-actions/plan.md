# Implementation Plan: Wall Context Actions

**Branch**: `codex/004-wall-context-actions` | **Date**: 2026-12-13 | **Spec**: [spec.md](spec.md)

**Input**: [Wall Context Actions specification](spec.md)

## Summary

Expose one Wall creation action in Build for blank, open, and closed plans. Use Partition on a selected wall for manual splits. Share one validated Slide operation between the editor and local MCP. Reuse the boundary and centreline representations, topology operations, constraint state, and revisioned project session.

## Technical Context

- **Language and runtime** — TypeScript 5.9 and Node.js 24.
- **Dependencies** — Three.js, Vite, Ajv, and the existing MCP client and server packages.
- **Storage** — Local Archi project files, an in-memory revisioned session, and existing JSON plan exports.
- **Testing** — Vitest domain and integration suites, Playwright workflows, and a real local stdio MCP client.
- **Platform** — Desktop browser with a loopback Node service. Creation and editing work offline.
- **Performance** — Preview from a fixed revision during placement and dragging. Avoid new history, persistence, or MCP writes during preview. Measure menu discoverability against SC-001.
- **Scope** — One selected wall segment per action, including its affected neighbors and hosted openings. Use millimetres and the existing 0.001 mm position grid.

## Constitution Check

| Principle | Design gate |
| --- | --- |
| I. 2D and 3D Home Design | Use Archi controls. Both views consume the same committed walls and openings. |
| II. Shared Project Model | Reuse canonical geometry and constraints for editor, persistence, exports, and MCP. Convert menu units explicitly and prove save/reopen fidelity. |
| III. Local MCP Integration | Expose both Slide modes through the existing local adapter and document inputs, outcomes, side effects, and failures. |
| IV. Authorization and Edit Integrity | Use the project-scoped write grant and revision check in the session queue. Validate the entire candidate before committing once with the correct origin. |
| V. Project and Tool Compatibility | Preserve existing save and export formats and both published MCP read response shapes. Use an opt-in lock read extension. Verify legacy fixtures and existing door moves. |
| VI. Offline Operation and Plan Portability | Exercise the packaged app offline and independently validate the structured export and its dimensions. |

**Post-design review** — All six gates pass at design level. The [quickstart](quickstart.md) defines implementation verification, including accepted and rejected stdio MCP edits and undo. No exceptions are required.

## Project Structure

### Documentation

```text
specs/004-wall-context-actions/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── editor.md
    └── mcp.md
```

### Source Code

```text
src/
├── domain/               # survey commands, wall topology, constraints, validation
├── local-server/         # preview, project session, MCP grants and dispatch
├── mcp/                  # tool definitions, stdio adapter, verification client
└── web/editor-2d/        # Build, selection, placement and contextual actions
tests/
├── unit/
├── integration/
└── e2e/
```

Use the existing editor/server integration. Keep gesture state in the editor and all committed geometry rules in the domain. Reuse the project session even if the separate action-history feature lands first.

## Implementation Sequence

1. Route a single Wall gesture to the existing perimeter or non-perimeter command according to its placement targets and the plan state. Carry the entered thickness through either path. Add Build navigation and selection-driven contextual controls.
2. Extract the reusable split operation from wall topology. Add an atomic height/thickness edit and extend length locks to open and closed boundary walls and non-perimeter walls. Route deletion through existing impact handling. Preserve locks on surviving segments when the perimeter opens.
3. Implement Slide using the existing graph and geometry validators. Project in perpendicular mode before rounding one shared displacement to the plan grid. Connect preview, Shift changes, cancellation, and a single revision-checked commit in the editor.
4. Add MCP discovery, schema validation, authorization, write dispatch, and opt-in constraint reads. Update the verifier and run the [quickstart](quickstart.md).
