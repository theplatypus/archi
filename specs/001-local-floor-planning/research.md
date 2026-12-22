# Research: Local Floor Planning MVP

## Browser runtime and local files

- **Decision** — Serve a TypeScript web app built with Vite through a Node.js 24 LTS service
  on `127.0.0.1`. Validate first in desktop Chrome with WebGL 2 and the File System Access
  API. Use browser file pickers and writable streams for local saves and exports. Reserve
  Tauri for a future desktop edition.
- **Rationale** — One local origin serves the built UI and its API. The browser runs both
  views with locally installed assets. Loopback qualifies as a secure context in Chrome.
  The file API lets users grant access to specific files and commits writes when the
  writable stream closes successfully.
- **Alternatives considered** — A static-only site can edit and export locally but would
  need a separate bidirectional bridge for live stdio MCP. A hosted origin introduces
  delivery, first-run caching, and cross-origin constraints for the local bridge.
  A desktop wrapper is outside the current delivery scope.

[Vite guide](https://vite.dev/guide/) ·
[Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts) ·
[File picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker) ·
[Writable files](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable) ·
[Tauri architecture](https://v2.tauri.app/concept/architecture/)

## Drawing, preview, and geometry

- **Decision** — Use interactive SVG for 2D and Three.js WebGLRenderer with OrbitControls for 3D.
  Both views consume revisioned projections of one millimetre-based plan. Segment walls around
  rectangular openings with shared geometry functions. Build preview meshes from those segments
  and use simple bundled solids for furniture.
- **Rationale** — SVG supplies vector dimensions and element hit targets. Three.js supplies orbit
  and zoom without a custom graphics engine. A shared geometric interpretation keeps dimensions,
  opening positions, and preview geometry aligned. Three.js requires WebGL 2, so the packaged
  release must verify it on the baseline and keep the editor usable if preview initialization fails.
- **Alternatives considered** — Canvas 2D would add custom selection and text hit testing. A single
  WebGL renderer for both modes increases coupling between drawing controls and preview. Boolean
  mesh operations add complexity for a scope limited to rectangular openings in straight walls.

[SVG scripting guide](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/Scripting) ·
[Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) ·
[Three.js OrbitControls](https://threejs.org/docs/pages/OrbitControls)

## Inside dimensions and fixed-end edits

- **Decision** — Store one counterclockwise ring of shared inside corners. Pin the selected
  corner, place the opposite end at the target distance along the current bearing, and use
  a rank-aware constrained least-squares solve to minimize movement of the remaining corners.
  Preserve the bearings of sides incident to locked right angles. Quantize coordinates once
  to a 0.001 mm grid. Check the displayed whole-millimetre result and the angle and topology
  constraints before offering the edit for confirmation.
- **Rationale** — One ring provides stable endpoint identities and laser dimensions directly
  from the room faces. Constraining the bearings makes propagation through an orthogonal
  outline predictable. Finer stored coordinates support rotated outlines. Prior readings
  remain survey records, which lets the editor report differences before committing.
- **Alternatives considered** — Moving only the opposite corner distorts adjoining locked
  angles. A generic nonlinear CAD constraint system adds degrees of freedom beyond this
  workflow. Whole-millimetre coordinates introduce avoidable angle and length error.

[SolveSpace constraint solving](https://solvespace.com/tech.pl) ·
[Shewchuk's robust orientation predicates](https://www.cs.cmu.edu/~quake/robust.html)

## Wall joins and partition attachments

- **Decision** — Derive perimeter wall thickness outward from the inside ring. Adjacent walls
  share a bounded exterior miter or a straight step when collinear walls differ in thickness.
  Store partition ends as independent points or attachments to an oriented, finite wall face.
  Store the reference end and distance along that face. Resolve dependencies before trimming
  the two sides of an attached partition to the face.
- **Rationale** — Thickness changes preserve the measured room envelope. Deriving both ends
  of each joint from the same geometry keeps 2D and 3D aligned, including angled contacts.
  Absolute distances preserve the survey's attachment datum as the host moves. Validate the
  full contact against the finite solid face and its openings.
- **Alternatives considered** — Changing the thickness symmetrically around a perimeter
  centreline moves the measured faces. Storing both an attachment and an editable world
  coordinate risks disagreement. A global weighted offset engine adds complexity for the
  MVP's single room outline and leaves wall-specific opening semantics to define separately.

[CGAL contour orientation and offset geometry](https://doc.cgal.org/latest/Straight_skeleton_2/index.html) ·
[SVG miter limits](https://www.w3.org/TR/SVG2/painting.html#LineJoin)

## Local MCP transport and state ownership

- **Decision** — Use the official TypeScript MCP SDK v2 with stdio. A local client spawns
  the adapter, which calls the local web service through its grant-protected loopback
  interface. The service holds the live project and serializes browser and MCP commands.
- **Rationale** — Stdio provides local tool discovery and invocation. The internal
  loopback interface reuses the service already needed to deliver the web app. Both
  callers share validation, revision checks, and undo. Bind to the exact loopback
  address, validate the Host and browser write origin, and keep browser and MCP
  credentials separate.
- **Alternatives considered** — A second Unix-domain listener would add another endpoint
  to manage. MCP Streamable HTTP would require configuring clients against an HTTP MCP
  endpoint. A worker that edits project files directly cannot see live unsaved changes
  or participate in editor undo.

[MCP stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) ·
[MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) ·
[Official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) ·
[Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)

## Open export and native save

- **Decision** — Export **Archi Plan JSON v1** as an RFC 8259 UTF-8 JSON document with a public
  JSON Schema Draft 2020-12 contract and published geometry conventions. Store surveyed
  lengths in whole millimetres and coordinates on a 0.001 mm grid. Revise the pre-release
  v1 draft to include the room topology, angle settings, measurements, and attachments.
  Ship the schema and examples for offline use. The project save has a versioned envelope
  around the same plan payload.
- **Rationale** — A generic JSON reader can recover the full single-level plan, measurements,
  furniture, opening-to-wall links, and partition attachments. Schema validation checks
  shape and primitive types. Independent geometry and reference checks cover IDs, hosting,
  and dimensions. Separate save versioning supports local metadata and migrations.
- **Alternatives considered** — IFC is an open BIM interchange standard with explicit opening
  relationships. Mapping and validating BIM placements and representations is additional MVP
  work. SVG is useful for drawing exchange, but plan semantics would require extra metadata.
  GeoJSON uses geographic coordinates and is unsuitable for a local millimetre coordinate frame.

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) ·
[JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12/) ·
[IFC opening entity](https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcOpeningElement.html) ·
[SVG 2](https://www.w3.org/TR/SVG2/) ·
[GeoJSON coordinates](https://www.rfc-editor.org/rfc/rfc7946#section-4)

## Verification

- **Decision** — Use Vitest for geometry, commands, and local API failures. Use Playwright
  on Chromium for editor workflows and the official MCP SDK client for stdio tests.
  Run the built web distribution and real file pickers in Chrome with external networking
  disabled. Validate the export with a standalone Python reader and JSON Schema validator.
- **Rationale** — Real browser testing confirms loopback access, file prompts, write behavior,
  and WebGL. Independent parsing checks that third-party software can interpret the data.
- **Alternatives considered** — Unit tests alone cannot verify browser dialogs, offline
  startup, or that a real MCP client can edit the open project and see its change undone.

[Playwright browsers](https://playwright.dev/docs/browsers) ·
[Python jsonschema validation](https://python-jsonschema.readthedocs.io/en/stable/validate/)
