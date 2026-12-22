# Feature Specification: Quantities and Exports

**Feature Branch**: `018-quantities-and-exports`

**Created**: 2026-12-13

**Status**: Draft

**Input**: Derive an open bill of quantities from the plan, with optional local prices and
CSV export, and add GLB, scaled SVG and PDF, print and PNG snapshot exports. Elaborates the
`quantities` and `export-interop` (3D, 2D and snapshot exports) capabilities of OpenSpec
change `mcp-first-plan-editor`, and extends the JSON export of 001 and the 3D view of 012.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review the bill of quantities for my plan (Priority: P1)

As someone preparing renovation work, I want to open a list of the floor areas, paintable
wall areas, ceilings, perimeters, openings, items and materials in my plan, grouped by
level and room, so I know how much to buy without measuring every surface by hand. When I
select a line, I want to see which elements it counts.

**Why this priority**: Quantities turn a drawn plan into a shopping and work list. Without
them, users must re-measure the plan or estimate surfaces manually.

**Independent Test**: Open a reference room of 400 × 500 cm inside, 250 cm high, with one
90 × 210 cm door and one 90 × 120 cm casement window. Open Quantities from the left menu,
read the floor, wall face, ceiling, perimeter and opening lines, select the window line,
then change the door width and check that the affected lines update.

**Acceptance Scenarios**:

1. **Given** a 400 × 250 cm wall face that hosts a 90 × 210 cm door, **When** I open
   Quantities, **Then** that face is reported with a paintable area of 8.11 m², which is
   its 10.00 m² gross area less the 1.89 m² door opening.
2. **Given** a closed 400 × 500 cm inside room with a flat ceiling, **When** I read its
   group, **Then** it shows a floor area of 20.00 m², a ceiling area of 20.00 m² and an
   inside perimeter of 18.00 m, consistent with the room label of 009.
3. **Given** a plan with two levels and several rooms, **When** I open Quantities,
   **Then** the lines are grouped by level, then by room, then by category (floors, wall
   faces, ceilings, perimeters, openings, items, materials, networks, outdoor), and each
   level and the project show totals.
4. **Given** the "Casement window 90 × 120" line, **When** I select it, **Then** every
   matching window is highlighted in the current 2D or 3D view, and the project revision
   and undo history are unchanged.
5. **Given** an open Quantities panel, **When** I make, undo or redo any accepted edit,
   including one made by an MCP client, **Then** the affected lines update without a
   save or a manual refresh.
6. **Given** a floor covered with 60 × 60 cm tiles over 10.00 m² and a waste percentage of
   10%, **When** I read the materials lines, **Then** the tile line shows 10.00 m² and
   31 tiles, and changing the waste percentage to 15% updates the count to 32 tiles as one
   undoable edit.

---

### User Story 2 - Export a scaled plan to SVG or PDF and print it (Priority: P1)

As someone who needs a paper plan for a contractor or a permit file, I want to export each
level at a chosen scale with its dimensions, room labels, annotations and a title block,
and print it at true scale.

**Why this priority**: A to-scale paper plan is the most common deliverable of a home
plan, and it must be measurable with a ruler.

**Independent Test**: Export the ground floor of a reference plan to PDF at 1:50 on A3,
print it at 100%, and measure a 400 cm wall with a ruler. Export the same level to SVG and
measure the same wall in an independent vector editor.

**Acceptance Scenarios**:

1. **Given** a ground floor with a 400 cm wall, **When** I export it to PDF at 1:50 on A3,
   **Then** the wall measures 80 mm on the printed page, and the page shows the visible
   dimensions, room names and areas, annotations and a title block.
2. **Given** the same layout, **When** I export to SVG, **Then** the SVG page size is
   declared in millimetres and the wall measures 80 mm in an independent vector editor.
3. **Given** the dimensions layer is hidden in the right view menu, **When** I export,
   **Then** the output omits the dimension chains and keeps the other visible layers.
4. **Given** a three-level project, **When** I export to PDF and select all levels,
   **Then** I get one page per level in level order, each with its own title block naming
   the level and scale.
5. **Given** a plan that does not fit the chosen sheet at the chosen scale, **When** I
   preview the layout, **Then** the editor states that it does not fit and offers the
   largest preset scale or the smallest sheet that fits. Nothing is exported until I
   choose.
6. **Given** the print control in the right view menu, **When** I print the ground floor
   at 1:100 on A4, **Then** the print preview uses the same layout as the PDF export, and
   printing at 100% keeps the scale.

---

### User Story 3 - Price the quantities and export them as CSV (Priority: P2)

As someone comparing supplier quotes, I want to enter my own unit prices, see line totals
and a grand total, and export the list to a spreadsheet.

**Why this priority**: Prices are personal and local. Letting users enter them avoids any
dependency on retailer catalogs while still producing a budget.

**Independent Test**: Set a price of 25 per m² on oak parquet covering 32 m², check the
line and grand totals, export the CSV, open it in an independent spreadsheet tool, and
undo the price change.

**Acceptance Scenarios**:

1. **Given** oak parquet covering 32.00 m², **When** I set a unit price of 25 per m² on
   that material, **Then** the parquet line shows a total of 800.00, and the grand total
   includes it.
2. **Given** a price set per material and a different price set on one room's line of that
   material, **When** I read the totals, **Then** the room line uses its own price and the
   other lines use the material price.
3. **Given** a chosen currency label, **When** I read the panel or the CSV, **Then** every
   total carries that label, and no price or exchange rate is fetched from any service.
4. **Given** a priced bill, **When** I export it to CSV, **Then** an independent
   spreadsheet tool reads one row per line with level, room, category, description,
   quantity, unit, unit price, currency and total, and the totals match the panel.
5. **Given** an accepted price change, **When** I undo once, **Then** the previous price
   and totals return.

---

### User Story 4 - Export the 3D model to GLB (Priority: P2)

As someone who wants to reuse my design in another 3D tool, I want to export the visible
3D model as a single GLB file at real scale, organized by level and element kind.

**Why this priority**: An open 3D format lets users present, render or extend the design
in other tools, which keeps the project portable.

**Independent Test**: Export a two-level reference plan with walls, openings, items and
materials to GLB, open it in an independent glTF viewer, check the group names, and
measure a 400 cm wall.

**Acceptance Scenarios**:

1. **Given** a two-level plan, **When** I export it to GLB and open it in an independent
   glTF viewer, **Then** walls, openings, floors, items and other visible elements appear
   in named groups per level and element kind, such as "Ground floor / Walls".
2. **Given** a 400 cm wall, **When** I measure it in the viewer, **Then** it is 4.00 m long,
   and the upper level sits at its elevation above the ground floor.
3. **Given** "up to active level" in the right view menu and the furniture layer hidden,
   **When** I export, **Then** the GLB contains only the displayed levels and no furniture.
4. **Given** painted faces and tiled floors, **When** I open the GLB, **Then** each face
   shows its material's appearance.

---

### User Story 5 - Save a snapshot of the current view (Priority: P2)

As someone sharing ideas with family or a contractor, I want to save the current 2D or 3D
view as an image at a resolution I choose.

**Why this priority**: An image is the simplest way to share a view, and it complements
the scaled and 3D exports.

**Independent Test**: In the 3D orbit view, capture a 1920 × 1080 snapshot from the right
view menu, then capture a 2D snapshot of the same level, and open both images.

**Acceptance Scenarios**:

1. **Given** the 3D orbit view, **When** I capture a 1920 × 1080 snapshot, **Then** a
   1920 × 1080 PNG of the current camera view is saved to the file I choose.
2. **Given** a selected element and a hover indicator in the view, **When** I capture a
   snapshot, **Then** the image shows the plan without menus, selection highlights or
   hover indicators, and with the current layer visibility.
3. **Given** a requested aspect ratio that differs from the window, **When** I prepare the
   snapshot, **Then** a frame previews the captured area before I save.

---

### User Story 6 - Let an agent read quantities and obtain exports (Priority: P2)

As someone working with an assistant, I want it to read the same bill of quantities as the
panel, set prices or waste percentages when I ask, and hand me exports, so it can prepare a
budget or a plan sheet for me.

**Why this priority**: The constitution requires that workflows are reachable through MCP.
Quantities are a key input for an agent that plans or checks a project.

**Independent Test**: With networking disabled, grant a local client read access, read the
quantities resource and compare it with the panel. Grant edit access limited to
quantities, set a unit price through `archi_apply`, undo it in the editor, then request
the CSV and a 1:50 SVG of the ground floor through MCP.

**Acceptance Scenarios**:

1. **Given** a client with a read grant, **When** it reads the quantities resource, **Then**
   it receives the same lines, groups and totals as the panel, with explicit units:
   lengths in millimetres and areas in square metres, and the revision they reflect.
2. **Given** a client with an edit grant, **When** it sets a unit price through
   `archi_apply`, **Then** the panel shows the new total, the editor identifies the MCP
   edit, and one undo in the editor restores the previous price.
3. **Given** a client with a read-only grant, **When** it tries to set a waste percentage,
   **Then** the call is rejected with an access-denied error and the project is unchanged.
4. **Given** a client with a read grant, **When** it requests the CSV, a 1:50 SVG or PDF of
   a level, a GLB or the JSON export, **Then** it receives the same content as an editor
   export of the current revision, and no file is written by Archi.
5. **Given** a client that requests a 2D PNG through `archi_snapshot` with no editor tab
   open, **When** the snapshot is rendered, **Then** it returns the image at the requested
   size within the same resolution bounds as the editor.

### Edge Cases

- An empty plan produces an empty bill with zero totals. A 2D export of an empty level
  still produces a page with its title block.
- A level whose outline is not closed has no rooms. Its wall faces, openings and items
  appear under the level's "Outside rooms" group, and no floor or ceiling area is shown
  for the open region.
- An interior door between two rooms is subtracted from the wall face on each side and
  listed in both room groups. Level and project counts include it once.
- A decorative zone (015) that overlaps an opening counts only its area outside the
  opening. A face's own material area excludes the zones placed on it.
- A wall face whose openings cover the whole face reports a net area of 0.00 m². Quantities
  never report a negative area.
- An item whose catalog asset is missing (014) is counted under its stored reference and
  flagged as missing. The GLB contains a placeholder box with the stored dimensions.
- While a non-physical draft is unresolved (002), quantities and exports use the validated
  plan and state that an unresolved draft exists.
- A unit price that is negative or not a number, or a waste percentage outside 0 to 100%,
  is rejected with a reason, and the previous value is kept. A price of 0 is accepted.
- A snapshot resolution beyond 8192 px on either side, or below 64 px, is rejected with the
  allowed range.
- An unwritable destination or a cancelled file dialog reports the outcome and leaves the
  project, its revision and any existing file intact.
- Hiding a layer changes 2D, PDF, SVG, GLB and PNG outputs but never changes quantities.
- With networking disabled, every export, print to a local printer and every quantities
  read completes. Exported SVG and PDF files reference no remote resource.
- An MCP request for a 3D snapshot without a connected editor tab returns
  `VIEW_UNAVAILABLE` and names the 2D snapshot and GLB export as alternatives (007).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST compute, for each room, each level and the project, from the
  current revision including unsaved edits:
  - floor areas, measured to inside faces and net of wall and structure footprints,
    matching the room areas of 009 and 016
  - wall face areas net of openings, per face and per room
  - ceiling areas, equal to the floor area under a flat ceiling and to the true inclined
    surface under a sloped ceiling (016)
  - inside perimeter lengths
  - opening counts by type and size
  - item counts by catalog asset, and parametric shapes by kind and dimensions
  - material quantities by material
  - network symbol counts by type and run lengths by network (019)
- **FR-002**: A wall face's gross area MUST be its length along that face between the
  adjacent junctions multiplied by its height on that face. Its net area MUST subtract
  the width × height of each opening in that face. A face trimmed by a roof MUST use its
  trimmed outline.
- **FR-003**: Material quantities MUST report the covered area of each material across
  faces, floors, ceilings, decorative zones, facades, roof faces and outdoor zones. For
  tiles and boards, they MUST also report a unit count: the covered area increased by the
  material's waste percentage, divided by the area of one unit, rounded up. Each material
  MUST have a waste percentage from 0 to 100%, with a default of 10%.
- **FR-004**: Each room group MUST list the wall faces, openings and items within its
  boundary. An item belongs to the room that contains its centre point. Elements in no
  room, including exterior faces, MUST appear in a per-level "Outside rooms" group. Level
  and project totals MUST count each element once.
- **FR-005**: The Quantities entry in the left menu MUST show the bill grouped by level,
  room and category, with level and project totals. Values MUST use the display units of
  010 and state their unit. Areas MUST be shown to 0.01 m² or the equivalent precision in
  ft².
- **FR-006**: The panel MUST update after every accepted edit, undo or redo, whatever its
  origin. Selecting a line MUST highlight every matching element in the current 2D or 3D
  view. If matching elements are on levels that are not displayed, the panel MUST state
  how many and offer to display those levels. Highlighting and level display MUST NOT
  change the project revision or undo history.
- **FR-007**: Users MUST be able to enter a unit price per material and per line. A line
  price MUST override the material price for that line. Each priced line MUST show its
  total, rounded to two decimals. The grand total MUST be the sum of the displayed line
  totals, and the panel MUST state how many lines have no price. Users MUST be able to
  choose a currency label for the project. No price, rate or currency conversion MUST be
  fetched from a remote service.
- **FR-008**: Waste percentages, unit prices and the currency label MUST be project data.
  Each change MUST be a named command that is validated, undoable as one edit, and
  available through `archi_apply`. They MUST be saved and restored when the project
  reopens. Quantities themselves are derived and MUST NOT be stored.
- **FR-009**: Users MUST be able to export the bill as a UTF-8 CSV file with one row per
  line and the columns level, room, category, description, quantity, unit, unit price,
  currency and total. Numbers MUST use a decimal point and no thousands separator,
  whatever the interface language. Text labels MUST follow the interface language (020).
  The CSV columns MUST be documented.
- **FR-010**: Users MUST be able to export the visible 3D model to a single GLB file. It
  MUST be at real scale in metres and follow glTF conventions for units and the up axis.
  It MUST place each level at its elevation and contain named groups per level and
  element kind. Project-level elements such as roofs MUST be in their own group. Each
  element MUST be named with its Archi identifier. Materials MUST carry their appearance.
  Level and layer visibility from the right view menu MUST decide what is included. The
  export MUST include the attribution of every included catalog asset.
- **FR-011**: Users MUST be able to export one or more levels to SVG and to PDF at a
  preset scale (1:20, 1:25, 1:50, 1:100, 1:200) or a custom 1:N scale. They MUST also
  choose the sheet (A4, A3, A2, A1, US Letter, US Tabloid) and the orientation. A length
  L on the plan MUST measure L ÷ N on the page. The SVG page size MUST be declared in
  millimetres. A PDF MUST contain one page per selected level and embed its fonts. An SVG
  export MUST produce one file per level.
- **FR-012**: Each 2D export page MUST include the layers visible in the right view menu,
  such as dimension chains, room names and areas, annotations, furniture, openings,
  networks and outdoor elements. Each page MUST include a title block with the project
  name, level name, scale, sheet, date and length unit, plus a scale bar and the north
  indicator. When network layers are visible, the page MUST include a legend of the
  network symbols used. Text MUST remain text in SVG.
- **FR-013**: The layout preview MUST state when the selected level does not fit the
  sheet at the chosen scale, and offer the largest preset scale or smallest sheet that
  fits. When the 2D plan is shown, the print control of the right view menu (012) MUST
  offer the same layout as the PDF export. Printing at 100% MUST preserve the scale.
- **FR-014**: Users MUST be able to capture the current 2D, 3D orbit, walk-through or
  orthographic view as a PNG. They MUST choose a preset (1280 × 720, 1920 × 1080,
  3840 × 2160) or a custom size from 64 to 8192 px per side. The image MUST keep the
  current camera and layer visibility, preview the captured frame when the aspect ratio
  differs, and exclude menus, selection highlights and hover indicators.
- **FR-015**: The JSON export of 001 MUST remain available and keep its documented
  content. All exports MUST reflect the current revision including unsaved edits. They
  MUST NOT change the project, its revision or its undo history. A failed export MUST
  leave the project and any existing file at the destination intact.
- **FR-016**: The MCP server MUST expose the bill of quantities as a read-only resource
  and through the quantities read tool (007). Both MUST return the same lines, groups and
  totals as the panel, with explicit units (millimetres for lengths, square metres for
  areas) and the revision they reflect. Subscribed clients MUST be notified when the
  bill changes.
- **FR-017**: An MCP client with a read grant MUST be able to request the CSV, SVG, PDF,
  GLB and JSON exports with the same options as the editor, and receive their content in
  the result. Archi MUST NOT write export files on an MCP client's request. Level and
  layer visibility MUST default to the project's last-used view options and MAY be set
  in the request. `archi_snapshot` MUST accept the same PNG size bounds as FR-014.
- **FR-018**: Quantities, the panel, every export and print MUST work offline in local
  mode, without an account or a remote service. Exported files MUST NOT reference remote
  resources.

### Key Entities *(include if feature involves data)*

- **Bill of quantities**: The derived list of quantity lines for a revision, grouped by
  level, room and category, with level, project and price totals.
- **Quantity line**: One measured or counted quantity with a description, value, unit,
  scope (room, outside rooms, level or project) and the elements it covers.
- **Quantities settings**: Project data holding the waste percentage per material, unit
  prices per material and per line, and the currency label.
- **2D export layout**: The levels, scale, sheet, orientation and visible layers used for
  an SVG, PDF or print output, with its title block.
- **3D export**: A GLB file of the visible model in metres, grouped by level and element
  kind, with materials and asset attribution.
- **Snapshot**: A PNG image of the current view at a chosen resolution.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the reference room (400 × 500 cm inside, 250 cm high, one 90 × 210 cm
  door, one 90 × 120 cm window), the panel, the CSV and the MCP quantities resource all
  report a floor area of 20.00 m², a ceiling area of 20.00 m², a perimeter of 18.00 m, and
  8.11 m² for the 400 cm face that hosts the door.
- **SC-002**: For a reference two-level house, 100% of quantity lines agree with values
  calculated by hand to within 0.01 m² for areas, 1 mm for lengths and exactly for counts,
  including 31 tiles for 10.00 m² of 60 × 60 cm tiles at 10% waste.
- **SC-003**: A 400 cm wall exported at 1:50 measures 80.0 mm in an independent vector
  editor (SVG) and 80 mm ± 0.5 mm on an A3 sheet printed at 100% from the PDF.
- **SC-004**: An independent glTF viewer opens the reference GLB. It shows 100% of the
  visible walls, openings and items in groups named per level and element kind, and a
  400 cm wall measures 4.00 m ± 1 mm.
- **SC-005**: A 1920 × 1080 snapshot request produces a PNG of exactly 1920 × 1080 px in
  both the 2D and the 3D views.
- **SC-006**: Setting 25 per m² on 32.00 m² of oak parquet shows 800.00 on the line, and
  the grand total equals the sum of the line totals in both the panel and the CSV.
- **SC-007**: After each accepted edit on the reference house, the panel shows the updated
  values within 1 second.
- **SC-008**: In a usability check with at least five first-time users, at least 4 find the
  paintable wall area of a named room and export a 1:50 PDF of the ground floor, each within
  2 minutes and without assistance.
- **SC-009**: With networking disabled, the reference workflow completes every export
  (JSON, CSV, GLB, SVG, PDF, PNG). The MCP check records one accepted quantities read that
  matches the panel line for line, one undoable price edit, and one rejected write with
  zero project changes.

## Assumptions

- Quantities are estimates for planning. They do not model cutting layouts, joint
  widths, paint coverage per litre or regional measurement standards. The waste
  percentage is the user's way to account for cuts and patterns.
- Opening deductions use the opening's nominal width and height, as entered in 011.
- Prices are entered by the user in a single currency per project. Retailer-priced
  estimates are out of scope, as stated in the OpenSpec proposal.
- Export controls live in the top-bar project menu. Snapshot and print controls live in
  the right view menu (012).
- The JSON export of 001 and the project format v3 of 007 and 013 are separate. This
  feature does not change either format, apart from storing the quantities settings that
  format v3 already provides for.
- Agents receive export content in MCP results. Writing exports to files stays a user
  action in the editor.
