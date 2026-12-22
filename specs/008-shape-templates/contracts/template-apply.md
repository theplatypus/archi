# Contract: Template application

## Command catalog and MCP

| Surface | Request |
|---|---|
| Command catalog | `template.apply`, version `1`, capability `walls`. Advertise the shape-specific input schema, millimetre units, result schema, and creation effect. |
| `archi_apply` | Submit `{ "name": "template.apply", "version": 1, "input": { ... } }` in `commands` as usual. A batch may use earlier commands to establish the state the template evaluates against. |
| `archi_apply_template` | Submit `{ "template": { ... }, "dryRun": false, "expectedRevision": 0 }`. Both `dryRun` and `expectedRevision` are optional. This is equivalent to passing one version 1 template command to `archi_apply`. |

The tool uses the current level and project session bound to the grant. It requires a command-edit grant with `walls` capability even for dry run and blank. It uses the same revision check, authorization recheck, and execution queue as `archi_apply`. The tool is discoverable with the other tools and publishes its input and result schemas. Existing clients can keep using the same tool names and existing command fields.

### Template object

The input is a closed object with the fields below. Shape fields are required unless marked optional. Every nonblank shape includes `heightMm` and `thicknessMm`. Numeric fields accept finite millimetre values. Bounds, rounding, mirror axes, defaults, and dependent dimensions are defined in the [data model](../data-model.md#template-input).

| `shape` | Required in addition to the common fields | Optional |
|---|---|---|
| `blank` | None. The object contains only `shape`. | None |
| `square` | `sideMm` | None |
| `rectangle` | `lengthMm`, `widthMm` | None |
| `l` | `lengthMm`, `widthMm` | `legWidthMm`, `barDepthMm`, `mirrorX`, `mirrorY` |
| `t` | `lengthMm`, `widthMm` | `stemWidthMm`, `barDepthMm`, `mirrorY` |
| `u` | `lengthMm`, `widthMm` | `armWidthMm`, `armDepthMm`, `mirrorY` |

For example, the following intent call previews a mirrored L using the default arm dimensions at revision 0.

```json
{
  "template": {
    "shape": "l",
    "lengthMm": 10000,
    "widthMm": 8000,
    "heightMm": 2500,
    "thicknessMm": 300,
    "mirrorX": true
  },
  "dryRun": true,
  "expectedRevision": 0
}
```

### Result and effect

Both MCP surfaces use the existing apply envelope `{ revision, dryRun, changed, changes, results, warnings }`. Text and structured content describe the same response. An applied nonblank standalone command has `changed: true`, advances the revision once, and lists the committed walls and junctions in `changes.created`. An accepted dry run reports the current revision and proposed effects. A standalone blank returns `changed: false`, empty changes, and the current revision. Dry run, blank, and rejection leave revision, dirty state, History, and change notifications untouched.

Each template command's `results` entry contains the existing `outputs` object and an additive `template` field. Template results are per command. The outer `changes` describes the net effect of the batch. No scalar alias slots are added.

| `template` field | Value |
|---|---|
| `shape` | The applied or proposed shape. |
| `lengthMm`, `widthMm`, `heightMm`, `thicknessMm` | Resolved inside spans and wall dimensions. Omitted for blank. |
| `junctions` | Ordered ring of `{ id, xMm, yMm }`. Empty for blank. |
| `walls` | Ordered `{ id, startJunctionId, endJunctionId, lengthMm }` entries for the inside-face segments. Empty for blank. |

Committed references identify elements created by the command. During dry run, the same references are provisional labels and match the corresponding labels in the batch's proposed changes when the elements remain in its net result. In 008 the closed outline has no separate ID. Feature 009 will add the detected room's ID once the entity exists.

### Refusals

| Code | Condition |
|---|---|
| `INVALID_ARGUMENT` | Unsupported shape, shape-specific field or mirror, missing or out-of-range input, incompatible dimensions, invalid wall clearance or footprint, or a target level with walls. Name the relevant fields and limits or conflicting values. For an occupied level name the wall IDs. |
| `ACCESS_DENIED` | Grant disallows or no longer authorizes the operation. |
| `STALE_REVISION` | Supplied expected revision differs from the current revision. |
| `DRAFT_UNRESOLVED` | A non-physical draft blocks validated edits. |
| `TIMEOUT` | The existing command deadline expires. |

Errors from template command evaluation keep the applicable batch index, including index zero for the intent adapter. Malformed tool envelopes follow the normal MCP argument handling. Invalid template shapes and values must reach the shared diagnostic path or be formatted with equivalent field details by discovery-schema validation. Authorization, draft, and stale-state errors retain their existing handling.

## Editor

An eligible zero-wall level offers Shape templates alongside manual drawing. New project keeps the existing save or discard and reset flow, then presents the same empty-level entry point. The chooser offers six shapes, labeled centimetre inputs, a live dimensioned preview, allowed mirror controls, and Validate and Cancel. The square shows one size input. The U shows one shared width and depth pair. Blank shows an empty preview and no dimensions or mirror controls.

Keyboard users can open the chooser, choose a shape, edit its values, mirror, validate, and dismiss it. Provide visible labels, associate field errors with their inputs, and restore focus on dismissal. Cancellation dismisses the chooser without issuing an edit. Submit the same template command through the authenticated editor path. During submission, prevent duplicate commits. Use the dialog's project instance and revision to avoid applying a stale design to a newly occupied or replaced level.

The new boundary appears in the normal 2D and 3D views on the accepted snapshot, with 2D fit to the drawing and ordinary inside dimensions. MCP-created boundaries follow the same snapshot flow and are attributed to the grant's client in History.
