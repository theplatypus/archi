# Local MCP Contract

## Connection and Authorization

The user starts the Archi local web service, opens a project in the browser, creates
a grant with `read` or `read-write` scope, and copies a client configuration. The client
launches the local Node.js executable and compiled adapter with absolute paths and
`--grant-file <absolute path>`. The helper uses the official SDK's stdio server. Protocol
messages use stdin and stdout. Diagnostics use stderr with credentials and project
paths redacted. A compatible client can connect offline without a hosted assistant.

The local service creates the grant descriptor with mode `0600` under a private
directory with mode `0700` on the reference platform. It contains the service's
`http://127.0.0.1:<port>` origin and a token generated from at least 256 bits of
randomness. The adapter verifies the literal loopback origin, disallows redirects, and
sends bounded requests to grant-protected routes on that origin. The service verifies
the token, grant scope, and project instance for every tool call inside its command
queue. Browser editor credentials are separate. Keep the token out of tool arguments,
logs, project files, and exports. Remove descriptors on revocation and orderly shutdown.

One grant applies to one open instance. Read-write scope includes reads. Revocation,
closing or replacing the project in Archi, and stopping the local service invalidate
the grant. Closing the browser tab leaves the project open in the running service.
The helper accesses project data through the service. File access is handled by the
browser with user-granted handles. Local grants govern access through Archi's tool
interface. The operating system controls access by other programs under the same account.

## Tools

Both tools advertise JSON Schema inputs and outputs via `tools/list`. Reject unknown
input properties. On success, return an object as `structuredContent` and encode the
same result as a text content block for client compatibility.

| Tool | Input | Success result and effects |
|------|-------|----------------------------|
| `archi_get_plan` | Empty object | `{ revision, mode, plan }`. `mode` is `validated` or `unresolved-draft`. `plan` is the last validated [Archi Plan JSON v1](archi-plan-v1.md) payload, including accepted unsaved edits, inside corners, wall references, measurement records, and partition attachments. This call leaves the project unchanged. |
| `archi_move_door` | `{ doorId, offsetMm, expectedRevision }` | `{ revision, doorId, offsetMm }`. Sets the absolute offset from the host reference start to the opening's near jamb. Applies one visible and undoable editor edit. This call leaves the save file unchanged until the user saves. |

`revision` and `expectedRevision` are nonnegative safe integers for the open instance.
`doorId` is an opaque element ID and `offsetMm` is a nonnegative integer millimetre
distance. A move requires read-write scope, a resolved project, and an exact revision match.
During a non-physical draft, the read returns the validated baseline at the current
aggregate revision. After verifying the grant, the service rejects writes with
`DRAFT_UNRESOLVED` until the draft is resolved or discarded. Reject a
window ID, an unchanged offset, a move out of bounds, or an opening collision.
The reference is the inside wall side for a room boundary and the resolved centreline
for a partition or freestanding wall. Reject a move that conflicts with a joined
wall footprint or an attached partition. Preserve the host, sill, width, and height.
The two tools retain their names and input shapes. Validate the pre-release plan
output with the revised v1 schema.

## Failures and Compatibility

Return a tool execution result with `isError: true` and a text block containing a
stable code and a short message. Use standard MCP errors for malformed protocol envelopes
or unknown tools. Stable tool error codes cover these outcomes.

| Code | Meaning |
|------|---------|
| `APP_UNAVAILABLE` | The local web service is unavailable. Start it and create a fresh grant. |
| `ACCESS_DENIED` | The grant is invalid, revoked, bound to another instance, or lacks scope. |
| `STALE_REVISION` | The open project changed. Read the current plan before proposing another move. |
| `INVALID_ARGUMENT` | The input shape is invalid, the ID is not a door, or the offset is unchanged. |
| `DRAFT_UNRESOLVED` | A non-physical draft is open. Resolve or discard it before editing through MCP. |
| `INVALID_GEOMETRY` | The requested cut is outside the host footprint or conflicts with an opening, join, or attachment. |

Rejected commands preserve the current project, revision, and undo history. If transport
fails before a response arrives, the client reads the current state before retrying.
This distinguishes a rejected command from a committed command with a lost response.
Closing or restarting the helper leaves the editor and its project usable.

Publish any breaking tool changes with a migration path and test existing supported
clients. The baseline uses the SDK's local stdio reference client and negotiates the
protocol version during initialization.
