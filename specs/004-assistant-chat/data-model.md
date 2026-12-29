# Data Model: A Chat in Archi

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/chat.md](contracts/chat.md)

The plan and the project file don't change. The connection to the plan, its permission and its changes are those of the
[assistant feature](../003-mcp-server/data-model.md).

## Conversation (in the page)

| Field | Meaning |
| --- | --- |
| `state` | See below |
| `agent` | Name of the agent: plain text, at most 40 characters |
| `items` | What was said and done, in order |
| `waiting` | Messages written before the agent was ready, in order |
| `draft` | The text and the files that aren't sent yet, and why a file or the message was refused |
| `sign` | Only while the user is asked in the window of the helper: the four characters that it shows too |
| `tellsUse` | Only in `asking`, until the user has read once that the chat uses their ChatGPT plan |
| `missing` | Only in `missing`: `helper`, `agent`, `agent-old`, `sign-in`, `other-version` |

```text
       "Here, next to        helper and agent          the user
        my plan"              are ready                approves
  closed ────────▶ starting ───────────────▶ asking ─────────────▶ ready ◀──────▶ working
    ▲                 │  ▲                     │                     │   send / done,   │
    │                 ▼  │ Try again           │ Refuse              │   Stop           │
    │              missing                     ▼                     ▼                  │
    └──────────────── close ◀─────────────── ended ◀──── the agent stops, Disconnect ───┘
                                               │
                                               └──▶ starting ("Start a new chat", empty)
```

- `asking` and the permission are those of the connection to the plan. The chat shows them, and doesn't keep its own.
- Starting ends any other assistant (FR-003). Another assistant that connects ends the chat.
- Closing ends everything, also from `starting`. Reloading the page does the same, and nothing is left.
- Opening another project changes nothing here.
- Messages that wait go one after the other. When one isn't done, it and those after it go back to the draft, before what was written since. After Stop, only those after it do.
- A new conversation is empty, but keeps the draft.

## Item

| Kind | Holds |
| --- | --- |
| `user` | The text, and the files with a small picture |
| `agent` | Text, which grows while it arrives. Shown as text only |
| `action` | What the agent did, in plain words, and `doing`, `done` or `failed` |
| `note` | What Archi says: stopped, not reached, ended |
| `limit` | The ChatGPT plan is used up, and when Codex can answer again |

The words of an `action` come from Archi, never from the agent, except the label of a change:

| Tool | Words |
| --- | --- |
| `describe-plan` | Look at the plan |
| `try-change` | Try it first |
| `change-plan` | Its label, or "Change the plan" |
| `undo-change` | Undo the last change |
| A single command | Its title in the registry |

## File

| Field | Rule |
| --- | --- |
| `name` | Without the folder. At most 100 characters |
| `kind` | `picture` (PNG, JPEG, WebP, GIF) or `text` (TXT, CSV, Markdown), found from the content for pictures and from the name for text. Text that isn't UTF-8 is read as Excel saves it |
| `data` | Pictures: drawn again, at most 2,048 pixels on the long side. Text: UTF-8 |

At most 5 in a message, 10 MB each as given. All texts together: at most 200,000 characters. Pictures are sent as JPEG. A message that is sent
before its files are ready waits for them. Files stay in the page, never on disk, until the chat closes or a new one starts. If a message couldn't be sent, they go back to the draft with the text.

## Pairing

| Where | What | Kept |
| --- | --- | --- |
| Page | A random key of 32 bytes, and the number of the pairing | In the storage of the browser. Never in a project |
| Helper | The same for each paired page, with its date. At most 20, the oldest goes first | In a file that only the user can read |

It gives a page the right to ask, not to read a plan: the user still approves each chat.

The page also keeps, in the storage of the browser, that the user has read whose plan the chat uses.

## Pass of the agent's service

Only with route B of D1: what OpenAI gives after the sign-in, in a file of the helper that only the user can read. Never in the page, a message or a log. Signing out
deletes it.
