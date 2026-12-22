# Implementation Plan — Angle Hover Display

**Branch** `codex/005-angle-hover-display`\
**Date** 2026-12-12\
**Spec** [Angle Hover Display](spec.md)

## Summary

Render a temporary angle overlay in the 2D plan when the user points at a measurable inside corner. It shows the focused corner and its two immediate neighbors as interior arcs with degree badges. The overlay derives values and lock states from the current editor scene, hides canvas length dimensions for the duration of inspection, and preserves existing selection and measurement controls.

## Technical Context

| Area | Context |
| --- | --- |
| Language and runtime | TypeScript 5.9, Node.js 24 for build and local serving |
| Dependencies | Existing DOM/SVG canvas, editor styles, and constraint geometry helpers |
| Storage | Transient editor state. The saved project format is unaffected. |
| Testing | Vitest for geometry where needed, Playwright for pointer, rendering, and lock regressions |
| Target | Local Archi web editor in supported Chromium-based browsers |
| Performance | Show or update the three-angle overlay within 200 ms on the acceptance fixtures |
| Scope | The current closed room outline in the 2D editor. One focus and up to two neighbors. |

## Constitution Check

| Principle | Design gate |
| --- | --- |
| I. 2D and 3D home design | Pass. Inspection supports room layout in 2D and uses Archi's own annotation style. Verify against the UI contract. |
| II. Shared project model | Pass. Values come from the current scene and canonical constraint helpers. Hover does not write geometry or locks. Compare the project before and after hover-only sequences. |
| III–V. MCP, edit integrity, and compatibility | Pass. Lock changes use existing controls and validation. No MCP, persistence, or export contracts change. Run the existing lock/save regression. |
| VI. Offline operation and portability | Pass. The overlay uses local scene data and requires no network resources. Exercise it with external requests blocked. |

## Project Structure

```text
specs/005-angle-hover-display/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── angle-inspection.md

src/
├── domain/constraints/contour.ts
└── web/
    ├── main.ts
    └── editor-2d/
        ├── canvas.ts
        ├── dimensions-panel.ts
        └── editor.css
tests/
├── e2e/
└── fixtures/
```

Keep ownership of the overlay and temporary annotation visibility in the 2D canvas. Coordinate with the shell only when the current angle controls need to participate in the hover region. Reuse existing scene and lock lookups. Add a focused browser regression alongside the geometry-lock coverage.

## Phase 0 — Research

[Research decisions](research.md) resolve the hover lifecycle, angle geometry and annotation grouping, and browser validation strategy.

## Phase 1 — Design and Validation

1. Derive the focused angle and its two neighbors from the active outline and current positions. Draw arcs and place screen-scaled degree badges along their interior bisectors.
2. Connect hover to the corner, badge and open angle controls while preserving click, keyboard selection, drag and drawing behavior. Invalidate the overlay when its underlying target becomes unavailable.
3. Suppress the dedicated length annotations while inspecting. Keep distinct lock treatments and accessible names in the overlay. Restore the normal annotation state on exit.
4. Validate the use cases in [Quickstart](quickstart.md) against the [UI contract](contracts/angle-inspection.md) and [state model](data-model.md).

**Post-design gate** Pass. All new state is local and derived, existing lock actions retain their authority, and the design adds no external dependency or persistent field.
