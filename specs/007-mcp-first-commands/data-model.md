# Data Model — MCP-first commands

## Project and level

- **Session** — Project instance ID, monotonically increasing commit revision, event sequence, project state, save baseline, history cursor, and grants scoped to the instance. Save acknowledgement can update dirty status without creating a commit revision. Open/New starts a fresh instance, revision, and history.
- **Project state** — The validated plan and locks, with an optional non-physical draft. It is the unit of atomic evaluation, dirty comparison, save, and history restoration.
- **Plan v3** — The existing graph geometry wrapped in a level list, with an explicit format version, minor version, and millimetre unit. In 007 there is one level with a stable ID (preserve the existing level ID when migrating and allocate it on creation for new plans). Preserve wall and vertex IDs, wall roles, joins, attachment metadata, openings, furniture, constraints, and measurement status. Keep exported legacy graph projections.
- **Envelope v4** — Current plan v3, validated locks, and the existing draft and recovery data. Read envelopes 1–3 through existing validators before wrapping their plan. Reject a newer minor version before replacing current state. Preserve the original source bytes in a separate backup before overwrite. Project files exclude grants, history, and session revisions.

## Command processing

- **Command definition** — Unique name and positive integer version, input and result schemas, canonical units, validation and confirmation rules, primary capability, result slots, and effect descriptions. The registry also declares compound operations whose effects may touch other capabilities.
- **Batch** — An ordered list of 1–32 commands with optional expected revision and dry-run flag. Batch-local aliases are unique and refer only to outputs of earlier steps. A rejected reference reports its command index. Client-supplied geometry is validated as input to a command, with the evaluator deriving its candidate state from the authoritative baseline.
- **Change set** — Typed element references with `levelId`, element kind, and identifier, separated into created, modified, and deleted effects. Include changed dimensions with old/new millimetre values where applicable and validation warnings. Report the net state change to callers. Evaluate authorization against the affected capabilities of every command, including transient effects and non-element changes to locks or draft state.
- **History entry** — Entry ID, normalized command batch, human-readable label and target, original author, effect capabilities, and restorable state. Grant ID identifies ownership. Labels are for display. Undo and redo move the cursor and use the accepted states, preserving IDs. A new committed change after Undo discards the redo branch. No-op, dry-run, and rejected calls leave history, revision, and dirty state unchanged.
- **Change event** — Committed revision, operation (apply, undo, or redo), actor, original author when undoing or redoing, and affected elements and resources. Both editor views and History consume one consistent snapshot. MCP subscriptions receive resource invalidations. Only actual revision changes produce edit events.

## Draft lifecycle

1. Entering non-physical mode is an explicit command. The last validated state stays recoverable and 3D continues showing it.
2. Draft edits update tentative geometry and diagnostics while preserving the validated plan. Scope checks cover draft management and the underlying affected capabilities.
3. Resolving a draft requires explicit acceptance of a valid solution derived from the current revision and candidate state. Resolution commits once and is undoable back to the draft. Discard restores the pre-draft validated geometry and locks.
4. Ordinary writes that need validated geometry fail while the draft is unresolved. Authorized draft commands and their dry runs remain available. Structured draft reads report tentative geometry and conflicts. Snapshot mode defaults to validated and can explicitly select a labeled draft.

## Authorization and reads

- **Grant** — Stable non-secret ID, confidential token held by the existing grant flow, client label, project instance, creation time, scope, and active/revoked lifecycle. The legacy scope retains read access and prior door-move and Slide effects through their compatible tools. A capability-limited grant needs both requested-command and evaluated-effect permissions. Undo and redo require an active grant, ownership of the next entry, and scope for its effects.
- **Read view** — Pinned project revision, plan mode, chosen level, and applicable data. Default views read validated geometry and report draft availability. Draft selection returns tentative geometry and diagnostics when present.
- **Snapshot result** — Revision, level ID, selected geometry mode, dimensions in pixels, and PNG image content. Rasterization uses the pinned level and geometry mode. Draft imagery visibly indicates unresolved geometry.
