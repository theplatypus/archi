# Prototype: a chat in Archi, answered by your own agent

Not part of the product. It shows that a chat in the page can use the agent that the user already has, over the
[Agent Client Protocol](https://agentclientprotocol.com) (ACP), here Codex with its ChatGPT sign-in.

```text
Chat in the page ─WebSocket─▶ helper ─ACP─▶ codex-acp ─▶ Codex ─▶ OpenAI
        ▲                       ▲                          │
        └── src/mcp/door.ts ────┴──── tools.ts ◀────MCP────┘
```

## Try it

Needs Node 24, and Codex 0.166 or later, signed in (`codex login`). Requests count towards your ChatGPT plan.

```bash
npm install                                        # in the root of the project
cd prototype/acp-chat
npm install --omit=optional --ignore-scripts       # leaves out a second copy of Codex
npm start
```

Open the address that it prints, with the part after `#`. `ARCHI_LOG=1 npm start` shows what the agent does.
`npm run probe` asks the agent which tools it has, and to try others.

## Files

| File | Does |
| --- | --- |
| `Chat.tsx`, `page.tsx` | Archi as it is, and the chat beside it |
| `helper.ts` | Serves the page on this computer only, and holds the connection to the plan |
| `agent.ts` | Starts the agent and speaks ACP. Only `codex()` and `isArchi()` know Codex |
| `tools.ts` | Archi's MCP tools, which pass requests on to the helper |

## Learned

- Codex starts an MCP server twice for one session. Archi's code works once, so the tools can't hold the connection.
- Codex keeps the MCP servers of the user's own settings unless each is switched off, some of which run code.
- A request for permission only has the id of a call. Which tool it is was said before, in `tool_call`.
- The adapter takes a message that starts with `/` for one of its own commands.
