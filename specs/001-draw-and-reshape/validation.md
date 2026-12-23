# Validation: Draw and Reshape

**Date**: 2026-12-23. **Guide**: [quickstart.md](quickstart.md)

**Status**: everything passes except the timing with two people new to Archi, which is still to do.

## Success criteria

| Criterion | Result | Shown by |
| --- | --- | --- |
| SC-001, SC-002: time for someone new | **To do** | Two people, below |
| SC-003: no lock unless the user adds one | Pass | `random-edits.test.ts` checks the locks after every edit |
| SC-004: no dialog during a drag, one undo restores the plan | Pass | `drag.spec.ts`, `random-edits.test.ts` |
| SC-005: a plan of 50 walls keeps up, within 50 ms | Pass | `speed.spec.ts`, on this computer |
| SC-006: 10,000 random edits | Pass | `long-session.test.ts`: 10,000 changes in one session, all undone and redone |
| SC-007: projects reopen the same, offline | Pass | `random-edits.test.ts`, `files.spec.ts`, and the steps below |
| SC-008: feels like the mockup | Pass | The project owner, below |

## Shared layer

`npm test -- agent`: all points pass. An agent that only reads the registry builds a home with every command, and
an open editor follows it.

## Steps on the built file

A script made these gestures on `dist/archi.html`, opened from disk with the network off, in Chrome and in Edge.
Both gave the same results.

| # | Result | Seen |
| --- | --- | --- |
| 1 | Pass | 80.0 m², no padlock |
| 2 | Pass | Inside width 900 cm, 72.0 m² |
| 3 | Pass | Angle of 102° shown, then the plan returned |
| 4 | Pass | 80.0 m² |
| 5 | Pass | 850 cm, the left wall didn't move |
| 6 | Pass | 5 walls, then 6, then 5 again |
| 7 | Pass | Both names kept. In a narrow room, a long name is shortened on screen |
| 8 | Pass | Nothing moved, padlock lit, "Locked wall", no dialog |
| 9 | Pass | The partition stopped flush against the wall: "Past the end of the wall" |
| 10 | Pass | The typed wall is 4,000 mm in the saved file |

## Saving, offline

| Step | Result | Seen |
| --- | --- | --- |
| 1, 2 | Pass | The unsaved mark appears |
| 3, 4 | Pass | Confirmed by the project owner with the system's window. Tests cover the rest with a stand-in |
| 5 | Pass | Saved to disk as a download and reopened: same plan, and saving again gives an identical file |
| 6 | Pass | The browser warns |
| 7 | Pass | 31.7 m² kitchen, 47.7 m² living room, left wall locked |
| 8 | Pass | "This project uses format 99. This version of Archi opens format 1." The plan stays |
| 9 | Pass | Tried in Safari by the project owner. The WebKit tests pass too |

## Found and fixed during this phase

- In a window of 760 pixels, the wall's toolbar covered part of the thickness field.

## Limits

- The bars, panels and fields work with the keyboard and have names for screen readers. Selecting, dragging and
  drawing on the plan need a mouse or trackpad, as the spec assumes.
- About once in a thousand random deletions, deleting a wall is refused because another wall ends inside its corner.

## Left for people

1. **Save window** (T088): in Chrome or Edge, save a plan, change it, and save again. The second time, no window
   opens. Result: good, confirmed by the project owner on 2026-12-23.
2. **Mockup** (T089, SC-008): the 11 points of "Behaviour to keep" in [design/README.md](../../design/README.md).
   Result: good, confirmed by the project owner on 2026-12-23, with no differences reported.
3. **Two people new to Archi** (T090). An L-shaped home with given outside sizes in under 2 minutes, then a measured
   home of 4 rooms, each inside size within 1 cm, in under 10 minutes. Results: to do.
