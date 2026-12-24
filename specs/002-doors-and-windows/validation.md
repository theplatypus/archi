# Validation: Doors and Windows

**Date**: 2026-12-24. **Guide**: [quickstart.md](quickstart.md)

**Status**: everything passes except the timing with someone new to Archi, which is still to do.

## Success criteria

| Criterion | Result | Shown by |
| --- | --- | --- |
| SC-001: time for someone new | **To do** | One person, below |
| SC-002: at most two clicks to place an opening | Pass | Steps 1 and 2: one on the tool, one on the wall |
| SC-003: no dialog, one undo restores the plan | Pass | `openings.spec.ts`, `random-edits.test.ts`, and the steps below |
| SC-004: 10,000 random edits | Pass | `long-session.test.ts`, and the longer runs below |
| SC-005: 50 walls and 30 openings keep up, within 50 ms | Pass, with rare exceptions | `speed.spec.ts`, below |
| SC-006: projects reopen the same, offline | Pass | `files.spec.ts`, and the steps below |
| SC-007: feels like the mockup, and walls feel as before | Pass | The project owner, below |

## Tests

528 core and editor tests pass, and 240 browser tests, with 10 skipped (file access doesn't exist in WebKit).
`npm test -- agent` covers every point of "Check the shared layer": an agent that only reads the registry and
`describe-plan` finds the free space, places, moves, changes and deletes openings, and is told which opening stops a wall.

## Random edits

`long-session.test.ts` makes 10,000 changes in one session every time the tests run. In addition, 12 sessions with other
seeds (101 to 112), each starting from one of the 7 test plans, made about 245,000 changes: 45,730 openings placed,
19,376 slid and 12,522 changed. After every change, each opening had its space, none had disappeared without being asked,
and no lock had appeared or moved. Every session could be undone to its start and redone. No error.

## Speed

50 walls and 30 openings, 60 movements for each drag, in the full test run:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 33 ms | 46 ms |
| A partition that others follow | 16 ms | 33 ms | 51 ms |
| A wall held at its limit | 18 ms | 33 ms | 42 ms |
| A window along the outer wall, past others | 16 ms | 32 ms | 61 ms |
| A door from wall to wall | 16 ms | 30 ms | 33 ms |

The test asks for 95% within 50 ms. In this run, with other programs busy, the slowest movement of two drags took a little
longer. With the speed test alone, run twice, every movement was within 49 ms.

## Steps on the built file

A script made these gestures on `dist/archi.html`, opened from disk with the network off, in Chrome and in Edge. Both
passed every step.

| # | Result | Seen, in centimetres |
| --- | --- | --- |
| 1 | Pass | Distances follow the pointer. The door opens inside, then outside |
| 2 | Pass | Selected, and the tool has ended |
| 3 | Pass | Gone, then back |
| 4 | Pass | 455, 90, 455 with a guide. Then against the corner |
| 5 | Pass | In the left wall, opening inside |
| 6 | Pass | 355, 90, 355 became 311, 134, 355 |
| 7 | Pass | Pushed, then back in its place |
| 8 | Pass | "No space for the window" |
| 9 | Pass | The window didn't move, and there are two rooms |
| 10 | Pass | The window turned with its wall. One undo brought both back |
| 11 | Pass | 790, 120, 90 became 770, 140, 90 |
| 12 | Pass | 50 from its neighbour, still 140 wide |
| 13 | Pass | "No space. At most 240 cm." |
| 14 | Pass | Widths 90, 140, 90, 90, each with its sign |
| 15 | Pass | The hinges, then the swing |
| 16 | Pass | No cut on the window: "There is an opening here". Beside it, 5 walls |
| 17 | Pass | The door slid. The wall stayed: "Locked wall", padlock lit |
| 18 | Pass | Both gone, both back |

No dialog opened. Saving, offline: the plan with one door of each type, a window and a plain opening reopened the same.
The example shows three doors, two windows, a plain opening and one padlock. The example of the first feature is refused:
"This project uses format 1. This version of Archi opens format 2." The current plan stayed. The script saved with a
download, because it can't use the system's file window. That window was confirmed by hand for the first feature.

## Found and fixed during this phase

- **A wall held at its limit was slow with openings**: 48 ms for half of the movements, 51 ms for 95%. Archi looked for the
  best place of every room name for each position it tried, even those it never showed. It now does so only for what is shown.
  In the core, half of the movements now take 10 ms instead of 37 ms.
- **Step 13 of the guide** asked for a width of 5,000 cm, which is over the largest allowed one, so the field gives the range.
  It now asks for 900.

## Limits

- The swing of a door can cross the size of a wall, which is then harder to read, for example the double door of the
  example. Archi doesn't move sizes for doors.
- Selecting, sliding and resizing openings on the plan need a mouse or trackpad. Their toolbar, settings and fields work
  with the keyboard and have names for screen readers.

## Left for people

1. **Mockup** (T062, SC-007): rules 12 to 18 of [design/README.md](../../design/README.md) with both windows side by side,
   then drag walls without openings. Result: good, confirmed by the project owner on 2026-12-24, with no differences
   reported.
2. **Someone new to Archi** (T063, SC-001): add a door and two windows to the starting room, with a given distance to a
   corner for each, in under 2 minutes and without help. Result: to do.

## Before this feature

Measured on 2026-12-23, on the project owner's computer, at commit `9b58b79` (T001).

| Check | Result |
| --- | --- |
| Core and editor tests | 326 passed |
| Browser tests | 140 passed, 7 skipped (file access doesn't exist in WebKit) |

`tests/e2e/speed.spec.ts`, 50 walls, 60 movements for each drag:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 34 ms | 42 ms |
| A partition that others follow | 16 ms | 32 ms | 42 ms |
| A wall held at its limit | 16 ms | 32 ms | 41 ms |
