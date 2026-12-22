# Quickstart: Validate Explicit Degrees of Freedom

## Setup

Prepare Node.js 24 LTS and desktop Chrome with WebGL 2, then run these commands from
the `archi/` package directory after implementation.

```sh
npm ci
npm run typecheck
npm test
npm run test:web
npm run build
npm run serve:local
```

Open the launch URL in Chrome. For acceptance, block external network requests while
keeping loopback available. Use the existing [MVP offline validation guide](../001-local-floor-planning/quickstart.md)
for browser file permissions and MCP setup. The project fixture dimensions below are
inside-face measurements from the same model displayed in the editor.

## Verify One Compensation and Padlocks

1. Open the [reference room](../001-local-floor-planning/contracts/reference-room.archi-plan.json)
   as a local project fixture. Use a 4,000 × 5,000 mm rectangle with corners
   A `(0,0)`, B `(4000,0)`, C `(4000,5000)`, D `(0,5000)`. Lock all four angles and the
   west dimension DA at 5,000 mm. Confirm visible and accessible padlocks when deselected.
2. Edit AB to 4,200 mm with A fixed. The opposite side grows to 4,200 mm, with the
   height and all four angles preserved. If the opposite dimension has a previously
   recorded reading, review it and verify its recheck state after acceptance. Undo
   the change. Drag C to `(4200,5000)` with A shown as the reference. Confirm the same
   width compensation and preserved lock values.
3. Try to edit the locked west dimension directly. Follow the unlock prompt, or cancel
   and confirm the saved state is preserved. Save and reopen to verify both lock types
   and the drawing's padlocks.

## Verify Multiple Choices and Ordering

Use an orthogonal U with vertices in CCW order A `(0,0)`, B `(8000,0)`,
C `(8000,5000)`, D `(6000,5000)`, E `(6000,2000)`, F `(2000,2000)`,
G `(2000,5000)`, H `(0,5000)`. Lock the angles and vertical lengths. Edit AB to
8,500 mm with A fixed. Verify these physical proposals and their order.

| Order | Free dimension | Distance | Witness |
|-------|----------------|----------|---------|
| 1 | CD | 4 | 2,000 → 2,500 mm |
| 2 | GH | 4 | 2,000 → 2,500 mm |
| 3 | EF | 8 | 4,000 → 4,500 mm |

Switch between previews, check all locks, then accept the farther choice. Undo to
restore the original outline and repeat with Cancel. For a direct shape-edit check, use
triangle A `(0,0)`, B `(4000,0)`, C `(0,3000)`. Lock AC and drag B to `(4200,0)`.
A is the reference under the contour-order tie rule. One result keeps angle A at 90°
and lengthens BC. Another keeps BC at 5,000 mm and adjusts angle A. Verify that both
preserve AC and A's position. Introduce a new edit or lock change after opening a
proposal and verify the previous choice cannot apply.

## Verify Non-Physical Draft and Deferred Repair

1. Use the CCW L outline A `(0,0)`, B `(4000,0)`, C `(4000,2000)`,
   D `(2000,2000)`, E `(2000,5000)`, F `(0,5000)`. Lock every angle, the vertical
   sides BC, DE, FA, and lengths AB and EF. Verify the notch at D reads 270°.
2. Edit CD from 2,000 to 5,000 mm with C fixed. With AB and EF locked, horizontal
   closure requires CD to be near 2,000 mm. Verify that Archi offers draft mode.
   Opt in and confirm D tentatively moves to `(-1000,2000)`. The outline crosses FA.
   The 2D layer shows the draft and conflicts. The 3D view labels the last validated
   version. A standard export prompts for resolution or discard.
3. Save and reopen the project offline. Verify the draft, its current edit target,
   and working locks. Release AB. A valid resolution should be offered within
   two seconds. One exact witness is A `(-3000,0)`, B `(4000,0)`, C `(4000,2000)`,
   D `(-1000,2000)`, E `(-1000,5000)`, F `(-3000,5000)`.
   Cancel the first review and compare the retained draft, then accept the repair
   and verify both views. Undo restores the unresolved draft. Discard restores
   the original validated plan and entry locks.
4. Repeat with an intentionally capped solve and verify that the UI reports an
   inconclusive result, keeps the current revision, and requires a review before
   applying any verified preview. For a simple certified contradiction independent
   of orthogonal closure, use a 3–4–5 triangle, lock lengths 3,000 and 5,000 mm, and
   request 8,500 mm for the third side. The upper path bound rules out the target.

## Verify Compatibility and Release Behavior

- Open a legacy `.archi` v1 fixture with convex and reflex right-angle flags and
  recorded readings. Verify the 90° and 270° locks, unchanged corner coordinates, and
  unlocked recorded readings. Save in v2 and reopen. Validate unknown-version and
  malformed-file rejection without replacing the open project.
- Run a case where moving an outline makes a partition or opening temporarily invalid.
  Check the conflict markers, then accept only a repair that passes normal geometry
  validation. Export the resolved plan and validate it with the v1 independent reader.
- When the MVP MCP tools are available, verify the local read reports the draft mode,
  a draft-time write is rejected, and an authorized door move and editor undo succeed
  after resolution. Verify the planned response in the [interop contract](contracts/project-interop.md).
- Record the time from unlocking to the visible repair offer over 30 warmed runs on
  the recovery fixture and record p95 for fixtures up to 12 sides. Use the same
  acceptance instructions with five first-time users and record the result for SC-004.
