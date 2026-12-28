# Validation: Furniture

**Guide**: [quickstart.md](quickstart.md). This grows with every phase.

## Before furniture

Commit `daafbe7`, 2026-12-28, on a computer where other programs were running (load 14 to 16).

| | Result |
| --- | --- |
| `npm test` | 966 tests pass |
| Page in Chrome, Edge and WebKit | 245 pass, 10 skipped (file access doesn't exist in WebKit) |
| Drags in `tests/e2e/speed.spec.ts` | 8 pass |

| Drag, 50 walls and 30 openings | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 34 ms | 39 ms |
| A partition that others follow | 16 ms | 32 ms | 34 ms |
| A wall held at its limit | 18 ms | 33 ms | 43 ms |
| A window along the outer wall, past others | 16 ms | 29 ms | 34 ms |
| A door from wall to wall | 16 ms | 32 ms | 34 ms |
| An outer wall, while an assistant works | 17 ms | 33 ms | 47 ms |
| A wall held at its limit, while an assistant works | 31 ms | 43 ms | 47 ms |

The project owner agreed on 2026-12-28 to start before the chat is merged. The branch starts from `daafbe7`, with phase 3 of the chat but not
phase 4. All files that [plan.md](plan.md) names exist there, so neither the plan nor the tasks had to change.

The assistant and chat tests weren't run completely on the unchanged code.

## Phase 2: pieces in the core and in the file

2026-12-28, load 13 to 17. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,146 tests pass |
| Page in Chrome, Edge and WebKit | 245 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 83 and 83 pass. After the fix below, only `assistant-changes.spec.ts` was run again: 7 and 7 pass |
| `tests/e2e/speed.spec.ts`, still without pieces | 8 pass, 95% within 24 to 38 ms |

The browser tests ran project by project from a copy with other ports, because another checkout was being tested. Assistant tests in
Chrome and in Edge must never run at the same time, as with `--no-deps` in one command: each page finds the tools of the other browser.

The code was broken on purpose in 33 ways. The tests noticed 31, and all 33 after two of them were extended.

### Random edits

Two longer runs with other seeds made 275,460 accepted edits: 34,759 pieces placed, 19,322 moved and 12,740 changed. Walls left pieces in place
673,023 times and moved them aside 12,531 times. No piece was in a wall as drawn, had left its rooms, or had disappeared. T074 repeats this at the end.

An earlier run found a mistake that is now corrected and has its own test: a wall that was upright except for a rounding could lose an end
in the search for the nearest place, and a piece stayed in it.

These runs also met two problems that the code before furniture has too, about once in 300,000 edits each. They aren't corrected here:

- A door or a window can reach into a much thicker wall at a corner.
- Two names can end up in one room.

### A blocked drag

The 12 tries of one movement with `tests/core/fifty-walls.ts`, alternating:

| | Median | 95% |
| --- | --- | --- |
| Without pieces | 9 ms | 11 ms |
| With 60 pieces | 16 ms | 22 ms |

Coverings take 0.3 ms. SC-007 has to be confirmed in the browser once pieces are drawn.

## The chat's phases 4 and 5, merged

2026-12-28, merge `cfca1ca`, without conflicts. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,150 tests pass |
| Page in Chrome, Edge and WebKit | 245 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts` | 10 pass, 95% within 17 to 36 ms |

## Phase 3: furnish a room

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,185 tests pass |
| Page in Chrome, Edge and WebKit | 285 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 99 of 100, then 100 pass. The one that failed passes when repeated, see below |
| `tests/e2e/speed.spec.ts`, still without pieces | 9 of 10 pass. Repeated in full, 10 pass, 95% within 18 to 41 ms |

Every usual size of the 39 kinds was picked and shown in its size in both browsers. All signs were also looked at beside the mockup.

The editor's part was broken on purpose in 17 ways. The tests noticed 11. After more tests, and a correction of guides that stayed on
screen although the piece had been moved away from them, they noticed the other 6 too.

### Two tests of the chat that sometimes read too early

"The plan gets narrower" and the speed "beside the widest chat" failed once each, then passed 15 and 6 times in a row, and with their
whole files. For up to two frames after the chat changes its width, the plan is still drawn at its old place, and a test that reads it at
once finds it there. The commit before this phase does the same. The tests should wait for the plan; they aren't changed here.

## Phase 4: try another layout

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,215 tests pass |
| Page in Chrome, Edge and WebKit | 299 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts`, still without pieces | 10 pass, 95% within 16 to 43 ms |

The browser tests ran from a copy that also had two corrections of the chat's tests, `4069b8f` and `d8a422c` of `prototype/acp-chat`.
Without them, two tests sometimes read the plan too early, and where the real Archi Chat is installed, Chrome asks whether to open it and
takes every click. They aren't in this branch before the chat is merged.

`screen.spec.ts` opens the Assistant panel and looks for tools on ports 47100 to 47109, so the page tests can't run beside other tests
that use these ports either.

The code was broken on purpose in 22 ways. The tests noticed 21, and the last one after a test was added.

A copy ignores the pieces that are entirely above or below it, as the project owner asked. In the mockup, every piece counts.

## Phase 5: see what doesn't fit under a window

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,228 tests pass |
| Page in Chrome, Edge and WebKit | 325 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts`, still without pieces | 10 pass, 95% within 18 to 40 ms |

The browser tests ran from the same kind of copy as in phase 4, with the two corrections of the chat's tests.

The seven acceptance scenarios are in `tests/e2e/covering.spec.ts`. Lowering the piece, in scenario 4, is only covered by a plan that
already has a cabinet of 70 cm, because the height of a piece can't be typed before T060. Its settings only show its sizes until then.

The code was broken on purpose in 20 ways. The tests noticed 17. One more was noticed after a test was added, and the other two were lines
that changed nothing, which are removed.

One difference from the mockup: when an opening is selected, the sign of a piece in front of it moves past the sizes of the opening. In
its usual place it hid the width.

## Phase 6: change the walls of a furnished home

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,241 tests pass |
| Page in Chrome, Edge and WebKit | 333 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts` | 18 pass |

A first run of the assistant and chat tests failed in 15 of 200, while another project's tests kept the computer busy (load of 84 on 11
cores). All 200 passed when they ran again, on the same code. The browser tests ran from the same kind of copy as in phase 4.

The acceptance scenarios are in `tests/e2e/reshape.spec.ts`. The editor already did all of it since phase 2, so T053 only needed tests.

### Speed

With 50 walls, 30 openings and 60 pieces, on a quiet computer. The limit is 50 ms for 95% of the movements.

| Dragged | Half | 95% | All |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 33 ms | 38 ms |
| A partition that others follow | 17 ms | 31 ms | 39 ms |
| A wall held at its limit | 32 ms | 35 ms | 45 ms |
| A window along the outer wall | 16 ms | 31 ms | 34 ms |
| A door from wall to wall | 16 ms | 28 ms | 45 ms |
| The outer wall at the bottom, up to furniture in six rooms | 16 ms | 33 ms | 40 ms |
| A piece through many rooms | 16 ms | 33 ms | 35 ms |
| A piece held where there is no place for it | 16 ms | 31 ms | 33 ms |

Before T054, on a busy computer, a wall held at its limit took 51 ms. The search for the nearest place now looks close by first, and does
less work for each wall. It gave the same places as before for 2,500 random pieces.

The project owner chose to build phase 8 before the trial of T055 and before phase 7.

## Phase 8: use real sizes

2026-12-28, before the trial of T055 and before phase 7, as the project owner chose. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,309 tests pass |
| Page in Chrome, Edge and WebKit | 353 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts` | 18 pass, 95% within 18 to 43 ms |

The five acceptance scenarios are "sizes 1" to "sizes 5" in `tests/e2e/furniture.spec.ts`. Scenario 4 of
`tests/e2e/covering.spec.ts` now also changes the height by typing.

The code of phases 6 and 8 was broken on purpose in 44 ways. The tests noticed 35, and 6 more once tests were added. Two were lines that
changed nothing, which are removed. The last one only makes a search faster.

Good to know for the trial:

- The handle on the back of a piece against a window lies over the middle of that window. A click beside it selects the window.
- When the pointer goes far past a wall, the label with the reason can cover part of the width.
- In a small window, the settings of a piece scroll.

## Phase 7: keep furniture in the project file

2026-12-28, after the owner's trial. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,320 tests pass, after two failures by chance, explained below |
| Page in Chrome, Edge and WebKit | 357 pass, 12 skipped, 2 more because WebKit has no access to files |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts` | 18 pass, 95% within 18 to 36 ms |

The three acceptance scenarios are "furniture 1" and "furniture 2 and 3" in `tests/e2e/files.spec.ts`. The first places one piece of each of
the 39 kinds by hand, offline, changes every setting of one, and finds all of them again with the same marks. The copies that WebKit
downloads are tested with a piece too. Phase 2 already wrote and read pieces, so T057 had nothing to correct.

The code was broken on purpose in 11 ways. The unit tests noticed 9, and the other 2 once they were extended. The browser tests noticed 9 of the 11.

### What the random edits found

`tests/core/long-session.test.ts` failed twice:

- **Too few pieces moved aside**: the test asked for more than 200, and about 1 run in 20 has fewer. Only the test was wrong. It now asks for
  more than 20.
- **Two names in one room**: corrected after phase 10, see "Two names in one room" below. Walls at a very sharp angle can enclose a space that is thinner than the walls, with an
  area below zero. The names of two former rooms can then lie inside its outline. It came once in more than 120 runs of 10,000 edits, and has nothing to do
  with furniture or files. To see it again: seed `-1311124173`, path `"0"`.

## Phase 9: let an assistant furnish

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,361 tests pass |
| Page in Chrome, Edge and WebKit | 357 pass, 12 skipped as before |
| Assistant and chat, Chrome then Edge | 104 and 104 pass |
| `tests/e2e/speed.spec.ts` | 18 pass, 95% within 17 to 38 ms |

The three acceptance scenarios are "furniture 1" to "furniture 3" in `tests/e2e/assistant-changes.spec.ts`. The random test of a user and an
assistant now also holds pieces and types about them while changes arrive, and checks every warning. It passed 8 times in a row.

The code was broken on purpose in 23 ways. The unit tests noticed 22, and the last one once a test was added. The browser tests noticed 4 of 4.

Good to know:

- When a piece takes the id of a deleted one in the same change, it counts as another piece. If it covers a window, the assistant is warned, even if the
  deleted one covered it too.
- The version stays 0.3.0, which only this branch has had. Tools built from it before this phase refuse the new answers, so `archi-mcp.mjs` or
  `archi.mcpb` has to be replaced together with `archi.html`.

## Phase 10: the last checks

2026-12-28. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,361 tests pass |
| Page in Chrome, Edge and WebKit | 363 pass, 12 skipped as before |
| Assistant and chat, Chrome then Edge | 104 and 104 pass |
| `tests/e2e/speed.spec.ts` | 18 pass, 95% within 17 to 41 ms |

### Beside the mockup

A new test in `tests/e2e/screen.spec.ts` opens the mockup beside Archi at 1,440 and 1,000 pixels, does the same in both, and compares the words, the
places, the letters and the colours: the rail, the title of each panel, the eight types of room, their pieces with their signs and usual sizes, the settings
of a piece, and the reason why it is too high. The plan with its amber marks was compared on screenshots.

Corrected:

- The settings of a piece had larger names, further apart. Units were lighter, also in the settings of walls and openings.
- The title of a panel moved by 4 pixels between Build and Furnish.
- Going back with Shift+Tab could leave a control under the title of a panel that scrolls, in the furniture list since phase 3. The first round of
  tests found it in the settings. `tests/e2e/furniture.spec.ts` now checks it in both.

Different on purpose:

- The usual size of a piece is at the right of its button and stays on one line, as in Build.
- The rail has no Decorate and no Networks, and the view bar no 2D and 3D, until they do something. The top bar has the menu of the project.
- In a wide window, the mockup leaves space on the right for its own pretend assistant, so its plan is a little smaller.
- The button of the settings stays dark while they are open.
- Around a selected piece that covers something, the amber line stays visible. The label by the pointer and the round handle leave its sizes readable.
- A copy ignores the pieces that are entirely above or below, as noted in phase 4.

The code was broken on purpose in 4 ways, and the test noticed each.

### Random edits (SC-006)

The test of `tests/core/random-edits.test.ts` ran 4 times with 10,000 series of 5 to 40 edits, instead of its usual 2,500. No failure.

| Run | Edits asked | Accepted | Refused | Pieces placed | Pieces moved aside | Plans where something is covered |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 121,607 | 59,716 | 45,875 | 7,387 | 1,640 | 6,877 |
| 2 | 123,789 | 60,581 | 47,040 | 7,474 | 1,625 | 6,637 |
| 3 | 122,193 | 59,983 | 46,180 | 7,564 | 1,585 | 6,514 |
| 4 | 122,601 | 60,016 | 46,214 | 7,609 | 1,602 | 6,649 |

The rare case of two names in one room, described in phase 7, didn't come up. It was corrected afterwards, see below.

### Quickstart

| Part | Result |
| --- | --- |
| Check the shared layer | `npm test -- agent`: 17 tests pass |
| Check by hand, 1 to 21 | All as expected, by a script with real pointer gestures, on `dist/archi.html` opened as a file. No dialog |
| Saving, offline | 3 and 4 by the same script: only the base cabinet and its window are marked, and the example of openings is refused with "This project uses format 2. This version of Archi opens format 3." 1 and 2 are "furniture 1" in `tests/e2e/files.spec.ts` |
| With an assistant | Each request is made by a test client, in `assistant-changes`, `assistant-selection` and `assistant-control`. Not tried with a real assistant |
| Feel, people | For the project owner: T077 to T079 |

In check 17, two of the four walls were dragged before the bed had no space left.

### Trials by the project owner

| Task | Result so far |
| --- | --- |
| T077, an assistant furnishes a bedroom (SC-009) | 2026-12-28 and 29, with Codex 0.175.0 and GPT-6.2-Sol at medium effort. Fewer than 10 tries, all good: "Impressive!" Open until there are 10 |
| T078, people who have never used Archi (SC-001, SC-003, SC-010) | Not done yet |
| T079, the feel beside the mockup (SC-011) | Not done yet |

The bedroom is 420 by 360 cm, with a window of 120 cm that starts at 60 cm, and a door in the opposite wall.

## Two names in one room

Corrected on 2026-12-29. Between walls that meet at a very sharp angle, the inside faces can cross. The outline is then turned inside out there, and
lies over the room next door, so one place was in two rooms. Names now count only where an outline goes around them the right way (`surrounds` in
`src/core/plan/vector.ts`). A name in such a crossed tip belongs to no room, and is kept out of sight like that of an open room.

| Part | Result |
| --- | --- |
| Tests | Three in `tests/core/rooms.test.ts`, with four walls. The one about two names fails with the old rule |
| The seed of phase 7, `-1311124173`, path `"0"` | Passes |
| Random edits | 255 series in 6 runs, 760,778 plans. The old rule, asked about the same plans, finds two names in one room in 84 of them, the new one in none |
| All checks | `npm run check` clean; 1,106 + 258 unit tests; page tests 363 pass, 12 skipped; speed 18 pass; assistant and chat 104 pass in Chrome. The round was stopped before Edge, which is part of the round after the merge of the chat |

## The finished chat, merged

2026-12-29: `b919bae` of `prototype/acp-chat`, with pictures and files, the installation and the licence. `README.md`, `package-lock.json` and
`src/ui/App.tsx` had conflicts, where both sides had added lines in the same place. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,375 tests pass |
| Page in Chrome, Edge and WebKit | 365 pass, 12 skipped |
| Assistant and chat, Chrome then Edge | 116 and 116 pass |
| `tests/e2e/speed.spec.ts` | 18 pass, 95% within 17 to 42 ms |

Not tried since the merge: the real Archi Chat with the real Codex. Archi is version 0.3.0 now, so Archi Chat has to be installed again first.
