# Implementation Plan: Local Floor Planning MVP

**Branch**: `main` (current Git branch) | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: [Local Floor Planning MVP specification](spec.md). Spec Kit feature directory
`specs/001-local-floor-planning`.

## Summary

Ship a web application for one residential level. The user sketches a closed 2D room,
enters laser measurements along the inside faces, and sets wall thicknesses and
partition attachments. Both the 3D preview and Archi Plan JSON v1 expose the same
geometry. The user saves and reopens project files locally. A local Node.js service
delivers the web app and owns the active project. An optional MCP client can read the
live project and reposition an existing door from the same machine.

## Technical Context

**Language/Version** — TypeScript 5.9 or later and Node.js 24 LTS for build tools, the local
web service, and the MCP adapter. Pin stable dependency versions in the lockfile.

**Primary Dependencies** — Vite, browser SVG, Three.js with OrbitControls, the official MCP
TypeScript SDK v2, and a Draft 2020-12 JSON Schema validator.

**Storage** — Versioned `.archi` project files and `.archi-plan.json` exports on local disk.
Browser file pickers grant access to specific files. The service holds the active project
and undo history in memory.

**Testing** — Vitest for geometry, revisions, document validation, and local API tests.
Playwright on Chromium for browser flows. A local stdio reference client, independent
export reader, and offline smoke run complete release validation.

**Target Platform** — Desktop Chrome with WebGL 2 and the File System Access API. Validate
first on an Apple silicon Mac. Tauri is the choice for a future desktop edition.

**Project Type** — Web app served locally, with an optional local MCP stdio adapter.

**Performance Goals** — On the baseline browser and Mac, with a plan of 100 elements and a
warmed app, target p95 under 100 ms from a committed edit to updated 2D display and p95 under
500 ms for the initial 3D view, over 30 measured runs.

**Constraints** — Serve bundled assets, fonts, and the editor API only on `127.0.0.1`. The app
and adapter use loopback and require no internet access, account, CDN, or runtime download
after setup. The browser manages user-approved file handles.

**Scale/Scope** — One editing tab, one open project, one level, and a single closed room
outline with optional right-angle locks. The project supports straight walls, attached
partitions, rectangular openings, basic furniture, and a read-only 3D preview. MCP exposes
plan reads and door repositioning.

## Constitution Check

| Principle | Design and verification |
|-----------|-------------------------|
| I. 2D and 3D Home Design | SVG and Three.js share the joined wall footprints and element IDs. The editor displays measured inside faces and fixed corners. |
| II. Shared Project Model | The local service serializes edits. Shared corners, surveyed readings, and attachment references drive both views, saves, exports, and MCP. |
| III. Local MCP Integration | The MCP client spawns the stdio adapter. The editor works independently of the MCP client. |
| IV. Authorization and Edit Integrity | Project-instance grants are verified per call. Revision-bound previews protect survey confirmations. Failed joins, offsets, and openings preserve the previous project. Successful edits are undoable. |
| V. Project and Tool Compatibility | Save and export versions are separate. Retain supported fixtures and migrations. Publish client migration guidance for breaking tool changes. |
| VI. Offline Operation and Plan Portability | Bundled assets, browser-managed writes, a published schema, independent fixture checks, and an offline smoke run verify the local workflow. |

The scope and post-design checks pass. Implementation review follows the
[quickstart validation](quickstart.md).

## Project Structure

### Documentation (this feature)

```text
specs/001-local-floor-planning/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── archi-plan-v1.md
    ├── archi-plan-v1.schema.json
    ├── reference-room.archi-plan.json
    ├── survey-room.archi-plan.json
    └── mcp.md
```

### Source Code (repository root)

```text
archi/
├── src/
│   ├── domain/            # Plan types, geometry, commands, and validation
│   ├── web/
│   │   ├── editor-2d/     # SVG drawing, dimensions, and edit controls
│   │   ├── preview-3d/    # Three.js projection and camera controls
│   │   └── files/         # Browser file pickers and writable streams
│   ├── local-server/      # Static delivery, session authority, and local API
│   └── mcp/              # Local stdio adapter
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

**Structure Decision** — Use one package under `archi/` with browser, local server, and
stdio entry points. Keep geometry and validation in pure domain modules. Serve the
public schema and field guide from the bundled contracts.

## Runtime Design

1. **Project authority.** A local Node.js process serves the built Vite assets and a
   same-origin JSON API. It owns the active project snapshot, revision, saved baseline,
   grants, and undo stack. Browser and MCP commands enter the same serial queue. Issue
   immutable snapshots with revision and edit origin. Deliver updates by a same-origin,
   authenticated fetch stream with full snapshot reload on reconnect.
2. **2D editor.** Draw SVG geometry, selection, and dimensions from the current snapshot.
   Convert pointer coordinates through the inverse viewport transform. Keep drag previews
   in browser state and commit a single validated command on release. Use an ivory drawing
   surface, graphite walls, a restrained blue selection color, and a property panel for
   numeric edits. Distinguish selection by outline as well as color.
3. **3D preview.** Convert plan millimetres to metres at the view boundary. Derive meshes
   from the same walls, openings, and furniture that appear in SVG. Orbit and zoom with
   OrbitControls. Use the latest snapshot on mode switch, dispose obsolete meshes, and
   preserve editing if WebGL initialization or context restoration fails.
4. **Local files.** Use `showOpenFilePicker()`, `showSaveFilePicker()`, and
   `FileSystemFileHandle.createWritable()` in the browser. Validate selected project
   bytes with the local service before replacing the active project. Save or export one
   immutable snapshot through a browser-managed write, with one file operation at a
   time in the editor. Acknowledge the exact saved snapshot on successful stream close,
   so changes accepted during the write remain dirty. Save acknowledgements are
   idempotent and bound to the project instance. Guard against using the same file for
   the project and the export. An in-app close or switch offers Save, Discard,
   or Cancel. Tab navigation uses the browser's standard dirty-page confirmation.
5. **MCP.** A local client spawns the Node.js stdio adapter using the generated command
   and grant descriptor. The adapter sends permitted commands to the loopback service.
   The service rechecks the grant, revision, and geometry before applying an edit to
   the live project. See the [MCP contract](contracts/mcp.md).
6. **Offline boundary.** Bind the HTTP listener to `127.0.0.1` on an available port and
   serve the UI and API under that exact origin. The local launcher prints a browser URL
   with a one-time bootstrap secret in its fragment. Exchange it for a browser session
   token and remove the fragment. Keep the token in session storage for tab reloads.
   Require a browser session token on editor API calls. Verify the exact
   Host and the origin of browser writes, disable cross-origin access, and use a CSP that
   limits scripts, assets, and connections to the local origin. Use separate credentials
   for MCP routes. The server and adapter make no outbound requests except loopback traffic
   between local components.

## Survey Geometry and Edit Flow

- **Sketch and measure.** Draw connected sides with shared corner IDs. Commit a simple
  counterclockwise contour. Use the room-side segments to display the inside dimensions.
  Right-angle snapping establishes optional locks, including on an L-shaped contour.
- **Edit a dimension.** Highlight both ends, let the user select the fixed corner, and
  submit their laser reading against the current revision. Hold the selected corner in
  place and move the opposite end along the current bearing. Use a rank-aware constrained
  least-squares solve to minimize other movement while preserving the bearings incident to
  locked right angles. Validate the rounded reading, joins, and attachments before commit.
  Show any affected earlier readings with accept and cancel actions. On acceptance, mark
  those readings for recheck and commit the whole change as a single undo entry.
- **Change thickness and resolve attachments.** Keep the inside ring fixed and derive
  exterior wall joins. Locate a partition end on its named host face using the stored
  reference end and distance along the face. Recompute the flush contact after either
  wall's thickness changes. An invalid contact or incompatible opening rejects the whole
  command and gives the editor a reason to display.
- **Project and exchange.** Render the same joined footprints and opening cuts in 2D
  and 3D. Save the topology, right-angle flags, readings, and attachments. Export and
  serve the accepted snapshot with the revised pre-release v1 contract. MCP continues
  to expose plan reads and door repositioning, using the documented wall reference
  for the door offset.

The [data model](data-model.md) defines the coordinate precision, geometry validation,
and stored relationships. The [quickstart](quickstart.md) covers FR-002 and FR-012
through FR-014, including both fixed ends, a rejected edit, and save/reopen.

## Delivery Sequence

1. Establish the survey topology, shared footprint derivation, and local web session.
2. Deliver 2D sketching, angle locks, fixed-end edits and confirmations, and connections
   that follow wall and partition thickness changes. Verify save and reopen.
3. Add 3D projection and validated export of the same surveyed geometry.
4. Add the stdio adapter, project grants, revision checks, and visible undo.
5. Build the local web distribution and execute the reference workflows offline.
