# Research: Draw and Reshape a Floor Plan

**Date**: 2026-12-23 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Package versions were read from the npm registry on 2026-12-23. "Measured" means tried on the project
owner's computer that day, with throwaway code based on the mockup's geometry.

## 1. How the plan is modelled

**Decision**: One graph of corners and straight walls. A corner can be attached along a wall, and that
wall stays whole. Rooms, areas, wall outlines and sizes are computed from the graph and never stored,
except for room names.

**Rationale**: Dragging a wall then means moving two corners along their neighbours' directions, which
is direct geometry. The mockup proves that it gives the wanted feel.

**Alternatives considered**:
- *Constraint solver*: this is what turned ordinary edits into locked angles in the first iteration.
- *Rooms as polygons that share edges*: every shared wall has to be kept in sync, and open walls don't fit.
- *Cutting the host wall at each partition*: outside sizes would be cut up, and one wall would become many.

## 2. How the plan changes

**Decision**: Three layers shared by the editor and MCP: a registry of commands with input schemas, a session
that runs them as transactions, and the plan. The session owns undo, dry runs, revisions and the origin of
each edit. See [contracts/commands.md](contracts/commands.md) and [contracts/session.md](contracts/session.md).

**Rationale**: The project owner wants the interface and MCP to work on the same layer. If undo and previews
lived in the editor, an agent would bypass them, and moving them later would mean rewriting the editor. It
also makes the editor simpler: a preview is a dry run, and a release is a transaction.

**Measured**: Zod 4.6 turns a command's schema into the JSON Schema that MCP needs, and refuses unknown
inputs such as an unexpected `locked`. Checking the inputs of one command takes 0.17 microseconds, so it
costs nothing during a drag.

**Alternatives considered**:
- *Plain functions now, registry with MCP later*: the first version of this plan. The editor would have grown
  its own way in, and its own undo.
- *Undo by reversing each command*: more code and more ways to be wrong, to save memory that a plan of this
  size doesn't need. The history keeps whole plans.
- *Changing objects in place*: makes cancelling a drag fragile.
- *Merging simultaneous edits*: one user and one agent don't need it. An outdated edit is refused instead.

**Limit**: "constraints" in the model means the user's locks and the rules for a possible plan. Relationships
between walls, such as "stay parallel", aren't stored (principle VII).

## 3. Stopping at impossible positions

**Decision**: Each preview starts from the plan as it was when the drag began. If the wanted position is
refused, search by halves between the last accepted position and the wanted one.

**Rationale**: Starting from the original plan means no error builds up during a drag, and the plan
recovers by itself when the pointer comes back.

**Measured** with 50 walls and 47 rooms: 3.2 ms for an accepted move (4.5 ms at worst), 7.2 ms for a
refused move with ten tries (8.8 ms at worst). The target is 50 ms (SC-005), so there is room for drawing.

**Measured in the editor** on 2026-12-23, in Chrome with 50 walls and 47 rooms, from the pointer event to the frame
that shows it: 95% of movements within 24 ms, all within 46 ms over two runs. `tests/e2e/speed.spec.ts` repeats this.

## 4. Walls that would overlap

**Decision**: Compare the real outlines of walls, corners included, and refuse any overlap over 1 mm.
Skip pairs that share a corner and pairs where one is attached to the other. Two walls that share a
corner are refused when the angle between them is under 5°.

**Rationale**: The mockup only compared centre lines, so walls could overlap by their thickness (FR-012).

**Measured**: recesses of 8 to 300 cm in both directions were never wrongly refused. A 30 cm wall whose
middle is 14 cm from another wall's face is refused, and at 16 cm it is accepted.

## 5. Keeping a room's name

**Decision**: After each edit, match old rooms to new rooms by the wall faces that still have the same two
ends, then by the length of wall faces they share. If they share none, use a point stored inside the old room.
Rooms without a name are matched too, so that a name doesn't go next door.

**Rationale**: The mockup only uses the point. **Measured**: after moving a partition by 500 cm, the name
jumped to the neighbouring room, which breaks FR-027. Matching by wall faces found the right room.
**Measured** again while building it: with shared length alone, a random test found two rooms along one long wall
that traded names after a large move. Faces with the same two ends can only belong to the same room.

**Alternatives considered**: storing the list of walls of each room, which goes wrong when a wall is
split or removed.

## 6. Units and precision

**Decision**: The model uses millimetres, as ordinary decimal numbers that are never rounded when saved.
Drags land on whole centimetres. The screen shows centimetres.

**Rationale**: FR-023 needs millimetres, and angled walls need fractions. JSON writes and reads these
numbers exactly, so a reopened plan is identical, not just within 0.1 mm.

**Alternatives considered**: whole millimetres only, which would slowly bend angled walls.

## 7. Drawing on screen

**Decision**: SVG drawn by React. The plan is scaled by one transform. Sizes, handles and labels are
drawn in screen pixels so that they stay readable at any zoom.

**Rationale**: Every wall, size and handle is an element that can be clicked, styled and tested. Fifty
walls are a few hundred elements, well within reach.

**Alternatives considered**: *Canvas* or *WebGL*, which need hand-made hit testing and accessibility for
a speed this feature doesn't need. 3D comes later, with Three.js.

## 8. Interface components

**Decision**: React 19.3 with Radix 1.9 for the project menu, toggles, slider and field popover. Plain CSS
with the mockup's colours as variables. A small store of our own.

**Rationale**: Radix brings keyboard and screen reader behaviour without a look of its own, so Archi
keeps its identity (principle I).

**Alternatives considered**: a ready-made component library, which would make Archi look like others, or
a state library, which isn't needed for one store.

## 9. Saving to a file

**Decision**: Use the browser's file access where it exists (Chrome and Edge): Save writes to the same
file again. Elsewhere (Safari and Firefox), Save downloads a new copy and Open uses the usual file
chooser. Chrome and Edge are the supported browsers for this feature.

**Rationale**: [caniuse](https://caniuse.com/mdn-api_window_showsavefilepicker) lists Chrome and Edge from
version 86, and no version of Safari or Firefox. According to
[MDN](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable), a write goes
to a temporary file that replaces the original when it is closed, so a failed save leaves the
original alone (FR-036). Browsers don't formally promise that this is atomic, so a failed write is one
of the tests.

**Limit**: with a download, Archi can't know whether the file was really kept. It marks the plan as
saved once the download starts.

**Alternatives considered**: a small local server that writes files. It works in every browser, but has to
be installed and running. It will be worth it with MCP.

## 10. Installing and working offline

**Decision**: The build produces one HTML file that opens with a double click, like the mockup, using
`vite-plugin-singlefile` 2.3.

**Rationale**: Nothing to install, no server and nothing to download later (principle VI).
**Measured**: opened from disk, Chrome 159 and Edge 159 treat the page as secure and offer file access.

**Confirmed** by the project owner on 2026-12-23 (task T007): from a page opened with a double click, both
Chrome and Edge open the save window, write the file, and write to the same file again. No fallback is needed.

**Alternatives considered**: an installable web app, which needs a hosted address first, or a desktop
wrapper such as Electron or Tauri, which is a lot of weight for this feature.

## 11. Reading files safely

**Decision**: Check the format name and version first, then the shape of the data with Zod 4, then the
plan's own rules (FR-012). Any failure gives a message and changes nothing. Zod also describes the inputs of the
commands (section 2).

**Rationale**: Three separate messages (not an Archi project, unsupported version, damaged) are what FR-034
asks for.

## 12. Tools and tests

**Decision**: TypeScript 7.1, Vite 8.4, Vitest 5.1, fast-check 5 for random edits, Playwright 1.66 for real
pointer gestures in Chrome and Edge, and Oxlint 1.99 with its type-aware rules. Node 24, npm.

**Rationale**: `typescript-eslint` 8.77 only accepts TypeScript below 6.1, so ESLint would force an older
TypeScript. [Oxlint's type-aware rules](https://oxc.rs/docs/guide/usage/linter/type-aware.html) follow
TypeScript 7.

**No shortcuts around the session**: a lint rule lets the interface import only the public entry of the core.
**Measured**: Oxlint 1.99 refuses an import of a command from the interface and accepts the public entry.

**File windows in tests**: Playwright can't click the system's save window. The tests replace only that
window with a real file handle in the browser's private storage, so reading, writing and
failures are still exercised. The real window is checked by hand with [quickstart.md](quickstart.md).
