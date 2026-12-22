# Quickstart — Validate Angle Hover Display

The Git worktree root contains the application in `archi/`. With Node.js 24, run these commands from the worktree root to try the feature locally.

```sh
npm --prefix archi ci
npm --prefix archi run dev
```

Open the URL printed by the dev server. Use the same `--prefix archi` option for the commands below when running from the worktree root. From the application directory containing `package.json`, run them as written. Use Chrome, or set `ARCHI_BROWSER_CHANNEL` to another supported Chromium channel.

```sh
npm ci
npm run typecheck
npm test
npm run test:web
```

For manual checks, run `npm run build` and `npm run serve:local`, then open the editor using the launch URL. Prepare closed triangle, five-corner, and concave room fixtures. Include a room with two adjacent equal angles and lock exactly one using the existing angle inspector.

1. With length labels visible, hover a corner in the five-corner room. Confirm its value and the two directly connected corners appear within 200 ms. Check that length labels disappear and that other visible room information remains.
2. Move onto the focused badge, operate the open angle controls, and check that locking and unlocking updates the badge without another hover. Check the icon and accessible name for both focused and neighboring locked angles.
3. Move to another corner, then to empty canvas. Check that the neighborhood changes and the former annotation visibility returns. Repeat with dimensions already absent using a rendering-level fixture. The baseline has no dimension visibility toggle. Room-name and area checks apply when such overlays are available.
4. Check a triangle for duplicates and a concave corner for the reflex sweep and value. Verify that an unavailable focused corner returns to the normal display.
5. In browser automation, block external requests and compare geometry and lock state before and after a hover-only sequence. Run the existing offline lock/save regression and exercise click selection and a corner drag.
6. For the grayscale recognition check, show adjacent equal-angle badges with exactly one locked. At least 9 of 10 participants must identify the locked angle on their first attempt within 5 seconds.

See the [2D editor contract](contracts/angle-inspection.md) for detailed expectations and the [state model](data-model.md) for transitions.
