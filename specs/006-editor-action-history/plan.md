# Implementation Plan: Editor Action History

**Branch**: `codex/006-editor-action-history` | **Date**: 2026-12-13 | **Spec**: [spec.md](spec.md)

**Input**: Editor action history specification for the floor-plan editor.

## Summary

Expose a read-only history beside Undo and Redo. Extend ProjectSession with a linear, in-memory history of accepted states and publish compact entry metadata with existing editor snapshots. Undo and Redo restore one complete state per request.

## Technical Context

| Area | Approach |
|------|----------|
| Language and runtime | TypeScript 5.9, Node.js 24, browser TypeScript |
| Dependencies | Existing Node HTTP server, browser DOM, and Three.js preview |
| Storage | ProjectSession memory for history, existing file storage for project data |
| Testing | Vitest session and integration coverage, Playwright editor journeys, existing MCP verifier |
| Platform | Locally served browser editor, including offline use |
| Performance | Open History from the current snapshot without a separate round trip. Retain one state per history position and send compact descriptors in editor snapshots. |
| Scope | One active project instance and its committed undoable edits. Use the existing session lifetime. |

## Constitution Check

| Principle | Pre-research gate and post-design result |
|-----------|------------------------------------------|
| I. 2D and 3D Home Design | Pass. History supports plan iteration through existing editor controls, and both views render the restored snapshot. |
| II. Shared Project Model | Pass. One authoritative ProjectState covers the validated plan, locks, and draft. Saving after traversal writes that selected state using the existing units and file format. |
| III. Local MCP Integration | Pass. Existing tools keep their contracts. Authorized writes flow through the same session and appear in History. |
| IV. Authorization and Edit Integrity | Pass. Preserve the local editor auth boundary, serialize traversal with edits, and validate the instance and revision before mutation. Verify accepted and rejected MCP calls. |
| V. Project and Tool Compatibility | Pass. History is session metadata. Existing saved files and MCP payloads remain compatible. |
| VI. Offline Operation and Plan Portability | Pass. The feature uses the existing local server and export path. The quickstart includes the offline release and independent export checks. |

## Project Structure

### Documentation

```text
specs/006-editor-action-history/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── editor-history.md
```

### Source Code

| Existing location | Planned work |
|-------------------|--------------|
| `src/local-server/project-session.ts`, `src/domain/plan.ts` | Session history, revision handling, and editor snapshot metadata |
| `src/local-server/survey-api.ts`, `draft-api.ts`, `draft-recovery.ts`, `mcp-api.ts` | Supply action descriptors at commit, including reviewed edits |
| `src/local-server/browser-api.ts` | Authenticated Redo command and shared snapshot transport |
| `src/web/main.ts` and existing editor styles | Toolbar controls, History disclosure, and status updates |
| `tests/integration/`, `tests/e2e/` | Lifecycle, authorization, draft restoration, and editor workflows |

**Structure decision** — Extend the existing project session and editor paths. [Research](research.md) records the design choices. The [data model](data-model.md), [editor contract](contracts/editor-history.md), and [quickstart](quickstart.md) define Phase 1 outputs.
