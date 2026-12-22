---
description: "Implementation tasks for the Archi Local Floor Planning MVP"
---

# Tasks: Local Floor Planning MVP

**Input** — [Feature specification](spec.md), [implementation plan](plan.md), [research](research.md),
[data model](data-model.md), [export contract](contracts/archi-plan-v1.md), [MCP contract](contracts/mcp.md),
and [quickstart](quickstart.md).

**Tests** — Implement the specification's independent story tests and the required offline validation.
Start each story by writing its listed tests and confirming they fail for the expected reason.

## Format: `[ID] [P?] [Story] Description`

- `[P]` identifies work that can run with other tasks in the same execution group once its prerequisites are complete.
- Story tags follow the four user stories in the specification. Implementation paths are relative to the `archi/` package root.
- A model citation identifies the canonical field definition. The export schema supplies structural bounds and the data model supplies semantic validation.

## Phase 1: Setup (Shared Infrastructure)

- [X] T001 Initialize the Node.js 24 LTS and TypeScript package, pin dependencies and the lockfile, and register the build, local serve, test, web test, and MCP verification commands in `package.json` and `package-lock.json`.
- [X] T002 [P] Configure the browser and Node TypeScript compilation boundaries in `tsconfig.json`, `tsconfig.web.json`, and `tsconfig.node.json`.
- [X] T003 [P] Configure Vite, the HTML entry point, and the initial build of the browser and local service in `vite.config.ts`, `index.html`, and `scripts/build.mjs`.
- [X] T004 [P] Configure Vitest and desktop Chromium Playwright test discovery in `vitest.config.ts` and `playwright.config.ts`.

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T005 [P] Define the shared plan types and blank-project factory in `src/domain/plan.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Project.id`, `Project.name`, `Project.level`, `Level.id`, `Level.name`, `Level.elevationMm`, `Level.roomOutline`, `Level.walls`, `Level.openings`, and `Level.furniture`.
- [X] T006 [P] Implement the loopback HTTP listener, bundled asset serving, exact Host validation, and local-only launch URL in `src/local-server/server.ts`. Restrict exposure to the local origin and apply the CSP from the plan.
- [X] T007 [P] Implement the one-time launch-fragment exchange, separate browser session credentials, and browser request origin checks in `src/local-server/browser-auth.ts`.
- [X] T008 [P] Add the browser bootstrap, authenticated request client, and revisioned snapshot feed client with reload on reconnect in `src/web/api.ts`.
- [X] T009 Implement UTF-8 plan parsing with duplicate-property rejection, Draft 2020-12 structural validation, global ID uniqueness, and rejection of unsupported versions using the [v1 schema](contracts/archi-plan-v1.schema.json) in `src/domain/plan-format.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Plan payload.format`, `Plan payload.version`, `Plan payload.unit`, and `Plan payload.project`.
- [X] T010 Implement the local project's serial command queue, instance and revision checks, immutable snapshots, save baseline, and undo entries in `src/local-server/project-session.ts`. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Project session.Instance ID`, `Project session.current snapshot`, `Project session.revision`, `Project session.saved baseline`, `Undo entry.Prior snapshot`, and `Undo entry.origin`.
- [X] T011 Connect the browser bootstrap, authenticated project snapshot, event stream, and undo route to the listener in `src/local-server/browser-api.ts` and `src/local-server/server.ts`. Verify that browser sessions can only call browser routes from the local origin.

**Checkpoint** — A local browser session can load a blank project and receive revisioned project state.

## Phase 3: User Story 1 - Turn a room sketch into a measured 2D plan (Priority: P1)

**Goal** — Turn a rough connected outline into an accurately measured room. Support fixed-end
interior dimensions, wall and partition thickness, attached partitions, openings, furniture, and
saving and reopening a project locally.

**Independent Test** — With external networking disabled, refine a rough rectangle to
4,000 × 5,000 mm inside the walls, exercising both fixed ends. Draw the six-sided survey room,
change the host and partition thicknesses, and reopen the saved plan with its measurements,
angle locks, and attachments restored.

### Tests for User Story 1

- [X] T012 [P] [US1] Cover the rectangular and L-shaped survey cases, both fixed ends, locked corners, changed prior readings, invalid contours and joins, and the angled partition from the [survey fixture](contracts/survey-room.archi-plan.json) in `tests/unit/survey.test.ts`.
- [X] T013 [P] [US1] Cover sketching, dimension entry, confirmation and cancellation, attachment placement, and selection and dimension readability in Chromium in `tests/e2e/survey.spec.ts`.
- [X] T014 [P] [US1] Cover save and reopen of the full survey state, malformed or unsupported files, failed writes, and stale preview or save acknowledgement rejection in `tests/integration/project-files.test.ts` and `tests/integration/survey-session.test.ts`.

### Implementation for User Story 1

- [X] T015 [P] [US1] Implement millimetre conversion, point quantization, display rounding, and exact orientation and segment predicates for survey geometry in `src/domain/coordinates.ts`. Model — [data-model.md](data-model.md#inside-dimensions-and-edit-commands) for `Inside corner.position`, `Point endpoint.point`, and `Measurement.enteredMm`.
- [X] T016 [P] [US1] Implement the Archi layout, dimension and selection styles, property panel, and keyboard-accessible edit controls in `src/web/editor-2d/editor.css`.
- [X] T017 [P] [US1] Implement the separately versioned `.archi` envelope and supported-save decoder in `src/domain/project-format.ts`. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for the project file envelope and [data-model.md](data-model.md#persistent-entities) for `Plan payload.project`.
- [X] T018 [US1] Implement contour creation, corner identity and winding, ordered room sides, and joined wall footprints with miter and collinear step rules in `src/domain/room-outline.ts` and `src/domain/wall-footprints.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Room outline.corners`, `Inside corner.id`, `Wall.id`, `Wall.reference`, `Wall.thicknessMm`, `Wall.heightMm`, `Room-side reference.kind`, `Room-side reference.startCornerId`, and `Room-side reference.endCornerId`.
- [X] T019 [P] [US1] Implement fixed-corner dimension solving, right-angle snapping and locks, measurement comparison, and preview of readings needing recheck in `src/domain/survey-dimensions.ts`. Model — [data-model.md](data-model.md#inside-dimensions-and-edit-commands) for `Inside corner.position`, `Inside corner.rightAngle`, `Room-side reference.measurement`, `Measurement.enteredMm`, and `Measurement.status`.
- [X] T020 [P] [US1] Implement host-first resolution of freestanding walls and partition ends, finite face contacts and flush caps, and recomputation after host motion or thickness changes in `src/domain/attachments.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Centreline reference.kind`, `Centreline reference.start`, `Centreline reference.end`, `Point endpoint.kind`, `Point endpoint.point`, `Attached endpoint.kind`, `Attached endpoint.hostWallId`, `Attached endpoint.face`, `Attached endpoint.referenceEnd`, and `Attached endpoint.distanceMm`.
- [X] T021 [US1] Implement opening and furniture edit commands, and derive one validated projection of joined footprints, attachment contacts, and through-wall openings in `src/domain/openings.ts`, `src/domain/furniture.ts`, and `src/domain/project-geometry.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Opening.id`, `Opening.kind`, `Opening.wallId`, `Opening.offsetMm`, `Opening.widthMm`, `Opening.heightMm`, `Opening.sillMm`, `Furniture item.id`, `Furniture item.kind`, `Furniture item.position`, `Furniture item.widthMm`, `Furniture item.depthMm`, `Furniture item.heightMm`, and `Furniture item.rotationMilliDegrees`.
- [X] T022 [US1] Wire outline creation, repositioning and removal, thickness and attachment edits, and dimension proposals through whole-candidate validation and the shared queue in `src/domain/survey-commands.ts` and `src/local-server/survey-api.ts`. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `Edit proposal.Instance ID`, `Edit proposal.base revision`, `Edit proposal.command`, `Edit proposal.candidate snapshot`, and `Edit proposal.affected dimensions`. Commit a confirmed proposal as one undoable edit and return a clear reason on conflict.
- [X] T023 [P] [US1] Build the SVG viewport, inverse pointer transform, joined wall rendering, dimension labels, and rough-outline and corner-drag controls in `src/web/editor-2d/canvas.ts`.
- [X] T024 [P] [US1] Build the inside-dimension input, selectable fixed-corner highlights, right-angle settings, and before/after confirmation with recheck indicators in `src/web/editor-2d/dimensions-panel.ts`.
- [X] T025 [P] [US1] Build wall and partition thickness controls, host face and reference end selection, and attachment placement and conflict feedback in `src/web/editor-2d/wall-panel.ts`.
- [X] T026 [P] [US1] Build placement and edit controls for hosted doors and windows and for moving, rotating, and removing furniture in `src/web/editor-2d/objects-panel.ts`.
- [X] T027 [P] [US1] Implement revisioned save snapshots, idempotent save acknowledgements, and full geometry validation before replacing a project in `src/local-server/project-files-api.ts`.
- [X] T028 [US1] Connect browser file pickers and writable streams to the save and open routes in `src/web/files/project-files.ts`. Handle failed saves and opens, Save/Discard/Cancel, and browser dirty-page confirmation.
- [X] T029 [US1] Integrate the survey editor, file controls, and session updates in `src/web/main.ts`. Run the survey and save/reopen checks in `specs/001-local-floor-planning/quickstart.md` before advancing to the next increment.

**Checkpoint** — The 2D survey can be created, corrected, saved, and reopened without internet access.

## Phase 4: User Story 2 - Inspect the same plan in 3D (Priority: P2)

**Goal** — Inspect the current plan in 3D with the same room faces, joined partitions, and element
positions as the 2D editor.

**Independent Test** — Open the reference room, orbit and zoom to check all eight elements, and
switch back to 3D after an unsaved cutout, dimension, or wall thickness edit. Confirm the mesh
matches the current plan. Use the survey fixture to check the oblique partition joint.

### Tests for User Story 2

- [X] T030 [P] [US2] Cover shared projection scale, wall meshes, opening cuts, and the angled partition in `tests/unit/preview-geometry.test.ts`. Exercise orbit, zoom, blank state, and the first preview after an unsaved edit in `tests/e2e/preview.spec.ts`.

### Implementation for User Story 2

- [X] T031 [P] [US2] Convert validated footprints and cuts into Three.js meshes using the documented axes and millimetre-to-metre transform. Preserve element IDs and dispose superseded geometry in `src/web/preview-3d/meshes.ts`.
- [X] T032 [P] [US2] Implement read-only orbit and zoom controls and recoverable WebGL initialization or context failure in `src/web/preview-3d/viewport.ts`.
- [X] T033 [US2] Connect the 2D and 3D mode switch and latest snapshot to mesh and viewport updates in `src/web/preview-3d/view.ts` and `src/web/main.ts`.
- [X] T034 [US2] Run the reference rectangle, diagonal-wall, and attached-partition preview checks in `specs/001-local-floor-planning/quickstart.md` and verify SC-002.

## Phase 5: User Story 3 - Read and edit an authorized plan through MCP (Priority: P2)

**Goal** — Let a local stdio client read a granted project and move a door through the same command,
validation, and undo path as the editor.

**Independent Test** — With external networking disabled, discover the two tools, read accepted
unsaved geometry, move a door with a read-write grant, and undo the edit in the browser. Confirm
that stale, invalid, and read-only writes leave the project unchanged.

### Tests for User Story 3

- [X] T035 [P] [US3] Test stdio discovery, both tool schemas and results, a successful door move, stale and invalid writes, read-only and revoked grants, and editor-visible undo in `tests/integration/mcp-contract.test.ts` against the [MCP contract](contracts/mcp.md).

### Implementation for User Story 3

- [X] T036 [P] [US3] Issue and revoke project-scoped credentials and generate private grant descriptors and client launch configuration in `src/local-server/mcp-grants.ts`. Model — [data-model.md](data-model.md#runtime-entities-and-transitions) for `MCP grant.Random token`, `MCP grant.project instance ID`, and `MCP grant.scope`.
- [X] T037 [P] [US3] Define tool input/output schemas, stdio handling, loopback-only grant forwarding, and redacted stderr diagnostics in `src/mcp/tools.ts` and `src/mcp/stdio.ts`. Send granted calls to `POST /api/mcp/call` and reuse the [export schema](contracts/archi-plan-v1.schema.json) for the read payload.
- [X] T038 [US3] Wire the grant-protected `POST /api/mcp/call` route to the shared command queue in `src/local-server/mcp-api.ts` and `src/local-server/server.ts`. Match revisions, validate door moves against host geometry and attachments, and tag accepted writes as MCP in undo history.
- [X] T039 [US3] Add grant creation, launch configuration copying, revocation, and visible MCP edit and undo labels in `src/web/mcp-panel.ts` and `src/web/main.ts`.
- [X] T040 [US3] Implement the offline reference client behind `npm run verify:mcp` to discover tools and run granted calls over stdio in `src/mcp/verify.ts`.
- [X] T041 [US3] Run the accepted and rejected stdio calls, editor undo, save/reopen, revoke, and disconnect checks in `specs/001-local-floor-planning/quickstart.md`.

## Phase 6: User Story 4 - Export plan data for use elsewhere (Priority: P2)

**Goal** — Export the accepted project snapshot locally as Archi Plan JSON v1, including the
measured contour, openings, furniture, and attachment geometry.

**Independent Test** — Export a plan with accepted unsaved edits and verify it offline with an
independent reader. Recover the inside lengths, angle flags, host links, and partition attachment
datum. Try a failed write and check the previous export and project bytes.

### Tests for User Story 4

- [X] T042 [P] [US4] Test the [export contract](contracts/archi-plan-v1.md) using the rectangular and L-shaped fixtures. Cover the current unsaved revision, recovered geometry and attachments, and a failed export that preserves both files in `tests/integration/export-contract.test.ts`.

### Implementation for User Story 4

- [X] T043 [P] [US4] Serialize the current validated plan as UTF-8 v1 JSON and expose it at authenticated `GET /api/project/export` in `src/domain/export-plan.ts` and `src/local-server/export-api.ts`. Model — [data-model.md](data-model.md#persistent-entities) for `Plan payload.format`, `Plan payload.version`, `Plan payload.unit`, and `Plan payload.project`.
- [X] T044 [P] [US4] Implement the browser export picker and write the response from `GET /api/project/export` in `src/web/files/export-file.ts`. Guard against writing to the open project file and preserve the previous export when writing fails.
- [X] T045 [US4] Wire the export route and browser control into `src/local-server/server.ts` and `src/web/main.ts`.
- [X] T046 [US4] Run the standalone schema validator from `specs/001-local-floor-planning/quickstart.md` on actual exports, then compare the independently recovered inside dimensions, joins, and unsaved door move against the plan for SC-004.

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T047 Complete the local distribution with browser assets, Node service and stdio entries, schema, field guide, and both example plans in `scripts/build.mjs`.
- [X] T048 Run the full offline workflow, including actual Chrome file pickers, MCP, loopback request checks, and independent export recovery. Record results for SC-002, SC-003, SC-004, and SC-006 against `specs/001-local-floor-planning/quickstart.md` in `tests/e2e/offline-release-results.md`.
- [ ] T049 Record the first-time survey and dimension-read outcomes for SC-001 and SC-005 and the plan's performance measurements with 100 elements and 30 runs in `tests/e2e/offline-release-results.md`. Resolve failures before the release checkpoint.

## Dependencies & Execution Order

### Phase Dependencies

```text
Setup → Foundation → US1 geometry and survey → Complete US1
                                              ├→ US2 preview ─┐
                                              ├→ US3 MCP ─────┼→ Offline release validation
                                              └→ US4 export ──┘
```

- **Setup and foundation** — Finish T001 before T002–T004. After setup, T005–T008 can run together.
  Complete the shared types, HTTP, and browser session work before the decoder, command queue,
  and integration tasks T009–T011.
- **US1** — Start with T012–T014. After the tests are in place, run T015–T017 together. T018
  supplies contour geometry for T019 and T020, which can run together. T021 composes the resolved
  geometry and precedes command integration in T022. T023–T027 can then run together. T028
  depends on T027, and T029 integrates the editor and persistence.
- **US2, US3, and US4** — After US1, start the independent test tasks T030, T035, and T042
  together. Advance each story's core work after its tests are in place. Execute their shared
  entry-point integrations in the order T033, T038, T039, T045 so changes to
  `src/web/main.ts` and `src/local-server/server.ts` are coordinated. A story can run its
  independent test against its own fixture without depending on the other P2 features.
- **Release** — Finish all four stories before T047–T049. Build first, then run the offline
  and performance checks.

### Parallel Examples by User Story

| Story | Independent work once prerequisites are complete |
|-------|--------------------------------------------------|
| US1 | T019 solves fixed-end measurements while T020 resolves partition attachments. T023–T027 work on separate editor modules and persistence routes. |
| US2 | After T030, T031 builds meshes while T032 builds orbit, zoom, and context handling. |
| US3 | After T035, T036 builds local grants while T037 builds the stdio adapter against the agreed localhost tool interface. |
| US4 | After T042, T043 builds the export route while T044 builds the file picker against the agreed snapshot export response. |

## Implementation Strategy

### First Demonstrable Increment

Complete setup, foundation, and US1. Demonstrate the offline survey with both fixed-end choices,
separately editable thicknesses, persistent partition attachments, and local save/reopen before
integrating the P2 features.

### Full MVP

Complete all four stories. Verify the 3D preview, local MCP, and open export independently,
then run the full offline release workflow and record the specification's measurable outcomes.
