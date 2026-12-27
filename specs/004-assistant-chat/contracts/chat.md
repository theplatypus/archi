# Contract: Between the Page and the Chat's Helper

Private to Archi: both ends always have the same version. The definitions are in `src/bridge/chat.ts`.

```text
Chat in the page ──WebSocket on 127.0.0.1──▶ Archi Chat ──ACP──▶ adapter ──▶ Codex ──▶ OpenAI
       ▲                                       (helper) ◀───── Archi's tools ◀──MCP──┘
       └────── connection to the plan ────────────┘
               (bridge.md of the assistant feature, unchanged)
```

## Starting the helper

1. Only after the user has chosen "Here, next to my plan" (FR-023), the page knocks on the ports 47120 to 47124.
2. When nothing answers, or only programs that turn out not to be the helper, it opens `archi-chat:start`, and knocks every half second.
3. After 10 seconds without an answer, the chat says that the helper is missing.

The link has no other form and no parameters. Anything else in it is ignored, because any website can open it.
A second start finds the first one and ends. The helper ends 2 seconds after its last connection.

## The door

- Listens on `127.0.0.1` only. Answers a web request with an empty `204`.
- Accepts a WebSocket when `Host` is its own address and `Origin` is `null` or, in development, a `localhost` address.
- At most 5 connections, and one conversation each. A connection without proof ends after 10 seconds, or 2 minutes while the user is asked.
- Before the proof, a message has at most 10,000 characters. Afterwards, 30 MB.

## Messages

JSON, checked with a schema at both ends. Anything unknown closes the connection.

| From | Message | Fields |
| --- | --- | --- |
| Page | `hello` | `version`, `nonce`, `pairing`: its number, or nothing |
| Helper | `hello` | `version`, `nonce`, `proof`, or `unknown`: the page has to be paired |
| Page | `proof` | `proof` |
| Page | `pair` | `sign`: four characters, also shown in the chat |
| Helper | `paired` | `pairing`, `key` |
| Page | `start` | `code`: the code of the connection to the plan |
| Helper | `missing` | `what`: `agent`, `agent-old` or `sign-in` |
| Page | `sign-in` | Opens the page of the AI service in the browser |
| Helper | `ready` | `name` of the agent, `pictures`: whether it can look at them |
| Page | `prompt` | `text`, `files` |
| Helper | `text` | A piece of the answer |
| Helper | `action` | `id`, `tool`, `label`, `state` |
| Page | `stop` | |
| Helper | `done` | `reason`: `finished`, `stopped`, `limit` with `until` when the service says it, `offline`, `failed` |
| Helper | `ended` | The agent has stopped by itself |

## Proof and pairing

- The proof is the one of [bridge.md](../../003-mcp-server/contracts/bridge.md#proof), with the key of the pairing in place of the code, and
  `archi-chat` in place of `archi`. The helper has the role `tools`.
- To pair, the helper shows a window of the system: "Let Archi use the AI assistant on this computer? Only agree if you have just asked for a chat in Archi, and it
  shows **K7QF**." The answer that does nothing is the one that Return chooses. Only one such window at a time, and none for 30 seconds after a refusal.
- `missing` and everything after it only come after the proof, so that nobody else learns what is installed.

## The connection to the plan

After `start`, the helper uses the code to connect to the plan, as the tools of any assistant do. From there on the rules of the assistant feature
apply unchanged: approval, permission, versions, waiting for gestures, undo. The page doesn't trust the helper more than any other assistant.
