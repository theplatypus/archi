# 007 validation guide

Run these checks after implementation from the Git root using Node.js 24 and an installed Chrome. Install dependencies before disabling external networking. Keep localhost available for the application and stdio bridge.

```sh
npm --prefix archi ci
npm --prefix archi run typecheck
npm --prefix archi test
npm --prefix archi run test:web
npm --prefix archi run build
npm --prefix archi run serve:local
```

Open the launch URL. Use a disposable project and local grant descriptors created in the editor. Configure an MCP client with the built executable:

```sh
node archi/dist/mcp-stdio.mjs --grant-file /absolute/path/to/local-grant.json
```

The packaged verifier exercises the legacy read and optional door move using the displayed grant-file path and fixture door ID:

```sh
npm --prefix archi run verify:mcp -- --grant-file /absolute/path/to/local-grant.json --plan-version 2
npm --prefix archi run verify:mcp -- --grant-file /absolute/path/to/local-grant.json --plan-version 2 --door-id DOOR_ID --offset-mm VALID_OFFSET_MM
```

## Acceptance runs

1. **Discovery and tool compatibility.** List tools, prompts, and resources. Assert the exact [11-tool contract](contracts/mcp.md) and four prompts. Compare structured results with the JSON text, and compare the command catalog resource and list tool. Run existing legacy contract assertions, including Slide and v1/v2 reads. Verify deprecation metadata and the documented replacement for each legacy tool. Exercise one accepted and one rejected call for each tool, using a revoked grant for rejection when a tool takes no arguments.
2. **Parity, dry run, and rollback.** Run the feature 001–004 reference edits and ten invalid fixtures through actual editor and MCP entry points. Use a negative parity fixture with an uncovered editor command. Dry-run a dependent five-command batch at revision R, read the unchanged project, then apply at R. Inspect proposed effects and verify the applied effects, one revision increment, one History entry, and IDs restored by a single redo. Submit a ten-command batch ending in an invalid edit. Check the index, code, unchanged project state, dirty flag, revision, and History. Include an oversized batch, a no-op, and commands submitted with and without a stale expected revision.
3. **Grants and history ownership.** Exercise read-only, scoped, legacy, full edit, revoked, and foreign-project grants. Test a walls-only cascade that would delete a hosted opening, then repeat with both capabilities. Add a batch with a temporary unauthorized effect that would be reversed by a later command. Revoke a grant while it is queued. Place a browser edit over an MCP edit and confirm MCP cannot undo it. Undo from the editor, then test same-grant Undo and Redo and a different grant with the same label. Confirm that read-only History preserves entry order and attribution. In the usability check, at least four of five users must identify and undo the MCP edit within 30 seconds on their first attempt.
4. **Sync and drafts.** Subscribe to the level and make an editor wall edit. Observe a notification within one second and read the new revision. Apply an MCP wall-height edit and observe both views update within one second. Repeat on Undo and Redo. Test draft entry, tentative edits, explicit resolution, invalid resolution, and discard using shared editor/MCP commands. Check rejection of ordinary writes while unresolved and that 3D continues to show the validated state. Resubscribe after disconnection and confirm revoked subscribers receive no further notifications.
5. **Headless PNG.** Close every editor tab. Request a default and a custom-sized snapshot for the returned level ID. Decode the PNG and check the reported revision, size, and positions of reference elements. Check the two-second reference-room target, invalid sizes and level IDs, unavailable 3D/elevation, layer toggles, and a request without a draft. Open an unresolved draft and compare default validated imagery with an explicitly requested draft image that visibly says “Unresolved draft.” Confirm snapshots preserve state and use a consistent revision during a concurrent edit.
6. **Migration and portability.** Open fixture envelopes v1, v2, and v3, including locks, wall roles, joins, and a recoverable draft. Confirm the migrated level is equivalent in both views and MCP reads. Verify a separate byte-identical backup before the first overwrite. Cancel or fail the backup and compare the source bytes and dirty status. Save successfully as v4, reopen, and check state equality and a fresh history. Attempt to open a newer minor version and confirm the current session and source file stay intact. Create, save, reopen, export, and make an MCP call with external networking disabled. Parse the structured export independently and compare units, dimensions, and element references.
