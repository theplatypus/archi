# Validation: MCP Server

**Date**: 2026-12-24. **Guide**: [quickstart.md](quickstart.md)

**Status**: in progress. Phase 1 waits for the project owner's check in Claude Desktop and their browsers.

## Before any change (T001)

528 core and editor tests and 240 browser tests passed, with 10 skipped. `archi.html` was 516,764 bytes.

Speed with 50 walls and 30 openings, 60 movements for each drag, in the full test run:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 15 ms | 31 ms | 46 ms |
| A partition that others follow | 16 ms | 33 ms | 47 ms |
| A wall held at its limit | 31 ms | 41 ms | 54 ms |
| A window along the outer wall, past others | 16 ms | 31 ms | 37 ms |
| A door from wall to wall | 15 ms | 21 ms | 25 ms |

## Packages (T002, T003)

The project owner agreed to the five packages on 2026-12-24. They brought 12 others: `@modelcontextprotocol/core` and
`@opentelemetry/api` for the tools, and ten small ones for the tests. All have the licence Apache-2.0, MIT or ISC, none runs
a script when installed, and `npm audit` finds nothing.

## First contact (T005 to T008)

`archi.html` hasn't changed by a byte. The tools are one file of 1.1 MB, and 0.25 MB once packed for Claude Desktop.

Tried with `tests/manual/reach.html` opened from disk, in browsers driven by a test tool, and the built tools started by an
MCP client with Node 20.17, 22.17 and 24.11:

| Browser | Finds the tools | Connects in |
| --- | --- | --- |
| Chrome 159 | Yes, also when they start after the page | 2 ms |
| Edge 159 | Yes, the same | 3 ms |
| WebKit 27.2 | Yes, the same | 7 ms |

## By the project owner (T009)

| Where | Result |
| --- | --- |
| Claude Desktop | **To do** |
| Chrome | **To do** |
| Edge | **To do** |
| Safari | **To do** |
| Firefox | Not on this computer |
