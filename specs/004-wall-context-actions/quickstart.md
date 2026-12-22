# Quickstart: Verify Wall Context Actions

After implementation, use Node.js 24, desktop Chrome with WebGL 2 and native file pickers, and Python with `jsonschema` for the independent export check. Install dependencies before isolating external networking. From the Archi package directory run:

```sh
npm ci
npm run typecheck
npm test
npm run test:web
npm run package:local
```

Extract the archive into a temporary directory, run `node server.mjs`, and open the printed loopback URL. Keep loopback available while blocking external networking. Use disposable plans and the [editor](contracts/editor.md) and [MCP](contracts/mcp.md) contracts.

1. Use Build → Wall to draw and close a perimeter with the default thickness. Use the same action to join an additional wall between the interiors of two existing wall segments, with a custom thickness. Check that the closed perimeter remains, both host joins split automatically, and the new wall uses the override. Try invalid thickness and cancel an unfinished gesture. Match a perimeter wall’s thickness to the new wall and verify only the latter offers Slide. On a separate open perimeter, start from a free tip and join the middle of another host. Verify one new non-perimeter wall, a split at the host, and a still-open perimeter. Run SC-001.
2. Use Partition to test an off-center split on horizontal, vertical and diagonal walls. Verify one handle, two segments, unchanged outline and opening world position, and one-step undo. Try a locked wall, an endpoint, and an opening span. Test deletion with cancellation and confirmation, including the last wall and a wall with a hosted opening and connected segment.
3. In a reference plan with a clear interior, use a joined chain of three non-perimeter walls. Use point joins at (2000, 3000) and (5000, 3000) mm for the horizontal middle wall, with neighbors from those points to (2000, 2000) and (5000, 4000) respectively. Put a door away from the joins. From the same base state, check free (100, 200) mm and Shift-constrained (0, 200) mm moves. Repeat on a diagonal and check the ideal vector within 0.0005 mm per axis in the editor and MCP, with identical endpoint displacement and unchanged length and orientation. Separately, attach an interior wall at both ends to the faces of parallel vertical host walls and request a nonzero horizontal displacement across those faces. Confirm rejection and unchanged state. Check zero displacement and cancellation.
4. Save and reopen after creation, split, settings, locking, and Slide. Compare settled 2D and 3D geometry, dimensions, joins and opening placement. Lock a non-perimeter wall and Slide it, then check lock retention through undo and a separate save/reopen run. Open a perimeter by deleting a locked side and verify that locks on surviving segments remain active. Reopen legacy version 1–3 project fixtures. Export an edited reference plan and use an independent JSON Schema validator and reader to recover mm units, scale, dimensions, and element references.
5. Issue a project-scoped read-write grant and connect a real stdio client using the command and arguments shown in the grant panel. Use `tools/list`, then `archi_get_plan` with graph v2 and locks. Submit both valid Slide modes with fresh revisions and verify applied vectors, editor origin and one-step undo. Verify an authorized read-only grant can read locks and cannot Slide. Try a stale revision, ineligible wall, unresolved draft and blocked geometry. Verify that failed edits preserve revision, geometry and history.
6. Verify default and existing graph read shapes, then call the door move tool for the door on its current host after split and Slide. Delete the host and confirm that the removed door is rejected.
