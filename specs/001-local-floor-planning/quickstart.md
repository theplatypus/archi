# Quickstart: Validate the Local Floor Planning MVP

## Prerequisites and Build

Use desktop Chrome with WebGL 2 and the File System Access API. Validate first on an
Apple silicon Mac. Before disabling networking, install Chrome and Node.js 24 LTS,
and prepare Python 3 with `jsonschema` for independent export verification.

Run these commands from the `archi/` source package to test and package the MVP.

```sh
npm ci
npm test
npm run test:web
npm run package:local
```

Extract `dist/archi-local-0.1.0.tar.gz` into a separate directory. Run
`node server.mjs` there and open its launch URL. The archive includes the runtime
dependencies, browser assets, MCP adapter and reference client, format guide, schema,
and example plans. Start it with Node.js 24 and Chrome installed.

Unit and integration tests cover geometry, revisions, document validation, and local API
authorization. Browser automation covers editor flows. Use the actual browser file pickers
and the built local web distribution for the offline acceptance run.

## Run the Editor Offline

1. Disable Wi-Fi, Ethernet, and any other external network link. Leave loopback available.
   Start the built web app and open the launch URL printed by the command in Chrome.

   ```sh
   npm run serve:local
   ```

   The URL uses `127.0.0.1`. The app and its bundled assets load without an account or
   an internet connection.
2. Sketch a rough four-wall rectangle using the right-angle drawing aid. Edit its inside
   sides to 4,000 × 5,000 mm and place one door, one window, and two pieces of furniture.
   Use the [reference room](contracts/reference-room.archi-plan.json) for the final
   geometry. The editor displays units and the selected wall's inside dimension.
3. Save `reference.archi` to a local folder. Close and reopen it. The saved plan has
   the same level, elements, positions, units, and dimensions.
4. Open 3D and orbit and zoom. Verify all eight elements, including the door and window
   cutouts. Return to 2D and edit a dimension, then return to 3D before saving. The first
   preview shows the changed geometry. Repeat with a diagonal wall and rotated furniture
   to check axes and rounding.
5. Try a failed local write and open a malformed project file. Confirm that the editor
   preserves the open plan and previous valid save. A cancelled file picker preserves
   the current project. Check Save, Discard, and Cancel in the editor's Close Project action,
   and the browser confirmation for navigating away from a dirty editor after interaction.
6. Record the timings and first-time user outcomes defined in the
   [specification](spec.md) and [implementation plan](plan.md).

## Validate the Room Survey

1. Start with a 3,900 × 4,900 mm inside rectangle. Record the north wall's 3,900 mm as
   measured. Edit the south dimension to 4,000 mm while fixing the southwest corner.
   The east side follows the moving southeast corner and both right angles stay locked.
   The preview lists the north dimension changing to 4,000 mm. Cancel and compare the
   original snapshot. Repeat and accept, then verify the north measurement is marked
   for recheck. Undo the whole edit in one action.
2. Repeat that south-side edit with the southeast corner fixed. Check that the selected
   corner keeps its exact coordinates and the west side follows the moving southwest
   corner. Complete the reference rectangle by editing its depth with a fixed corner.
   Check the four right angles and both pairs of inside dimensions after save and reopen.
3. Draw the [six-sided survey room](contracts/survey-room.archi-plan.json). Place the
   angled partition with its start attached to the south wall's left face, 1,500 mm from
   its end. Check that the start resolves to `(3500, 0)`. Change the south wall thickness
   from 180 to 260 mm, then increase the partition thickness from 90 to 120 mm. The
   inside corners and attachment point remain fixed and both partition edges remain
   flush to the wall in SVG and 3D. Reopen to check the stored host face, reference end,
   distance, thicknesses, right-angle flags, and measurement status.
4. With a freestanding host, place a partition on its right face, then move the host
   and change its thickness. The join moves with the face and retains its distance from
   the same face endpoint. Shorten the host past the allowed attachment position. The
   editor states the conflict, and the previous revision, geometry, and undo stack remain
   intact. Repeat with an edit that would invalidate an opening near a corner.
5. Produce a dimension preview that requires confirmation, then change the project in
   another valid command before confirming. The stale confirmation is rejected. Compare
   2D and 3D at the resulting revision and read the same geometry through MCP.

## Run MCP Offline

1. Keep the project open and external networking disabled. In **Local MCP**, choose
   **Read only** or **Read and move doors**, then select **Create grant**. Copy the
   launch configuration into a compatible local host, or run the reference client
   with the grant descriptor from that configuration.

   ```sh
   npm run verify:mcp -- --grant-file "/absolute/path/from/archi/grant.json"
   npm run verify:mcp -- --grant-file "/absolute/path/from/archi/grant.json" --door-id door-entry --offset-mm 1200
   ```

2. Discover both tools and run `archi_get_plan`. Verify that the result includes valid
   unsaved edits. Use the returned revision and door ID to call `archi_move_door` at a
   different valid offset, such as 1,200 mm for the reference door. Both views show the
   new position and the editor's undo entry identifies the edit as MCP.
3. Undo, then read the plan again. The original door position is restored and the revision
   increased. Repeat the move, save, reopen, and create a fresh grant. The accepted move
   is visible in both views and in a new read.
4. Try an obsolete revision, an out-of-wall offset, and a move under a read-only grant.
   Check the [MCP contract](contracts/mcp.md) for the corresponding errors. Compare the
   before and after snapshot and confirm the failed call created no undo entry.
5. Open a non-physical draft. Check that the read reports `unresolved-draft` and returns
   the last validated plan. A read-write grant receives `DRAFT_UNRESOLVED` on a move.
   Resolve or discard the draft, then read the current revision and verify that a move succeeds.
6. Revoke a grant, replace the open project, and disconnect the client in separate checks.
   Revoked or replaced grants cannot access the plan. The editor stays usable after
   disconnect. Stop the local service and verify that the helper reports it unavailable.
   During the offline run, inspect the service and adapter sockets with
   `lsof -nP -a -p <pid> -i` and the editor requests in Chrome's Network panel. The
   listener binds only to `127.0.0.1`, and every Archi request stays on loopback.
   Verify that editor API requests without a browser session and browser writes from
   a different origin are rejected without changing the plan.

## Verify the Open Export

Select **Export plan** and choose a local destination such as
`reference.archi-plan.json` while offline. After
moving the door without saving, confirm the export reflects the new position. Verify
that exporting to a read-only destination preserves the project and any previous export.
Open a non-physical draft and check that **Export plan** asks you to resolve or
discard it without opening the picker. Verify that export is available again after
the draft is resolved or discarded.

The following command validates both example plans. For release validation, add the
actual exported files after the schema argument. Run from the `archi/` package
directory in the prepared Python environment.

```sh
python3 - specs/001-local-floor-planning/contracts/archi-plan-v1.schema.json \
  specs/001-local-floor-planning/contracts/reference-room.archi-plan.json \
  specs/001-local-floor-planning/contracts/survey-room.archi-plan.json <<'PY'
import json
from pathlib import Path
import sys

from jsonschema import Draft202012Validator

schema = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
for path in sys.argv[2:]:
    plan = json.loads(Path(path).read_text(encoding="utf-8"))
    validator.validate(plan)
    print(Path(path).name, plan["unit"], plan["project"]["level"]["name"])
PY
```

Compare the units, eight elements, host links, coordinates, dimensions, and orientation
against the editor and [format contract](contracts/archi-plan-v1.md) using an independent
reader. Schema validation covers shape. The release comparison also covers hosting and
geometry. Recover the inside lengths from corner coordinates and verify angle flags and
measurement records. For the survey fixture, confirm the ordered six-side lengths and
derive the attachment position from its selected face and reference end. Include the
unsaved door move and a diagonal wall case in the release comparison.
