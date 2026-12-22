# Implementation Plan: Edit an Existing Floor Plan

**Branch** — `main` (current Git branch)<br>
**Date** — 2026-12-11<br>
**Input** — [Feature specification](spec.md)

## Summary

Extend the local 2D editor with wall and door deletion, wall insertion with
one- or two-host splitting, and wall-end dragging with selectable snapping.
Use a shared wall graph to keep open boundaries editable and existing joins
explicit. Commit a validated topology edit as one undoable revision. Preserve
native project compatibility and publish the topology through a versioned exchange
and the existing authorized MCP tools.

## Technical Context

| Area | Decision |
| --- | --- |
| Language and runtime | Existing TypeScript 5.9, Node.js 24 LTS and local desktop Chrome web app |
| Dependencies | Reuse SVG and Pointer Events, Three.js, Ajv, the existing solver worker and MCP SDK |
| Storage | One in-memory project authority, local `.archi` native envelope v3, and Archi Plan JSON v2 with a lossless v1 compatibility projection |
| Tests | Vitest geometry, migration and transaction tests, Playwright pointer and view tests, independent JSON validation, native file picker and local stdio smoke runs |
| Performance | Coalesce pointer updates to animation frames. Measure 100-element warmed fixtures against the MVP targets of p95 below 100 ms for accepted 2D edits and below 500 ms for first 3D display. Track frame timing during drag separately. |
| Scope | One local project and level, one optional surveyed room boundary, connected or independent straight walls. Existing furniture, grants, non-physical drafts and project distribution remain supported. |
| Constraints | Existing loopback authorization, millimetre units, 0.001 mm point grid, stable IDs, physical opening and contact validation, and explicit lock and measurement review |

## Constitution Check

| Principle | Planning gate and post-design verification |
| --- | --- |
| I. 2D and 3D Home Design | Shared wall geometry feeds both views. The SVG editor extends the existing styling with endpoint hover, focus and drag indicators. Compare 2D and 3D after each reference edit. |
| II. Shared Project Model | One accepted graph drives geometry, millimetre dimensions, local snapshots and authorized reads. Compare saved, reopened, exported and MCP results at the same accepted revision. |
| III. Local MCP Integration | Keep the local stdio adapter and independent editor workflow. Exercise read negotiation and door moves on the new host from a real client. |
| IV. Authorization and Edit Integrity | Use existing project-instance authorization and serialized commits. Revalidate physical geometry, locks and pending reviews at apply time. Verify accepted, rejected and stale writes and visible undo. |
| V. Project and Tool Compatibility | Preserve native v1/v2 readers and publish v2 exchange and MCP negotiation guidance. Verify migrations with measurements, attachments, locks and unresolved drafts. |
| VI. Offline Operation and Plan Portability | Retain browser-managed local files and loopback transport. Bundle both public schemas and check v2 output with an independent reader. |

Pre-research and post-design gates pass. Release acceptance remains subject to
the validation scenarios and participant checks in the [quickstart](quickstart.md).

## Project Structure

### Planning artifacts

- [Research and decisions](research.md)
- [Data model](data-model.md)
- [Editor contract](contracts/editor.md)
- [Persistence, exchange and MCP contract](contracts/interop.md)
- [Validation quickstart](quickstart.md)

### Implementation locations

| Location | Responsibility |
| --- | --- |
| `src/domain/wall-topology.ts`, `src/domain/topology-edits.ts` | Model and validate junctions, boundary members, graph mutations and impact previews |
| `src/domain/attachments.ts`, `wall-footprints.ts`, `openings.ts`, `project-geometry.ts` | Resolve directed faces, seams and dependent references. Supply the shared SVG and 3D projection. |
| `src/domain/constraints/`, `survey-dimensions.ts` | Adapt the existing solver, lock rules and draft overlay to eligible closed contours |
| `src/domain/project-format.ts`, `plan-format.ts`, `export-plan.ts` | Migrate native envelopes and validate both versions of the exchange |
| `src/local-server/survey-api.ts`, `project-session.ts`, `export-api.ts`, `mcp-api.ts` | Bind actions to revisions, authorize, capture snapshots and apply a single undo entry |
| `src/web/editor-2d/`, `src/web/main.ts` | Draw, target, snap, preview, confirm, cancel and delete |
| `src/web/preview-3d/`, `src/web/files/`, `src/mcp/`, `scripts/build.mjs` | Update existing projections, document format selection, negotiate MCP reads and package contracts |
| `tests/unit/`, `tests/integration/`, `tests/e2e/` | Validate geometry, persistence, offline UI and client compatibility |

## Delivery Sequence

1. Establish the wall graph, legacy migration and a shared renderer projection.
   Gate this phase on unchanged legacy coordinates, hosted objects, locks and drafts.
2. Deliver editable open drawing, door removal and impact-reviewed wall removal.
3. Add deterministic one- and two-host splits with rebasing, physical checks and
   atomic undo. Reuse the same operation for snapped endpoint placement.
4. Add hover and pointer capture, live snap toggling and cancelling. Integrate
   closed-contour constraint review for endpoint moves.
5. Verify the three edit types through native save/reopen, 3D, independent export
   and authorized MCP reads. Check door writes on the surviving host and record the
   participant and performance results separately.

The existing Node service remains the sole project authority. This change uses
the existing web package, persistence flow, deployment and authorization boundary.
