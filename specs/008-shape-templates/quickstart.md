# Validation Guide: Shape Templates

Run after implementation from the Git checkout root. Use Node.js 24 and an installed Chrome, or set `ARCHI_BROWSER_CHANNEL` to an installed Playwright browser channel. Install dependencies before disabling external networking. Keep localhost and the local MCP stdio transport available.

```sh
npm --prefix archi ci
npm --prefix archi run typecheck
npm --prefix archi test
npm --prefix archi run test:web
npm --prefix archi run serve:local
```

The browser suite builds the application. Open the launch URL printed by the packaged server for the manual checks. Use disposable plans and MCP grants.

## Editor acceptance

1. **Start, preview, and commit.** Start a new project and open Shape templates from the empty level. Preview each choice. The square has a single size field. Change a rectangle to 1000 × 800 cm, 250 cm height, and 30 cm thickness. Verify the preview updates before submission. Validate and check four walls, four corners, inside spans 1000 × 800 cm, and outside spans 1060 × 860 cm. Check one History entry, the fitted 2D outline, and the selected wall height and thickness in 3D before saving. Repeat with a 10,000 cm dimension in an 800 × 700 browser window and verify the full drawing is in view.
2. **Proportions, orientation, and rounding.** Create each nonblank shape in its own empty level, using the default values. Confirm the wall counts are 4, 4, 6, 8, and 8, and that adjacent walls meet perpendicularly. Flip the L left to right and top to bottom. Change the width of the T stem and a U arm. Verify the centered stem, equal U arms, and single end-to-end flip for T and U. Resize an overall span after editing one arm value. Verify explicit input remains and other defaults follow the new size. Exercise an invalid default combination and verify validation stays unavailable until values are adjusted. Use a rectangle with a 1000.1 cm span and a T with an odd difference between length and stem width. Check that the submitted geometry remains centered after save and reopen and that preview dimensions reflect rounding to the nearest millimetre.
3. **Bounds and clearance.** On an otherwise valid rectangle, vary overall length, width, height, and thickness individually. Try values 1 mm below and above each range, then its exact endpoints with the other values chosen to keep the outline valid. The rejected fixture must identify its field and limit. Check a 300 cm L width with a 280 cm bar depth, which leaves a 20 cm notch. Check a U 600 cm long and 400 cm wide with 270 cm arm widths and 200 cm arm depth. A 10 cm wall leaves 40 cm of clear notch width. At 30 cm the facing walls meet, and at 30.1 cm they overlap. Both latter choices must be rejected. Use the same fixture inputs through both MCP surfaces in millimetres.
4. **Cancel, blank, and stale submission.** Open and cancel a preview, then select and validate Blank page. Compare the plan, revision, dirty state, History, and event count before and after each action. Verify manual wall drawing is available. Race a pending chooser against another edit or project replacement. Validate that the stale submission changes nothing. Verify an unresolved draft blocks template validation and that the chooser is available again on a resolved eligible level.
5. **Edit parity and history.** Compare a template rectangle and a hand-drawn rectangle with matching inside faces, heights, thicknesses, and unlocked corners. Perform the same corner drag, inside-dimension edit, wall split, thickness change, and deletion. Check equal geometry and rejections. On a fresh template verify a single undo removes the boundary and one redo restores precisely its wall and junction IDs.

## MCP acceptance and offline portability

1. In a new wall-free project, use Local MCP to create an edit grant with the walls capability. Connect a client to the configured packaged bridge. The executable and argument format are:

   ```sh
   node archi/dist/mcp-stdio.mjs --grant-file /absolute/path/to/local-grant.json
   ```

2. List tools, then call `archi_list_commands`. Check the additive intent tool and version 1 template command, with the existing tools still discoverable. From revision 0, dry-run the L in the [contract example](contracts/template-apply.md#template-object), then dry-run the same input through `archi_apply`. Compare wall lengths, proposed references, dimensions, unchanged revision, and editor History. Apply through the intent tool and verify exactly six wall and six junction IDs, a revision increment of one, one attributed History entry, and the visible 2D and 3D update. Undo in the editor, apply through the catalog path on the now-empty level, and compare geometry and responses apart from the generated IDs and revision. Undo and redo the second edit from the editor, checking ID stability.
3. Use a 200 mm rectangle length to verify `INVALID_ARGUMENT` names the 500 mm minimum. Submit a disallowed mirror, a request to an occupied level, a stale expected revision, a request while a draft is unresolved, and a request without walls edit capability. Compare revision and committed state after each rejection. Verify a two-command batch with a valid template followed by a rejected second template reports the second command index and rolls back the first. On an empty level, verify standalone blank and dry-run leave History, dirty state, and subscription events unchanged.
4. Keep external networking disabled. Once a template is applied, save a local project, switch away, then reopen the file. Compare wall IDs, inside positions, thicknesses and heights, and both views. Export the structured plan and parse it with an independent JSON reader. Check millimetre units, the level and wall counts, junction or corner references, and the reference inside dimensions. Verify matching geometry through `archi_read_level` using a fresh grant after reopening. Reopen an existing supported project fixture as a compatibility check.
5. Run the first-use check with five participants. At least four must create a mirrored L of 1000 × 800 cm with 250 cm wall height within two minutes without assistance.
