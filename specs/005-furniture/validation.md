# Validation: Furniture

**Guide**: [quickstart.md](quickstart.md). This grows with every phase.

## Before furniture

Commit `18747dc`, 2026-12-28, on a computer where other programs were running (load 14 to 16).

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

The project owner agreed on 2026-12-28 to start before the chat is merged. The branch starts from `18747dc`, with phase 3 of the chat but not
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

2026-12-28, merge `93deeb4`, without conflicts. `npm run check` passes.

| | Result |
| --- | --- |
| `npm test` | 1,150 tests pass |
| Page in Chrome, Edge and WebKit | 245 pass, 10 skipped as before |
| Assistant and chat, Chrome then Edge | 100 and 100 pass |
| `tests/e2e/speed.spec.ts` | 10 pass, 95% within 17 to 36 ms |
