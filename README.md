# Archi

Draw a home in 2D and reshape it by dragging its walls. Archi is one HTML file that runs in the browser: no
account, no server, no internet connection. Projects are files on your own computer.

3D, furniture and control by AI agents through MCP are planned, and not there yet.

## What it does

- Starts from a rectangle, an L-shape or a blank plan
- Draws walls and partitions, with typed lengths and snapping
- Drags walls and corners. Nothing is locked unless you lock it
- Shows inside and outside sizes. Click one to type another
- Splits, locks, thickens and deletes walls
- Names rooms and gives their areas
- Places doors, windows and plain openings, slides them along a wall or onto another, and resizes them by dragging or
  typing. Doors are single, double or sliding
- Keeps openings at their place when walls move, and pushes them aside only when it has to
- Undoes and redoes everything, and saves to an `.archi` file

## Build and open it

You need [Node 24](https://nodejs.org). Only the first command uses the internet.

```bash
npm install
npm run build
```

Then double-click `dist/archi.html`. In Chrome and Edge, saving updates the same file. Other browsers, such as
Safari, download a new copy each time.

The project file is now in format 2, which holds doors and windows. Projects saved in format 1, before them, don't open
any more: until version 1.0, Archi doesn't convert older files.

Archi is made for a computer with a mouse or trackpad and a keyboard, in a window at least 760 pixels wide.

## Work on it

| Command | Does |
| --- | --- |
| `npm run dev` | Opens Archi and reloads it on every change |
| `npm run check` | Types and lint |
| `npm test` | Tests of the core and the editor, including 10,000 random edits |
| `npm run test:e2e` | Builds, then makes real gestures in Chrome, Edge and WebKit |

The browser tests use the Chrome and Edge installed on your computer, and WebKit, which
`npx playwright install webkit` downloads once.

## How it is made

| Folder | Holds |
| --- | --- |
| `src/core` | The plan, the commands that change it, undo, and the project file. No browser and no React |
| `src/editor` | What the user is doing: dragging, drawing, snapping, typing |
| `src/ui` | What is on screen, one folder per zone |

Every change to a plan goes through one list of commands, described in
[commands.md](specs/001-draw-and-reshape/contracts/commands.md), with those
[for doors and windows](specs/002-doors-and-windows/contracts/commands.md). The screen uses it today, and MCP tools will use
the same one. To add a command, write it in `src/core/commands`, add it to `registry.ts`, and add it to
`tests/core/random-actions.ts`.

Archi is specified before it is built, with [Spec Kit](https://github.com/github/spec-kit):

- [Constitution](.specify/memory/constitution.md): the principles every change follows
- [Screen design](design/README.md): the approved mockup
- [Draw and reshape](specs/001-draw-and-reshape/spec.md): the first feature, with its plan, contracts and tasks
- [Doors and windows](specs/002-doors-and-windows/spec.md): the second one, with the current
  [project file](specs/002-doors-and-windows/contracts/project-file.md)
