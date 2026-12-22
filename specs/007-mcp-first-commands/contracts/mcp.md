# MCP and editor contracts — 007

## Local connection

Use the packaged stdio executable with `--grant-file <absolute path>`. The existing local service remains the authority for project state and permissions. Grant secrets stay in the grant flow and authenticated loopback headers. Tool arguments, project files, exports, resource URIs, and logs carry no secrets. A revoked or replaced project grant is denied on subsequent requests and its subscription stream is closed. Recheck active grant, instance, and deadline before committing queued work or returning a long-running read.

## Published tools

Every tool advertises input and output schemas, units, effects, documented error codes, and its read-only annotation. Unless specified, lengths are in millimetres. New tool inputs reject unknown fields. Successful results carry a JSON object in structured content and the same JSON as text. The PNG is a separate MCP image block. Expected revisions are nonnegative integers. The grant chooses the project.

| Tool | Input | Successful result or effect |
|---|---|---|
| `archi_apply` | `commands`, optional `expectedRevision`, optional `dryRun` (default false). | `revision`, `dryRun`, `changed`, `changes`, `warnings`, and per-command results. Dry runs report proposed effects at the evaluated revision. A changing write returns the committed revision and IDs. |
| `archi_list_commands` | Empty object. | Versioned command entries with schemas, units, validation and choice rules, effect capabilities, result slots, and read-only flags. |
| `archi_read_plan` | Optional `mode` (validated or draft, default validated). | Pinned revision, mode, draft availability, unit, v3 plan summary and level IDs. Draft reads include conflict summaries. |
| `archi_read_level` | `levelId`, optional `mode`. | Pinned revision, mode, unit, selected level data, and diagnostics in draft mode. |
| `archi_read_element` | `levelId`, `kind`, `elementId`, optional `mode`. | Pinned revision, mode, unit, and selected typed element, with applicable draft diagnostics. |
| `archi_snapshot` | `levelId`, optional `mode`, optional `view` (default `2d`), optional `width` and `height`, optional `layers` with dimension and furniture toggles. | Pinned revision, level ID, mode, `width`, `height`, and an `image/png` MCP image block. |
| `archi_undo` | Optional `expectedRevision`. | New revision and effects of undoing the client's own next applied step. |
| `archi_redo` | Optional `expectedRevision`. | New revision and effects of redoing the client's own next undone step. |
| `archi_get_plan` | Existing input, including its v2 and lock flags. | Existing v1/v2 projection, mode, revision, errors, and text encoding. Metadata names the replacement read tools and resources. |
| `archi_move_door` | Existing door ID, absolute offset, and expected revision. | Existing result/errors via the shared `opening.move` command. Metadata names `archi_apply` with `opening.move`. |
| `archi_slide_partition` | Existing partition ID, revision, mode, and displacement. | Existing result/errors via the editor's `wall.slide` command, including zero displacement behavior and applied vector. Metadata names `archi_apply` with `wall.slide`. |

Place legacy deprecation notices in result `_meta` alongside the existing payload and announce migration in the release notes. Keep the existing schemas, success values, and error messages and codes. Keep notices for at least one minor release.

### Batches and errors

A command object has `name`, integer `version`, `input`, and optional `alias`. A catalog entry can declare reference fields accepting a literal ID or an object `{ "ref": "<earlier-alias>", "output": "<declared-slot>" }`. Aliases resolve in order and are unique within the batch. Preview results identify new elements by batch-local alias and output slot or by command index and slot. The commit substitutes actual identifiers. Direct and cascading changes include dimension changes, with changes tied to their level.

Validation errors on new tools return `isError` with a machine-readable `code`, an explanatory `reason`, and a zero-based `commandIndex` for step failures. Include available choices or affected IDs when relevant and authorized. The text mirrors the error data. Distinguish invalid inputs, stale revision, denied access, geometry failures, unresolved drafts, missing confirmation or compensation, history ownership or empty history, and timeout. Use the existing spec codes where defined and publish additional stable codes in the catalog. Unknown commands, unsupported versions, forward references, empty or oversized batches, and missing elements fail with `INVALID_ARGUMENT`. Queue/evaluation expiry returns `TIMEOUT` and has no effect. If a transport error leaves the commit uncertain, read the current revision and compare effects before retrying.

Validate the expected project revision when the operation reaches the session queue. Apply authorization to each command and its effects before exposing a preview or committing. Existing legacy operations retain their original effects and scope. New batched operations require a grant with matching new capabilities. A changing commit advances once and delivers one event. An accepted no-op returns the current revision with `changed: false`.

### Snapshots

Accept integer dimensions from 128 to 1024 pixels per axis. Default to 800 × 600. Fit the selected level with preserved aspect ratio. Walls and openings are always drawn. Dimension and furniture layers are visible by default. The default `validated` mode uses the last validated geometry. Explicit `draft` mode renders tentative geometry and includes an “Unresolved draft” label in the PNG. Report the captured project revision in either mode. A missing draft or unavailable view returns `VIEW_UNAVAILABLE` naming the validated 2D option. An unknown level or an invalid image size returns `INVALID_ARGUMENT`. Room framing follows room resources.

## Read-only resources and subscriptions

Use `archi://project/<instanceId>/` as the base for `summary`, `levels/<levelId>`, `levels/<levelId>/elements`, `schema/project`, and `commands`. Use a templated level URI for clients that discover resource templates. The JSON plan resources include units and revision. The level resource contains the validated data and draft availability. Clients can request draft detail through the read tools. The schema and catalog resources return their definitions.

Declare subscription support for mutable resources. Check each subscribed URI against the grant's project. Relay `notifications/resources/updated` with the affected URI on committed edits, including Undo and Redo. Resource reads resume from current state after reconnection, with clients resubscribing. Invalidate the summary and affected level resources when their contents or reported revision change. Static schema and catalog resources require no edit notifications. [MCP resources](https://modelcontextprotocol.io/specification/2025-11-25/server/resources)

## Guided prompts

Expose `survey_room` (measurements), `lay_out_floor` (description), `furnish_room` (levelId, brief), and `review_accessibility` (levelId, criteria), each with a description and declared arguments. Published editing instructions use catalog discovery, a dry run, and an apply against the observed revision. Review instructions use plan data and level imagery and report observations against the supplied criteria. Prompt retrieval creates no plan changes. [MCP prompts](https://modelcontextprotocol.io/specification/2025-11-25/server/prompts)

## Editor compatibility

Browser edit actions submit the same versioned intent and validation inputs through the local session. Render one committed snapshot in the 2D view, 3D view, and read-only History. History preserves the action label and attributes the grant's client label on edits, Undo, and Redo. Editor Undo and Redo can traverse any entry in order. Open, Save, and Export continue through the existing file workflow. File open validates and initializes a session. File save prepares and acknowledges the exact written state.
