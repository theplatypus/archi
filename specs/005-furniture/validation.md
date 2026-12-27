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
