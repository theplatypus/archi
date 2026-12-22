# Feature Specification: Technical Networks and Outdoor Areas

**Feature Branch**: `019-networks-and-outdoor`

**Created**: 2026-12-13

**Status**: Draft

**Input**: Let users plan electrical, plumbing, heating and kitchen connections as symbols
and runs, and model the plot, garden zones, pools, fences and garden items around the
building. Elaborates the `technical-networks` and `outdoor-and-pool` capabilities of
OpenSpec change `mcp-first-plan-editor`, on top of the walls and attachments of 001 to
003, the rooms of 009, the levels of 013, the catalog of 014 and the materials of 015.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Place network symbols on walls and ceilings (Priority: P1)

As someone planning an electrical or plumbing renovation, I want to place sockets,
switches, light points, a distribution panel, water inlets, drains, radiators and kitchen
connections on the walls and ceilings of my plan, each at the right height, so my
electrician or plumber knows exactly where each point goes.

**Why this priority**: Symbol positions are the core of a network plan and the input for
counts and runs. They are useful on their own, even before any run is drawn.

**Independent Test**: Place a socket at 30 cm on a wall, a switch at 110 cm beside a door,
a ceiling light point and a drain. Check them in 2D and 3D, move the host wall, and undo.

**Acceptance Scenarios**:

1. **Given** a wall, **When** I place a socket on its inside face at an elevation of 30 cm,
   **Then** the socket symbol appears on that face in 2D, and a socket appears 30 cm above
   the finished floor of its level in 3D.
2. **Given** a placed socket, **When** the host wall is moved 20 cm or changes thickness,
   **Then** the socket stays on the same face at the same distance from the face's
   reference end and at the same elevation.
3. **Given** a room, **When** I place a light point on its ceiling, **Then** the symbol
   appears at that position in 2D, and the light point appears at the ceiling height of
   that room in 3D.
4. **Given** a wall symbol, **When** I enter an elevation above the host wall's height minus
   the symbol's height, or below 0, **Then** the edit is rejected with the allowed range and
   the symbol keeps its previous elevation.
5. **Given** a wall that hosts symbols, **When** I delete the wall, **Then** the editor lists
   the symbols and runs that will be removed. Confirming removes them with the wall in one
   edit. One undo restores all of them.
6. **Given** a socket placed where a door opening is, or a door moved over an existing
   socket, **When** the edit is accepted, **Then** both elements are flagged with a
   conflict warning that does not block editing.

---

### User Story 2 - Connect symbols with runs and see their lengths (Priority: P1)

As someone estimating cable and pipe lengths, I want to draw runs between symbols of the
same network, see each run's length, and hide or show each network as a layer.

**Why this priority**: Run lengths are what installers price and buy. Layer control keeps
the plan readable when several networks overlap.

**Independent Test**: Connect a switch at 110 cm to a ceiling light point with a cable run
routed at ceiling height, read the run length, hide the electrical layer from the right
view menu, then show it again.

**Acceptance Scenarios**:

1. **Given** a switch at 110 cm and a ceiling light point in a room with a 250 cm ceiling,
   **When** I connect them with a cable run routed at ceiling height over a 300 cm plan
   path, **Then** the run shows a length of 440 cm: 300 cm along its route plus the 140 cm
   rise from the switch to the ceiling.
2. **Given** a connected run, **When** I move one of its symbols, **Then** the run stays
   connected, its intermediate points stay in place, and its length updates.
3. **Given** a cable run, **When** I try to connect a socket to a water inlet, **Then** the
   run is rejected because the symbols belong to different networks.
4. **Given** visible electrical and plumbing networks, **When** I hide the electrical layer
   in the right view menu, **Then** its symbols and runs disappear from 2D and 3D, the
   plumbing network stays visible, and the project revision is unchanged.
5. **Given** a level with 14 sockets, two cable runs of 440 cm and 600 cm and one drain
   run of 250 cm, **When** I open Quantities (018), **Then** that level lists 14 sockets,
   10.40 m of electrical cable and 2.50 m of drain pipe.

---

### User Story 3 - Lay out heating and kitchen connections (Priority: P2)

As someone fitting a kitchen or heating, I want to place radiators, underfloor heating
zones and kitchen water, drain, power and gas connections where the appliances will go.

**Why this priority**: These families complete the network plan for the rooms where most
installation work happens, and they reuse the symbols and runs of Stories 1 and 2.

**Independent Test**: Place a 60 cm wide radiator under a window, draw an underfloor
heating zone in a bathroom, and place the four kitchen connections behind a worktop run.

**Acceptance Scenarios**:

1. **Given** a wall under a window, **When** I place a radiator 60 cm wide and 50 cm high at
   an elevation of 15 cm, **Then** it appears with those dimensions in 2D and 3D and follows
   its host wall.
2. **Given** a bathroom, **When** I draw an underfloor heating zone inside it, **Then** the
   zone shows its area. A zone that would extend beyond the room boundary is rejected with
   the reason.
3. **Given** a kitchen wall, **When** I place water, drain, power and gas connections,
   **Then** each appears in the plumbing, electrical or gas network that it belongs to,
   and can be connected to symbols of that network.

---

### User Story 4 - Draw the plot and outdoor zones (Priority: P1)

As a homeowner planning my garden, I want to draw my plot boundary and divide it into
lawn, terrace, path, gravel and planting beds, each with its material and height, and see
the area of the plot and of each zone.

**Why this priority**: The plot and its zones give the building its context and are the
base for every other outdoor element.

**Independent Test**: On the ground level, draw a 2000 × 3000 cm plot, then a 600 × 400 cm
terrace at +15 cm with a stone material and a lawn around it. Check the areas in 2D, the
materials in 3D, and undo the terrace.

**Acceptance Scenarios**:

1. **Given** the ground level, **When** I draw a closed 2000 × 3000 cm plot boundary,
   **Then** the plot shows an area of 600.00 m², and each edge shows an editable length.
2. **Given** a plot, **When** I draw a 600 × 400 cm terrace zone inside it, **Then** the
   zone shows 24.00 m² and appears in 3D with its material at its elevation.
3. **Given** an existing lawn zone, **When** I draw a path across it, **Then** the editor
   offers to cut the path out of the lawn in the same edit or to cancel. Zones never
   overlap, and the lawn area decreases by the path area.
4. **Given** a zone that would extend outside the plot, or a plot edit that would leave a
   zone outside it, **When** I apply the edit, **Then** it is rejected and the zones
   outside are identified.
5. **Given** a plot edge, **When** I type a new length with a fixed end, **Then** the edge
   follows the fixed-end rules of 001 and the plot area updates.

---

### User Story 5 - Place a pool and see when it collides with the house (Priority: P2)

As someone considering a pool, I want to place a rectangular, rounded or free-form pool
with its depth, coping and liner, and be warned when it overlaps the house.

**Why this priority**: A pool is a large, costly element whose placement depends on the
house and plot. It is common in home planning, but it is optional for most projects.

**Independent Test**: Place an 800 × 400 cm rectangular pool 150 cm deep on a lawn, read
its area and volume, drag it against an exterior wall, and check the warning.

**Acceptance Scenarios**:

1. **Given** a plot, **When** I place an 800 × 400 cm rectangular pool 150 cm deep with a
   30 cm coping, **Then** it shows a water area of 32.00 m² and a volume of 48.00 m³, and
   appears in 3D with its liner, coping and depth.
2. **Given** a pool, **When** I drag it so that it or its coping overlaps an exterior wall,
   **Then** the pool is flagged with an overlap warning, and the move is still accepted.
3. **Given** a pool on a lawn, **When** I read the lawn's area, **Then** the area excludes
   the pool and its coping. Moving the pool away restores the lawn area.
4. **Given** a rounded-rectangle pool, **When** I enter a corner radius larger than half
   its shorter side, **Then** the edit is rejected with the allowed range.

---

### User Story 6 - Add fences, low walls and garden items (Priority: P3)

As someone finishing the garden layout, I want to draw fences and low walls with a height
and place plants, outdoor furniture and sheds from the catalog.

**Why this priority**: These elements make the 3D view of the garden recognizable, but
the plot and zones are useful without them.

**Independent Test**: Draw a 120 cm fence along a plot edge, place a shed and a table on
the terrace, then edit the plot edge.

**Acceptance Scenarios**:

1. **Given** a plot, **When** I draw a 120 cm fence along a plot edge, **Then** the fence
   follows that edge in 2D and in 3D at the chosen height, and shows its length.
2. **Given** a fence attached to plot edges, **When** I move one of those edges, **Then**
   the fence follows the edited edge.
3. **Given** a terrace at +15 cm, **When** I place an outdoor table on it, **Then** the
   table rests on the terrace surface in 3D.
4. **Given** the Furnish catalog, **When** I browse its Garden category offline, **Then** I
   can place plants, outdoor furniture and sheds with the placement aids of 014.

---

### User Story 7 - Let an agent lay out networks and outdoor areas (Priority: P2)

As someone working with an assistant, I want it to place network symbols, draw runs, and
lay out the plot, zones and pool for me, then let me review and undo its work in the
editor.

**Why this priority**: Repetitive placement, such as sockets every few metres, is a good
task for an agent, and the constitution requires MCP parity for every editing capability.

**Independent Test**: With networking disabled, grant a local client edit access limited
to technical networks, place 14 sockets and two runs in one `archi_apply` batch, read the
quantities, request a 2D snapshot, then undo the batch in the editor.

**Acceptance Scenarios**:

1. **Given** a client with an edit grant limited to technical networks, **When** it places
   14 sockets and two runs in one batch, **Then** they appear as one MCP edit in the editor,
   the quantities resource lists 14 sockets, and one undo removes all of them.
2. **Given** the same grant, **When** the client tries to draw a terrace zone or move a
   wall, **Then** the call is rejected with an access-denied error and the project is
   unchanged.
3. **Given** a client with a full edit grant, **When** it dry-runs a pool placement that
   overlaps the house, **Then** the result reports the overlap warning and the project is
   unchanged.
4. **Given** a client with a read grant, **When** it reads the level resource and requests
   a 2D snapshot with the outdoor layer visible and network layers hidden, **Then** it
   receives the zones with areas in square metres, the network elements with elevations in
   millimetres, and an image showing only the requested layers.

### Edge Cases

- A wall-mounted symbol must sit on a wall face. Placing it away from a wall, or on an
  invisible separation, is rejected with the reason. A ceiling symbol must be inside a
  room.
- A wall split (003) keeps each hosted symbol at its position on the segment that contains
  it, like a hosted opening.
- Deleting a symbol removes the runs that end at it. The editor lists them before
  confirming, and one undo restores both.
- A run starts and ends at a symbol. Branches are drawn as separate runs from the same
  symbol. A run between symbols on different levels is rejected. Vertical runs between
  levels are out of scope.
- Hiding a network layer or the outdoor layer is a view change. It creates no undo step and
  has no effect on quantities, MCP reads or the project revision.
- Without a plot boundary, zones and pools can be drawn on the ground level. Once a plot
  exists, every zone and pool must lie inside it.
- A zone area excludes the building footprint and pool footprints, including coping.
  Its stored outline is not changed.
- A zone, pool or fence on a level other than the ground level is rejected.
- A plot, zone or pool outline that crosses itself is rejected, as for room outlines in 001.
- No outdoor feature looks up an address, a map, or cadastral data. Users can trace a plot
  from an imported plan or image with the underlay of 017.
- With networking disabled, every symbol, run, zone, pool, fence and garden item can be
  created, viewed in 2D and 3D, saved, reopened, exported and edited through a local MCP
  client.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide network symbols in these families:
  - **electrical**: socket, switch, light point (wall or ceiling), distribution panel
  - **plumbing**: water inlet, drain
  - **heating**: radiator, underfloor heating zone
  - **kitchen connections**: water, drain, power, gas
  Symbols MUST be available from a Technical networks group of the Build catalog in the
  left menu.
- **FR-002**: Each symbol MUST belong to exactly one network: electrical, plumbing, heating
  or gas. Kitchen water and drain connections MUST belong to plumbing. Kitchen power MUST
  belong to electrical. Kitchen gas MUST belong to gas.
- **FR-003**: Each wall symbol MUST have an elevation measured from the finished floor of
  its level, from 0 to the host wall's height minus the symbol's height. Each symbol type
  MUST have a documented default elevation, with sockets at 30 cm and switches at 110 cm.
  Ceiling symbols MUST sit at the ceiling height of their room.
- **FR-004**: A wall symbol MUST follow its host wall face like a wall item (014). It MUST
  keep its distance from the face's reference end and its elevation when the wall moves,
  changes thickness or splits. Deleting a host wall MUST list and remove its symbols and
  the runs that end at them in the same edit.
- **FR-005**: A wall symbol that overlaps an opening MUST be flagged with a non-blocking
  conflict warning, whichever element was edited last. The warning MUST be visible in the
  editor and in MCP reads.
- **FR-006**: Radiators MUST have a width, height and elevation. Underfloor heating zones
  MUST be polygons inside one room with a displayed area. A zone extending beyond its
  room MUST be rejected.
- **FR-007**: Users MUST be able to draw runs between two symbols of the same network.
  Allowed run kinds are:
  - **cable**: electrical
  - **supply pipe**: plumbing, heating, gas
  - **drain pipe**: plumbing drains and kitchen drain connections only
  A run MUST have a route of straight segments on its level and a routing elevation
  (floor, ceiling or a custom height). The default is ceiling for cables and floor for
  pipes. A run between different networks or of a kind not allowed for its symbols MUST
  be rejected.
- **FR-008**: Each run MUST display its length: the length of its route plus the vertical
  distance from each end symbol to the routing elevation. A run MUST stay connected to its
  symbols when they move, keep its intermediate points, and update its length.
- **FR-009**: The right view menu (012) MUST provide one visibility toggle per network
  (electrical, plumbing, heating, gas) and one for outdoor elements. Toggles MUST apply to
  the 2D and 3D views, snapshots and exports, and MUST NOT change the project revision.
- **FR-010**: In 3D, symbols MUST appear as simplified objects at their position and
  elevation, and runs as thin lines along their route at their routing elevation.
- **FR-011**: The bill of quantities (018) MUST include, per room and level, symbol counts
  by type, underfloor heating zone areas, and run lengths by network and run kind.
- **FR-012**: Users MUST be able to draw one closed plot boundary per project on the ground
  level (by default the level at elevation 0). Each edge length MUST be editable with the
  fixed-end rules of 001. The plot area MUST be displayed. The editor MUST warn without
  blocking when the building footprint extends beyond the plot.
- **FR-013**: Users MUST be able to draw polygonal outdoor zones of type lawn, terrace,
  path, gravel or planting bed. Each zone MUST have a material from the outdoor ground
  family of 015, with a default per type. Each zone MUST have an elevation from -100 cm
  to +100 cm relative to the ground level and display its area.
- **FR-014**: Zones MUST NOT overlap. When a new or moved zone overlaps existing zones, the
  editor MUST offer to cut it out of them in the same edit, or to cancel. When a plot
  exists, zones and pools MUST lie inside it. A displayed zone area MUST exclude the
  building footprint and pool footprints, including coping.
- **FR-015**: Users MUST be able to place rectangular, rounded-rectangle and free-form
  pools. Each pool MUST have a depth from 50 cm to 300 cm, a coping width from 0 to 60 cm
  and a liner material. A rounded corner radius MUST NOT exceed half the shorter side. A
  free-form pool MUST have a closed, non-crossing outline whose corners can be rounded.
  Each pool MUST display its water area and volume.
- **FR-016**: The editor MUST flag a pool whose outline or coping overlaps the building
  footprint with a non-blocking overlap warning, in 2D, 3D and MCP results, including
  dry runs.
- **FR-017**: Users MUST be able to draw fences and low walls along a path, with a height
  from 10 cm to 300 cm and a material. Low walls MUST also have a thickness. A fence or
  low wall drawn on plot edges with snapping on MUST be attached to them and follow them
  when the plot is edited. Each MUST display its length.
- **FR-018**: The Garden category of the Furnish catalog (014) MUST provide plants,
  outdoor furniture and sheds, placed with the placement aids of 014. A garden item MUST
  rest on the surface of the zone under it, or on the ground level elsewhere.
- **FR-019**: The bill of quantities MUST include the plot area, zone areas by type and
  material, pool water areas and volumes, fence and low-wall lengths by type and height,
  and garden item counts.
- **FR-020**: Every network and outdoor edit MUST be a named command, validated
  identically from the editor and MCP, undoable as one edit, and reachable through
  `archi_apply`. Grant scopes (007) MUST support limiting edits to technical networks or
  to outdoor elements.
- **FR-021**: Network and outdoor elements MUST be saved in the project per level and
  restored on reopening, with their parameters, host faces, run connections and
  attachments. MCP level and element resources MUST include them. Units MUST be stated,
  with lengths in millimetres and areas in square metres.
- **FR-022**: Exports (018) MUST include visible networks and outdoor elements. SVG and PDF
  pages MUST include a legend of the network symbols they show. GLB groups MUST include
  one group per network and an outdoor group on the ground level.
- **FR-023**: Network and outdoor features MUST NOT require or contact a remote service.
  In particular, Archi MUST NOT provide a map, address or cadastral lookup.

### Key Entities *(include if feature involves data)*

- **Network**: One of electrical, plumbing, heating or gas, shown as a layer.
- **Network symbol**: A typed point element on a wall face or ceiling, with a network,
  position, elevation, dimensions and host.
- **Run**: A cable, supply pipe or drain pipe connecting two symbols of one network along
  a route at a routing elevation, with a derived length.
- **Underfloor heating zone**: A heating polygon inside one room, with a derived area.
- **Plot boundary**: The closed outline of the land on the ground level, with edge
  lengths and a derived area.
- **Outdoor zone**: A non-overlapping polygon of type lawn, terrace, path, gravel or
  planting bed, with a material, elevation and derived net area.
- **Pool**: A rectangular, rounded or free-form basin with depth, coping width and liner
  material, plus a derived water area, volume and overlap state.
- **Fence or low wall**: A linear outdoor element along a path, with height, material, an
  optional thickness and optional attachment to plot edges.
- **Garden item**: A catalog item from the Garden category placed outdoors.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A socket placed at 30 cm appears at 30 cm ± 1 mm in 3D and in MCP reads, and
  keeps its position along the face and its elevation after its wall moves 20 cm.
- **SC-002**: The reference switch-to-light run (switch at 110 cm, 250 cm ceiling, 300 cm
  route at ceiling height) reports 440 cm in the editor, the quantities and MCP reads.
- **SC-003**: For a reference level with 14 sockets, the quantities panel and the MCP
  quantities resource each list exactly 14 sockets, and run totals per network match the
  sum of the run lengths to 1 mm.
- **SC-004**: A 600 × 400 cm terrace shows 24.00 m², a 2000 × 3000 cm plot shows
  600.00 m², and an 800 × 400 × 150 cm pool shows 32.00 m² and 48.00 m³ in the editor,
  the quantities and MCP reads.
- **SC-005**: In 10 drags of a pool across an exterior wall, every overlapping position is
  flagged and no non-overlapping position is flagged.
- **SC-006**: In a usability check with at least five first-time users, at least 4 place
  four sockets and a switch, connect the switch to a ceiling light, and hide the electrical
  layer, each within 3 minutes and without assistance.
- **SC-007**: In the same check, at least 4 of 5 users draw a plot with a terrace and a
  lawn and read the terrace area, within 3 minutes and without assistance.
- **SC-008**: With networking disabled, a reference project with every network family and
  every outdoor element kind is saved, reopened and exported with 100% of its elements,
  parameters and connections intact. The MCP check records one accepted batch, its undo,
  and one rejected out-of-scope call with zero project changes. No request to a remote
  host is observed.

## Assumptions

- Network symbols are planning symbols, not a compliance check. Archi does not check
  electrical or plumbing regulations, circuit loads or pipe sizing.
- Network runs stay on one level. Risers between levels are out of scope for this
  feature.
- Gas is modelled as its own network because kitchen gas connections need a run kind and
  a layer distinct from plumbing.
- Outdoor elements live on the ground level. The terrain is flat apart from zone
  elevations. Slopes, terrain modelling and retaining structures are out of scope.
- Garden catalog content comes from the open asset packs of 014. Outdoor ground and pool
  liner materials come from the material catalog of 015.
- Map, address and cadastral lookups are out of scope, as stated in the OpenSpec proposal.
