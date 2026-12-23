# Validation: Doors and Windows

**Guide**: [quickstart.md](quickstart.md)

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
