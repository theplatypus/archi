# Implementation Plan — MCP-first commands

**Branch** — `main` · **Date** — 2026-12-22 · **Spec** — [007 specification](spec.md)

## Summary

Make the local project session the common execution path for browser and MCP edits. A versioned command catalog will drive validation, dry runs, effects, and authorization. Each committed batch creates one history entry and revision. Preserve existing project files and the three legacy MCP tools through migration and compatibility adapters. Add offline resource subscriptions and level-based PNG snapshots, with an explicit option for an unresolved draft. Room framing follows room resources.

## Technical Context

| Area | Plan |
|---|---|
| Runtime | Node.js 24 and TypeScript 5.9 with the current Vite browser editor and Three.js preview. |
| Dependencies | Reuse the locked MCP SDK, Ajv, solver worker, and esbuild packaging. Bundle the resvg WASM rasterizer and font with the local release. |
| Storage | One in-memory project session. Local project JSON envelope v4 with plan v3. User-controlled saves, original-file backup for migration, and existing structured exports. |
| Testing | Vitest unit and integration suites, Playwright in installed Chrome, and packaged stdio verification with external connectivity disabled. |
| Platform | Existing offline local Node server and browser. Network access is limited to the application's existing loopback topology. |
| Performance | Both views and MCP resource updates within one second. Reference 2D snapshot within two seconds. Up to 32 commands in a 64 KiB MCP call. PNG dimensions from 128 to 1024 pixels per axis. |
| Scope | One level per project in 007, plans of a few thousand elements, and 11 MCP tools. Session-local grants, revisions, and history. |
| References | [Research](research.md), [data model](data-model.md), [MCP contract](contracts/mcp.md), [validation guide](quickstart.md). |

## Constitution Check

Planning gate and post-design review pass. Implementation must produce the release evidence below.

| Principle | Design and release evidence |
|---|---|
| I. 2D and 3D home design | Reuse the existing editor and preview. Run the same accepted edit through both origins and assert that each view shows the matching validated plan. Verify the existing draft indicator and validated 3D view during tentative editing. |
| II. Shared model | Commands evaluate one project state in millimetres. Assert event, MCP read, export, and save/reopen agreement after a committed geometry change. |
| III. Local MCP | Run discovery, reads, edits, subscriptions, and snapshots through a packaged stdio client offline. Exercise the editor with zero connected MCP clients. |
| IV. Authorization and integrity | Verify scoped grants, revocation during queueing, cascading effects, atomic rollback, origin labels, and one-step undo in the browser. Exercise a successful and a rejected call for each tool. |
| V. Compatibility | Reopen v1–v3 envelopes and test lossless v4 round-trips, backup failure, future-version rejection, and the unchanged legacy payload contracts with separate deprecation metadata. |
| VI. Offline portability | Create, save, reopen, export, and use MCP with external networking disabled. Validate the existing open export using an independent reader and check units, dimensions, and element references. |

## Project Structure

Documentation lives in `archi/specs/007-mcp-first-commands/` with the specification, plan, research, data model, contracts, and quickstart. Task breakdown follows in the tasks phase.

| Existing path from Git root | Planned responsibility |
|---|---|
| `archi/src/domain/` | Versioned command definitions and evaluator reuse, plan format adapters, and shared 2D drawing geometry. |
| `archi/src/local-server/` | Transaction execution in `project-session.ts`, browser and MCP adapters, grant enforcement, event delivery, rendering worker, and save preparation. |
| `archi/src/mcp/` | Stdio protocol tools, resource and prompt discovery, notification relay, legacy boundary adapters, and verification client. |
| `archi/src/web/` | Existing editor calls routed to commands, shared snapshot consumption, grant scopes, action history attribution, and migration backup in the file workflow. |
| `archi/scripts/build.mjs` | Package the rasterizer, font, worker, and versioned schemas with the existing local distribution. |
| `archi/tests/{unit,integration,e2e}/` | Command validation, release parity, MCP and file contracts, browser sync, and offline acceptance coverage. |

## Implementation Sequence

1. **Capture existing entry points.** Build an inventory from the normal browser draw, move, survey, lock, compensation, draft, topology, opening, and furnishing routes. Preserve tool contract and history fixtures. Add a parity test that compares registered MCP command coverage with the browser mutation inventory and rejects an uncovered fixture.
2. **Route edits through the command registry.** Extract pure or isolated evaluators from committing routes and reuse solver workers. Route both origins through `ProjectSession.run`. Evaluate against a detached candidate, resolve batch aliases, check grant scope against each step, and publish once after the entire batch succeeds. Keep undo/redo on the shared cursor. Use the existing editor snapshot stream so 2D, 3D, and History consume the same committed revision.
3. **Migrate project persistence.** Add v3 plan and v4 envelope schemas with one stable level. Extend the existing reader and graph export adapters. Preserve the existing save prepare/acknowledge semantics and write the migration backup through the local file picker before overwrite.
4. **Publish MCP tools, resources, and prompts.** Route tool calls, resource reads, and subscriptions through the local grant-protected session. Add metadata on the three legacy tools and keep strict legacy tool outputs. Drive resource notifications from committed changes and connect capability scopes to the editor grant UI.
5. **Add level rendering and verify the packaged release.** Render one pinned revision without a browser tab and package its dependencies. Check selected view, layer visibility, and explicit draft marking. Run [quickstart validation](quickstart.md), including migrations, offline portability, release timing, and History attribution.

No constitution exceptions were identified.
