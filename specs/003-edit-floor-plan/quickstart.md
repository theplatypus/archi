# Quickstart: Verify Floor Plan Editing

## Prerequisites

Use Node.js 24 LTS, desktop Chrome with WebGL 2 and native file pickers, and Python
with `jsonschema` for the independent exchange check. Install dependencies before
isolating external networking. Once implementation is available, run from the
Archi package directory:

```sh
npm run typecheck
npm test
npm run test:web
npm run package:local
```

Extract the archive into a separate directory and run `node server.mjs`.
Open the printed loopback URL in desktop Chrome. Keep loopback available while
blocking external network access. Use temporary copies of the reference projects
and real file pickers for release acceptance. See the [editor contract](contracts/editor.md)
and [interop contract](contracts/interop.md) for wire and storage expectations.

## Delete and Continue Editing

1. Open a copy of the reference rectangle with a door. Delete the door, then
   compare the solid host at the old cut in 2D and 3D. Undo and check its ID, host
   and opening position are restored.
2. Select a wall hosting a door and supporting an attached partition. Compare
   the impact review with the known opening, attachment, readings and locks.
   Cancel once and compare the revision and undo state. Confirm on the next try.
   The opening is removed and the surviving partition stays at its last resolved
   endpoints. The survey measurements disappear if the perimeter opens. The
   surviving walls keep the same reference positions and thickness direction.
3. Save, reopen and edit the open boundary. Reconnect its boundary fragments
   explicitly and check closed survey measurements can be entered again.
   Separately, complete two segments of an initial layout, cancel an unfinished
   third, then delete a completed wall. Delete the last remaining wall and
   verify that a new wall can be drawn.

## Split One or Both Hosts

1. Prepare a 4,000 × 5,000 mm rectangle with a single door on the south wall.
   Place its near jamb 2,400 mm from the west end and use a 900 mm opening.
   Draw a partition from (2,000, 0) to (2,000, 5,000). The two hosts become four
   selectable segments, and the other two perimeter walls remain. The door
   stays in place on the new downstream south segment at offset 400 mm. Undo
   once and compare the restored IDs, host links and measurements.
2. Repeat against just one host with a free opposite end. Then join at an existing
   endpoint and check that no additional segment is created there. Include a
   connection at the split station and a connection elsewhere on the host. Both
   keep their physical positions, and the former joins the shared junction.
3. Try a join inside the door span and a station outside it whose complete cap
   still intersects the cut. Neither may change the plan. Try splitting a locked
   side, then unlock and retry. Include a diagonal host with a fractional rebased
   station and compare the old and new world jambs and attachment positions.

## Endpoint Drag and Undo

1. Hover over the end of a wall. Move away and verify the hover indicator clears.
   Drag near a host endpoint, then near its interior, and inspect the target and
   the affected-wall preview. Release on an interior candidate and check the same
   target was committed and split. Undo once.
2. Drag near a host with snapping enabled and hold the pointer still. Press
   **S** to toggle snapping off, on, then off again. The target disappears and
   returns as the setting changes. Release at a valid free location and verify no new junction
   connection was created. Drag a pre-existing shared junction and verify that
   its incident walls remain joined even with snapping disabled.
3. Cancel a drag with Escape and repeat with pointer cancellation. Release an
   invalid candidate and check the explanation. Introduce a revision change
   before release and verify the old target is not committed. All rejected or
   cancelled cases preserve the accepted geometry and undo history. Include one
   closed-contour move requiring existing lock compensation review.

## Offline Interoperability and Acceptance

- For one accepted deletion, split and endpoint move, compare 2D, 3D, reopened
  native save, v2 export and authorized MCP v2 read at the same revision. Include
  an unsaved edit in the external preview. Recover the units, wall profiles,
  junctions, openings, attachment contacts and positions independently from the
  exported document using the published v2 schema and field guide.
- Open supported native v1 and v2 fixtures, including a non-physical draft with
  locks. Save and reopen in v3. Confirm equivalent geometry and intent, session
  state excluded from exchange exports, and existing draft-time write and export
  blocks. A valid open boundary must still be exportable and readable.
- Use the local stdio reference client and an editor-issued grant. Call
  `archi_get_plan` first with `{}` against a legacy-compatible fixture, then with
  `{ "planVersion": 2 }` after a topology edit. Check the advertised schemas and
  the `PLAN_VERSION_REQUIRED` result for a v1 request against a v2-only graph.
  Call `archi_move_door` with the surviving door ID and a valid offset relative
  to its new host. Verify visible one-step undo and reject an obsolete revision
  and a deleted door ID. Revoke the grant after the run.
- Record SC-001 and SC-003 with at least five first-time participants. Measure
  independent completion of deletion within 30 seconds and of both drag modes
  within 60 seconds. Each criterion requires at least 80% success. Record actual
  participant outcomes separately from automated coverage. Record warmed render
  timings on a 100-element plan and compare them with the plan targets.
