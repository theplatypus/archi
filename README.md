# Archi

Draw a home in 2D, reshape it by dragging its walls, furnish it, and see it in 3D. Archi is one HTML file that runs in the browser: no
account, no server, no internet connection. Projects are files on your own computer.

An AI assistant can also look at your plan and change it, if you want: Codex
[in a chat beside the plan](#talk-to-codex-beside-your-plan), or ChatGPT, Claude and others
[from their own app](#use-archi-with-an-assistant). Archi works without one.

## What it does

- Starts from a rectangle, an L-shape or a blank plan
- Draws walls and partitions, with typed lengths and snapping
- Drags walls and corners. Nothing is locked unless you lock it
- Shows inside and outside sizes. Click one to type another
- Splits, locks, thickens and deletes walls
- Names rooms and gives their areas
- Holds up to 20 floors, from basements to attics, in one project. A new one can start with the same outside walls. The next floor shows faded under
  the one you draw, and its walls attract yours. Each floor has its own name, ceiling height and thickness
- Divides a floor into levels: lower a whole room by typing its height, or draw a step around a platform or a sunken part. The plan says how high each
  one is, and which side of a step or a door is lower
- Places doors, windows and plain openings, slides them along a wall or onto another, and resizes them by dragging or
  typing. Doors are single, double or sliding
- Shows how each window opens, and lets you choose: one leaf, two leaves, sliding, tilting or fixed, to which side, and whether its leaves
  also tilt. A new one opens into the room. At 0 cm above the floor, a window is a French window
- Keeps openings at their place when walls move, and pushes them aside only when it has to
- Furnishes rooms with 39 kinds of furniture in their usual sizes, sorted by type of room. A kitchen cabinet, for example, is one
  click for 30 to 120 cm. Move, turn, copy and resize pieces by dragging or typing
- Turns the back of a piece to the wall and lines it up with its neighbours. When a wall reaches a piece, it moves aside
- Keeps doors and windows where they are in the wall when a floor beside them goes up or down. Their settings say how high they are above it
- Knows heights. Furniture stands on its level. What is too high for a window or for the ceiling, or stands in front of a door, is marked, never refused
- Shows the home in 3D, with its floors, levels, openings and furniture at their real heights. Turn it, tilt it and zoom. Walls in the way fade. In 3D,
  select things and change their settings, and move a piece with the three arrows on it. Go inside to stand in a room and walk through the doors
- Undoes and redoes everything, and saves to an `.archi` file

## Online, or on your own computer

| | On your own computer | Online |
| --- | --- | --- |
| Is | One file that you build and open. It works without the internet | A web page. Nothing to install |
| Drawing, furnishing, project files | The same | The same. Files also stay on your computer |
| Assistants | Those with an app on your computer, and Codex in a chat beside the plan. Archi has no server | Also those that run on a website, through Archi's server, which keeps nothing of your plan |
| Get it | [Build it](#build-and-open-it), once | Open <https://archi.theplatypus.workers.dev>, or [host it yourself](#host-it-online-yourself) |

What this means for your data is in the [privacy notice](PRIVACY.md).

## Build and open it

You need [Node 24](https://nodejs.org) and git. Only the first three lines use the internet.

```bash
git clone https://github.com/theplatypus/archi.git
cd archi
npm install
npm run build
```

This makes these files in the `dist` folder. The folder `online` in it is only for [hosting Archi](#host-it-online-yourself).

| File | Is |
| --- | --- |
| `archi.html` | Archi. Double-click it |
| `archi.mcpb` | Archi's tools for Claude Desktop |
| `archi-mcp.mjs` | The same tools for ChatGPT and other assistants |
| `archi-chat.mjs` | Lets the chat in Archi talk to Codex, once it is [installed](#talk-to-codex-beside-your-plan) |

In Chrome and Edge, saving updates the same file. Other browsers, such as
Safari, download a new copy each time.

The project file is now in format 6, which has steps, the heights of levels, and the height of every opening in its wall. Projects saved before, in
format 1 to 5, can't be opened any more: until version 1.0, Archi doesn't convert older files.

3D needs a browser that can use the graphics of your computer (WebGL 2), as Chrome, Edge, Firefox and Safari do. When it can't, Archi says so and everything
else works. Which way the home turns when you drag it is in **Settings…**, in the menu of the project.

## Talk to Codex beside your plan

Write "add a bathroom of 2 by 3 metres with a door" in a chat in Archi, and see it appear. Codex answers, with your own
ChatGPT account. Archi has no account and no key of its own.

You need:

- A Mac, with Chrome or Edge
- The [ChatGPT app](https://chatgpt.com/download), which brings Codex
- A ChatGPT account. It was only tried with a paid plan
- Archi, built on this computer with `npm install`, then `npm run build`

### Install it, once

In a terminal, in the folder of Archi:

```bash
npm run install-chat
```

This puts a small application, Archi Chat, in the Applications folder of your user. Archi opens it when you start a chat, and it
closes by itself afterwards. If Archi was waiting, click **Try again** there.

### Start a chat

1. Open Archi, click **Assistant** at the top, then **Here, next to my plan**.
2. The browser asks whether to open Archi Chat. Allow it. It may ask each time.
3. The first time, a window of Archi Chat shows four characters. If the chat shows the same ones, click **Allow**.
4. The first time, click **Continue with ChatGPT**, and sign in on OpenAI's page.
5. Choose **Look and change** or **Look only**.

From then on, just write. Click on a wall, a door, a window, a piece of furniture, a step or the height of a level to talk about "this one". Undo takes back what Codex did.

With the paper clip, you can add up to 5 pictures or text files to a message, such as a photo of a sketch. You can also drop or
paste them on the chat. A PDF can't be read: take a picture of the page.

### What Codex can see and do

- Once you have agreed, your messages, the files you add and the whole plan go to OpenAI. The chat uses the limits of your ChatGPT plan.
- Codex only gets Archi's tools here. Archi switches off the others, such as reading your files, running commands and searching the web.
- Before a photo is sent, Archi makes it smaller and leaves out what the phone has hidden in it, such as the place.
- The conversation is gone when you close the chat. OpenAI may keep it, as with ChatGPT.
- Archi never sees your password. OpenAI gives Archi Chat a pass, which stays in a file that only your user can read, in
  `~/Library/Application Support/Archi Chat`.

All of it is in the [privacy notice](PRIVACY.md). Archi is an independent project: it isn't made, endorsed or sponsored by OpenAI.

### When the chat doesn't work

- **"Archi Chat isn't on this computer yet"**, but it is: click **Try again**, and allow the browser to open it.
- **"Archi and Archi Chat don't match"**: after each new version of Archi, run `npm run build`, then `npm run install-chat` again.
- **Archi Chat can't find Node any more**: run `npm run install-chat` again, also after an update of Node.
- **"The browser keeps Archi from this computer"**: allow it in the settings of the page, on the left of its address.

### Remove the chat

```bash
npm run install-chat -- remove
```

This signs you out at OpenAI, and removes the application with everything it has kept. Archi itself goes on working.

## Use Archi with an assistant

You can say "add a bathroom of 2 by 3 metres with a door" or "furnish the bedroom" to your assistant, and see it appear in
Archi. When a piece covers a window or a door, the assistant is told why. You need an
assistant installed **on your computer**: one that only runs in a browser or on a phone can't reach this Archi, only the [online one](#online-or-on-your-own-computer).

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

From then on, just ask. Click on a wall, a door, a window, a piece of furniture, a step or the height of a level to talk about "this one". Each change shows its name and the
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

## Host it online yourself

You can put Archi on a web address of your own, for your association or your company, with everything that assistants need. You don't need an
account at Cloudflare: its program [workerd](https://github.com/cloudflare/workerd), which is open source and comes with `npm install`, runs on your own computer or server.

You need:

- A computer with Mac or Linux that is always on and can be reached from the internet, with [Node 24](https://nodejs.org)
- A web address that leads to it, used for nothing else. Browsers give everything at one address the same rights
- A web server that brings HTTPS, such as [Caddy](https://caddyserver.com). Assistants on the web only accept addresses with HTTPS

### 1. Say who you are

In `PRIVACY.md`, change the part "Archi online". It says who runs the page, whom to write to, which company the server is at, and where
data is kept. As it is, it names the maker of Archi and Cloudflare, which would be wrong for yours. The privacy page of your Archi is
made from it.

If you change Archi, its licence asks you to offer your source to the people who use it. Publish it, and give its address in `package.json`, as
`"repository": "https://…"`, in place of the one of Archi. The menu of Archi then links to it. Commit before you build, because the link names the commit.

### 2. Build and start it

```bash
npm install
npm run build
npm run host
```

Page and relay now answer at <http://127.0.0.1:8787>, for this computer only. The program has to keep running, for example as a service of
your system. Ctrl+C stops it. A service has to send the same signal, `SIGINT` (`KillSignal=SIGINT` for systemd), because with the usual one it waits until
every page is closed. While it is stopped, people can go on drawing in a page that is open, without their assistant.

### 3. Put HTTPS in front

With Caddy, this is the whole `Caddyfile`. Caddy gets the certificate by itself, if the ports 80 and 443 can be reached:

```text
archi.example.org {
    reverse_proxy 127.0.0.1:8787 {
        header_up CF-Connecting-IP {remote_host}
    }
}
```

With another web server, take care of these:

- It passes on WebSockets, and the `Host` that the visitor asked for
- It sets the header `CF-Connecting-IP` to the address of the visitor, in place of one that the visitor sent. The relay needs it to hold back somebody who
  tries codes. Without it, there is no limit for each visitor
- It writes no list of visits, or your privacy notice says so

Assistants then use `https://archi.example.org/mcp`. The page shows the address by itself.

### Settings, and new versions

- To stop assistants and keep the page, set `RELAY` to `off` in `workerd.jsonc`, and start it again.
- `MOST_A_DAY` there is how many requests are answered in a day.
- `workerd` keeps connections in the folder `.workerd`, never a plan. Small files of old ones stay there, so delete the folder now and then while the program is
  stopped. People only have to connect again.
- For a new version, get its source, build, and start again. Open pages connect again by themselves if that takes less than 2 minutes.
- The makers of `workerd` say that it isn't a sandbox for programs that you don't trust. Here it only runs Archi's.

You are responsible for your copy: for the data of the people who use it, and for what the law of your country asks of a website.

## Work on it

| Command | Does |
| --- | --- |
| `npm run dev` | Opens Archi and reloads it on every change |
| `npm run online` | Builds, then runs the online page and its relay on this computer. Nothing goes online |
| `npm run check` | Types and lint |
| `npm test` | Tests of the core, the editor and the tools for assistants, including 10,000 random edits by one, and 10,000 by a user and an assistant in turn |
| `npm run test:e2e` | Builds, then makes real gestures in Chrome, Edge and WebKit, with and without an assistant |
| `npm run probe` | Asks the real Codex 20 times to do what it must not. Uses your ChatGPT plan |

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
| `src/relay` | The relay between the online page and assistants, with the tools of `src/mcp`. It keeps no plan |
| `src/chat` | Archi Chat, the program between the chat and Codex. `app` has the application around it |

Every change to a plan goes through one list of commands, described in
[commands.md](specs/001-draw-and-reshape/contracts/commands.md), with those
[for doors and windows](specs/002-doors-and-windows/contracts/commands.md),
[for furniture](specs/005-furniture/contracts/commands.md),
[for how windows open](specs/007-window-openings/contracts/commands.md),
[for floors](specs/008-several-levels/contracts/commands.md) and
[for levels](specs/008-several-levels/part-b/contracts/commands.md). The screen and the tools for assistants both
use it. To add a command, write it in `src/core/commands`, add it to `registry.ts`, and add it to
`tests/core/random-actions.ts` and `tests/e2e/assistant-changes.spec.ts`. Its tool comes by itself.

Archi is specified before it is built, with [Spec Kit](https://github.com/github/spec-kit):

- [Constitution](.specify/memory/constitution.md): the principles every change follows
- [Screen design](design/README.md): the approved mockup
- [Draw and reshape](specs/001-draw-and-reshape/spec.md): the first feature, with its plan, contracts and tasks
- [Doors and windows](specs/002-doors-and-windows/spec.md): the second one
- [Tools for assistants](specs/003-mcp-server/spec.md): the third one, with [every tool](specs/003-mcp-server/contracts/tools.md)
- [A chat in Archi](specs/004-assistant-chat/spec.md): the fourth one, with [what limits the agent](specs/004-assistant-chat/contracts/agent.md)
- [Furniture](specs/005-furniture/spec.md): the fifth one
- [Archi online](specs/006-online-version/spec.md): the sixth one, with [what page and relay say to each other](specs/006-online-version/contracts/relay.md)
- [How windows open](specs/007-window-openings/spec.md): the seventh one
- [Floors and levels](specs/008-several-levels/spec.md): the eighth one, with the current
  [project file](specs/008-several-levels/part-b/contracts/project-file.md)

## Licence

Copyright © 2026 Nicolas Bloyet.

Archi is free software under the [GNU Affero General Public License, version 3](LICENSE). You may use it, change it, share it, sell it
and host it. If you pass it on, or let people use your changed version over a network, you have to offer them its source under the same
licence. It comes without any warranty. The packages that Archi uses keep their own licences,
which are at the top of each built file.

Archi is an independent project. It isn't made, endorsed or sponsored by OpenAI, Anthropic or any other company behind an assistant. What
happens with your data is in the [privacy notice](PRIVACY.md).
