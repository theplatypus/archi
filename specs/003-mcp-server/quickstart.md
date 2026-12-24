# Quickstart: Check That the MCP Server Works

**Spec**: [spec.md](spec.md) | **Tools**: [contracts/tools.md](contracts/tools.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

`npm run check`, `npm test` and `npm run test:e2e` must pass first.

## What the tests cover without an assistant

`npm run test:e2e -- assistant` starts the built tools with a real MCP client, and the built page from disk in Chrome and Edge. Expect:

- the tools listed, each with a description, inputs and hints
- a connection with the right code, and none with a wrong code, a wrong proof, another version, or from a page that pretends to be Archi
- for each write tool, one accepted call seen in the page and undone, and one refused call that leaves the plan as it was
- "Look only", an outdated version, a change during a drag, after 10 seconds, and after opening another project
- two tools started at once, and every port taken
- websites and programs that try to get in without the code, or pass messages on
- no request from the page before the panel is open

## Set up

```bash
npm run build
```

- **ChatGPT for Mac or Windows**, which Archi is tested with. Then quit it and open it again:

```bash
codex mcp add archi -- "$(which node)" "$PWD/dist/archi-mcp.mjs"
```

  Without the `codex` command: **Settings**, **MCP servers**, **Add server**, **STDIO**, with the same command.
- **Claude Desktop** (not tested yet): open `dist/archi.mcpb` and confirm.
- **Claude Code**:

```bash
claude mcp add archi -- node "$PWD/dist/archi-mcp.mjs"
```

## Check by hand

Use the built `dist/archi.html`, opened with a double click, with a real assistant beside it.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Archi and draw for a minute | Nothing mentions an assistant, except the button |
| 2 | Ask the assistant about the plan | It says how to connect |
| 3 | Click **Assistant**, **Copy**, paste into the assistant | Archi asks, with the assistant's name |
| 4 | Click **Connect**, ask how large the room is | The right area, from the plan on screen |
| 5 | Ask for a bathroom of 2 by 3 metres with a door | It appears, highlighted, with a message |
| 6 | Point at undo, then click it once | It names the change and the assistant. The plan is as before |
| 7 | Drag a wall that the assistant added | It moves freely. No padlock |
| 8 | Select a wall, ask for a window "in this wall" | It goes in that wall, which stays selected |
| 9 | Lock a wall, ask to move it | The assistant says that it is locked |
| 10 | Ask for a change, and drag a wall meanwhile | The drag isn't disturbed. The change comes after it |
| 11 | Open a size field, type, and ask for a change | The text stays |
| 12 | Move a wall, then ask the assistant to undo its last change | It says that the last change isn't its own |
| 13 | Choose **Look only**, ask for a change, then about the plan | Refused, then answered |
| 14 | Open a second Archi, connect it | The first one says that it is disconnected |
| 15 | Quit the assistant | Archi says so. The plan and undo stay |
| 16 | Save, close, reopen | The assistant's changes are there |

**Without the internet**: disconnect, then run the tests above, which use a local client (SC-007).

**Safari and Firefox**: steps 3 to 6. If a browser asks whether Archi may reach programs on this computer, note its words in
`validation.md`.

## Check with people and real assistants

- SC-001: someone without technical knowledge, with Claude Desktop, only the README, and a clock.
- SC-002: ten new conversations with the sentence of SC-002, from the starting room. This uses the project owner's AI account, so it runs only
  after their agreement.
