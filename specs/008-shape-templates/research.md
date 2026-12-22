# Research: Shape Templates

## Ordinary outline geometry and persistence

**Decision.** Build a counterclockwise ring of inside-face points and materialize it with the existing room-outline builder. Give that builder optional wall dimensions while preserving the defaults for current callers. Pass unlocked corner flags and set each wall's measurement to null. Use the existing exterior offset and project geometry checks on the candidate. Keep the existing project and plan versions.

**Rationale.** `src/domain/room-outline.ts` already validates concave simple rings, normalizes winding, and creates ordinary wall and junction IDs. Its orthogonal mode sets flags that the survey evaluator turns into perpendicular locks, so the template must use perpendicular coordinates with unlocked flags. `src/domain/wall-footprints.ts` grows the footprint outward and checks for reversed or crossing faces. The graph projection serializes the room boundary as wall references, and the 3D view already triangulates concave outlines. Feature 009 can supply a room ID when it adds room detection.

**Alternatives considered.** Keeping a parametric object in the project would require persistent template metadata and a second editing mode. Applying a sequence of public wall commands would couple parametric geometry to interactive wall placement defaults and corner-lock behavior.

## Dimensions, symmetry, and wall clearance

**Decision.** Treat length as the X span and width as the Y span. Use two independent arm dimensions per complex shape. Derive and label complementary dimensions from the overall spans. Keep the specified proportions for omitted fields and report conflicts without adjusting the caller's input. Choose the visible 1000 × 800 cm rectangle from the spec's reference workflow as the initial form values, with 250 cm height and 30 cm thickness. Reuse those dimensions when switching shapes, with a 1000 cm side for the square.

**Rationale.** The overall span and centered or shared arm constraints leave two independent dimensions for each complex shape. Convert editor centimetres to millimetres, validate scalar input bounds, and then round editable lengths and computed defaults to whole millimetres before geometric checks. Use exact half-millimetre coordinates where centering or equal shoulders require them. The existing coordinate grid in `src/domain/coordinates.ts` supports these points. Use a separate U-notch check for opposing exterior faces so the message can name the length, arm width, and wall thickness. Run ordinary wall-footprint validation for every shape. L and T recesses open on adjacent sides and lack a pair of opposed walls across the same recess.

**Alternatives considered.** Independently editable complementary dimensions can disagree with the overall size. Clamping unedited proportions would change the outline without the caller selecting new dimensions. Rounding generated coordinates to whole millimetres would break symmetry or change a requested span.

**Verification.** A local probe of the existing geometry accepted the 600 mm U notch with 100 mm walls and rejected 300 mm and 301 mm walls. A T with half-millimetre coordinates and unlocked corners survived an encode/decode round trip through the v4 project format.

## Common command and MCP results

**Decision.** Add `template.apply` version 1 under the `walls` capability. Use a shared evaluator from the browser edit path and the command batch path. Add `archi_apply_template` as an adapter to the existing queued apply operation. Include an optional template result on its individual command result in both modes. Keep complete committed IDs in `changes.created` and use the existing provisional labels for dry runs, including any result references.

**Rationale.** `src/local-server/command-execution.ts` already checks capability, draft, effects, and batch rollback. `src/local-server/command-effects.ts` lists created walls and junctions, while its dimension diff covers only walls that existed before the batch. A per-command result can provide the new outline and dimensions without redefining the existing diff. The shared parameter diagnostic must survive schema and geometry validation. Existing generic schema and geometry failure messages do not provide the required field and limit details.

**Alternatives considered.** Returning new dimensions via the existing `changes.dimensions` would change the meaning of that field for current clients. Returning persistent IDs for dry runs would imply a reservation the existing execution path does not make. A separate tool-side writer would duplicate authorization, revision handling, and history.

## Editor lifecycle and verification

**Decision.** Place a Shape templates action in the zero-wall level's existing start prompt, including after New project. Open a local dialog with a shared live preview and commit only on Validate. Capture the displayed project and revision for submission. Reuse snapshot rendering and fit the result as the new outline first appears. Allow fit to reach the span required by the viewport, including at the maximum supported size.

**Rationale.** `src/web/files/project-files.ts` already starts new projects after the usual save or discard prompt. The chooser can open against the resulting blank level or any eligible existing level, and cancel leaves that session untouched. `src/web/main.ts` already processes authoritative snapshots from editor and MCP updates. The current fit ceiling in `src/web/editor-2d/canvas.ts` can clip a 100 m outline on smaller viewports. Preview can run locally from short point lists with the same geometry evaluator as the server.

**Alternatives considered.** Making the chooser mandatory would interrupt existing freehand and project switching flows. Issuing an MCP or HTTP dry run on every keystroke would introduce avoidable latency and stale responses. A template-specific renderer for committed geometry would duplicate both existing views.
