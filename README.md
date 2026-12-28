# Archi

Draw a home in 2D, reshape it by dragging its walls, and furnish it. Archi is one HTML file that runs in the browser: no
account, no server, no internet connection. Projects are files on your own computer.

An AI assistant that you already use, such as ChatGPT or Claude, can also look at your plan and change it, if you
[connect it](#use-archi-with-an-assistant). Archi works without one.

3D is planned, and not there yet.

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
- Furnishes rooms with 39 kinds of furniture in their usual sizes, sorted by type of room. A kitchen cabinet, for example, is one
  click for 30 to 120 cm. Move, turn, copy and resize pieces by dragging or typing
- Turns the back of a piece to the wall and lines it up with its neighbours. When a wall reaches a piece, it moves aside
- Knows heights. Furniture that is too high for a window or stands in front of a door is marked, never refused
- Undoes and redoes everything, and saves to an `.archi` file

## Build and open it

You need [Node 24](https://nodejs.org). Only the first command uses the internet.

```bash
npm install
npm run build
```

This makes four files in the `dist` folder:

| File | Is |
| --- | --- |
| `archi.html` | Archi. Double-click it |
| `archi.mcpb` | Archi's tools for Claude Desktop |
| `archi-mcp.mjs` | The same tools for ChatGPT and other assistants |
| `archi-chat.mjs` | Lets the chat in Archi talk to Codex. Not finished: it can't be installed yet |

In Chrome and Edge, saving updates the same file. Other browsers, such as
Safari, download a new copy each time.

The project file is now in format 3, which holds furniture. Projects saved before, in format 1 or 2, can't be opened any
more: until version 1.0, Archi doesn't convert older files.

## Use Archi with an assistant

You can say "add a bathroom of 2 by 3 metres with a door" or "furnish the bedroom" to your assistant, and see it appear in
Archi. When a piece covers a window or a door, the assistant is told why. You need an
assistant installed **on your computer**: one that only runs in a browser or on a phone can't reach Archi.

### 1. Add Archi's tools, once

**ChatGPT for Mac or Windows**

1. Install [Node.js](https://nodejs.org), with the button for your computer. It runs Archi's tools, and there is nothing to set
   up in it.
2. Put `archi-mcp.mjs` in a folder where it can stay, such as Documents.
3. Copy the full path of that file. On a Mac, click on it and press ⌥⌘C. On Windows, right-click it, choose
   **Copy as path**, and later remove the quotes at both ends.
4. In ChatGPT, open **Settings**, then **MCP servers**, then **Add server**. Give the name `archi`, choose **STDIO**, and fill in:

   | | Mac | Windows |
   | --- | --- | --- |
   | Command | `/usr/local/bin/node` | `C:\Program Files\nodejs\node.exe` |
   | Argument | The path that you copied | The path that you copied |

5. Save, then quit ChatGPT completely and open it again.

If Node.js was installed in another way, `which node` in a terminal gives the command on a Mac, and `where node` on Windows.

**Claude Desktop**

Double-click `archi.mcpb` and confirm. Nothing else has to be installed. Some companies don't allow such extensions.

**Claude Code**

```bash
claude mcp add --scope user archi -- node "/full/path/to/archi-mcp.mjs"
```

**Another assistant**

Any assistant that can run a local MCP server works. Give it the command `node`, version 20 or later, with the full path of
`archi-mcp.mjs` as its only argument.

### 2. Connect it to your plan

1. Open Archi and click **Assistant** at the top.
2. Click **Copy**, and paste the sentence into your assistant.
3. Archi asks whether it may connect. Choose **Look and change** or **Look only**, then click **Connect**.

From then on, just ask. Click on a wall, a door, a window or a piece of furniture to talk about "this one". Each change shows its name and the
assistant's, and undo takes it back. The code works once, so take a new one each time you open Archi.

### What the assistant can see

- Once you have clicked **Connect**, it can read the whole plan that is open, the name of the project and what is selected.
  It may send them to the AI service it uses, like everything else you tell it.
- It can't open, save or delete files, and it sees nothing before you connect or after you disconnect.
- The tools only talk to Archi, on your computer. They work without the internet, even if your assistant doesn't.

### When it doesn't work

| What you see | Do |
| --- | --- |
| The assistant doesn't know Archi | Quit it completely, not only its window, and open it again. Then check the command and the path |
| Nothing happens in Archi after you gave the code | Keep the **Assistant** panel open, and say the sentence again |
| Archi says that the browser doesn't let it reach your assistant | Allow it in the settings of the page, on the left of its address |
| Archi or the assistant says that a version is older | Replace that one with the file from the same version of Archi, then open it again |
| The assistant says that too many assistants use the tools | Quit the other ones, then open it again |

### Remove it

Click **Disconnect** in Archi to end a connection. To remove the tools, delete `archi` from **MCP servers** in ChatGPT's settings
or from the extensions in Claude Desktop's settings. In Claude Code, run `claude mcp remove --scope user archi`. Then delete the file.

## On which computers

Archi is made for a computer with a mouse or trackpad and a keyboard, in a window at least 760 pixels wide.

## Work on it

| Command | Does |
| --- | --- |
| `npm run dev` | Opens Archi and reloads it on every change |
| `npm run check` | Types and lint |
| `npm test` | Tests of the core, the editor and the tools for assistants, including 10,000 random edits by one, and 10,000 by a user and an assistant in turn |
| `npm run test:e2e` | Builds, then makes real gestures in Chrome, Edge and WebKit, with and without an assistant |

The browser tests use the Chrome and Edge installed on your computer, and WebKit, which
`npx playwright install webkit` downloads once.

## How it is made

| Folder | Holds |
| --- | --- |
| `src/core` | The plan, the commands that change it, undo, and the project file. No browser and no React |
| `src/editor` | What the user is doing: dragging, drawing, snapping, typing |
| `src/ui` | What is on screen, one folder per zone |
| `src/bridge` | What Archi and the tools for assistants say to each other, and how they check the code |
| `src/mcp` | The tools for assistants, one for each command. They run beside Archi, and hold no plan |

Every change to a plan goes through one list of commands, described in
[commands.md](specs/001-draw-and-reshape/contracts/commands.md), with those
[for doors and windows](specs/002-doors-and-windows/contracts/commands.md) and
[for furniture](specs/005-furniture/contracts/commands.md). The screen and the tools for assistants both
use it. To add a command, write it in `src/core/commands`, add it to `registry.ts`, and add it to
`tests/core/random-actions.ts` and `tests/e2e/assistant-changes.spec.ts`. Its tool comes by itself.

Archi is specified before it is built, with [Spec Kit](https://github.com/github/spec-kit):

- [Constitution](.specify/memory/constitution.md): the principles every change follows
- [Screen design](design/README.md): the approved mockup
- [Draw and reshape](specs/001-draw-and-reshape/spec.md): the first feature, with its plan, contracts and tasks
- [Doors and windows](specs/002-doors-and-windows/spec.md): the second one
- [Tools for assistants](specs/003-mcp-server/spec.md): the third one, with [every tool](specs/003-mcp-server/contracts/tools.md)
- [Furniture](specs/005-furniture/spec.md): the fifth one, with the current
  [project file](specs/005-furniture/contracts/project-file.md)
