# Research for 007 — MCP-first commands

## One transaction boundary

**Decision** — Keep the authoritative state, FIFO, revision, undo cursor, and publication in `ProjectSession`. Put typed evaluators around the existing domain edits, including the solver worker and draft recovery. Both editor routes and the MCP adapters submit the same intent. Evaluate each batch step on an isolated candidate while holding its queue position. Commit once after the complete validation and authorization pass.

**Rationale** — The session already serializes mutations, handles no-ops, publishes snapshots, and retains full undo states. Existing solver and topology behavior can be preserved by extracting evaluators from `survey-api.ts`, `draft-api.ts`, and the ordinary browser routes. Solver choices identify a recomputable result for a pinned revision and candidate prefix. Clients supply intent and explicit choices.

**Alternatives considered** — A separate MCP session would require synchronizing two histories. Routing repeatedly through the browser's committing endpoints would expose partial results.

## Revisions, references, and bounds

**Decision** — Keep expected revisions optional for new tools and required wherever legacy schemas already require them. Let later commands reference earlier creations by batch-local alias and output slot. Use the existing ID allocation during evaluation with an isolated allocator, return real IDs only on a commit, and keep those IDs in redo state. Limit batches to 32 commands and MCP call JSON bodies to 64 KiB across both sides of the bridge. Apply a four-second evaluation budget to MCP apply and dry-run, including queue wait. Check cancellation/deadline before commit and discard late worker results. Keep the existing five-second transport timeout and 8 MiB response cap.

**Rationale** — Aliases make dependent dry runs reusable and avoid reserving project state. The bounds support the required 10-command fixture and allow more detailed solver inputs than the existing 16 KiB endpoint. Passing the same deadline through the bridge ensures expired work cannot commit after queueing or worker execution. Transport failures at the point of commit remain ambiguous and require a reread.

**Alternatives considered** — Client-supplied permanent IDs complicate collisions and compatibility. Using a deep equality check only at the end would miss transient unauthorized effects. An unbounded queue wait could allow an edit to commit after the caller received a timeout.

## Grants, events, and legacy clients

**Decision** — Keep the offline stdio process and the authenticated loopback bridge. Check the requested command and each step's direct and cascading effects on the server. Keep still-valid legacy grants limited to the operations and effects previously allowed. Preserve the three legacy input/output schemas, JSON text, and error mapping. Attach deprecation metadata to the enclosing MCP result.

**Rationale** — A single project-scoped grant registry can enforce revocation consistently on tools, resources, and subscriptions. A stable per-grant ID supports ownership without relying on client labels. Existing solve and snapshot payloads stay local. The existing editor event stream can fan out a committed change to 2D and 3D, and an authorized loopback stream can relay resource invalidations to stdio. MCP uses URI-addressed resource updates and supports structured results with a text representation. [MCP resources](https://modelcontextprotocol.io/specification/2025-11-25/server/resources) · [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)

**Alternatives considered** — Polling for all changes complicates the one-second target and can miss the intended granularity. Requiring old clients to accept added result fields conflicts with strict existing payload schemas. Using client labels for ownership lets unrelated grants with the same label collide.

## Offline level rendering

**Decision** — Extract reusable wall, opening, furniture, dimension, and draft drawing geometry from the current 2D path. Generate a self-contained SVG from the selected level and rasterize it server-side with bundled `@resvg/resvg-wasm` and a bundled font for measurements and the draft label. Run bounded rendering off the session mutation queue against a pinned state. Accept integer widths and heights from 128 to 1024 pixels, with an 800 × 600 default.

**Rationale** — The editor already draws SVG from domain geometry. A bundled rasterizer can produce a PNG without a browser session or remote assets and keeps a worst-case RGBA PNG after base64 encoding below the bridge cap at the planned dimensions. A pinned project state keeps the image, reported revision, and draft mode consistent even during other edits. [resvg-js](https://github.com/thx/resvg-js)

**Alternatives considered** — Running Chrome for each snapshot adds a production runtime dependency. Capturing the active editor requires a connected tab and ties the snapshot to local pan and zoom. Room framing will follow room resources.

## File versions and backup

**Decision** — Extend existing envelope readers to v4 and wrap the graph payload as the first level of plan v3. Preserve existing file and export projections. Verify the original bytes in a separate local backup before first overwrite of a migrated source. Use the browser's existing file workflow for backup selection and writes, and the server's existing prepare and acknowledge flow for saved baselines.

**Rationale** — Browser file handles are available at the point of overwrite. A local backup survives a failed write and preserves data outside the decoded model. Revision and instance checks prevent saving against another project. Reusing the graph adapters preserves identities, attachments, and dimension semantics across migrations.

**Alternatives considered** — Backing up the decoded model loses the original byte representation. Server-side file writes would need filesystem access outside the current file picker. An in-place rewrite on open risks overwriting a source before the user saves.
