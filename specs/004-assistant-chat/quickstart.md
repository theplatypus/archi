# Quickstart: Check That the Chat Works

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/chat.md](contracts/chat.md) | **Limits**: [contracts/agent.md](contracts/agent.md) | **Controls**: [contracts/editor.md](contracts/editor.md)

`npm run check`, `npm test` and `npm run test:e2e` must pass first.

## What the tests cover without an AI account

`npm run test:e2e -- chat` starts the built helper with a pretend agent that speaks ACP, and the built page from disk in Chrome and Edge. Expect:

- a request, its answer, its action on the plan and one undo; Stop; "Look only"; a new chat that is empty
- each missing part, and the way on from it
- files that are picked, dropped, pasted, refused and given back
- the workspace at 760, 900, 1,024 and 1,440 pixels: nothing covered, every control within reach, drags and fields as without the chat
- websites, pages without the key, a wrong proof, another version and a flood of pairing questions: all kept out
- nothing left running 5 seconds after closing the chat, closing the page, or ending the helper or the agent by force
- no request from the page before the user has chosen the chat

## Set up

```bash
npm run build
npm run install-chat
```

## Check by hand

Use `dist/archi.html`, opened with a double click, with the ChatGPT app installed.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open Archi without Archi Chat, choose the chat | It says what to install. Installing and **Try again** works |
| 2 | Choose the chat for the first time | The same four characters in both windows, then the approval |
| 3 | Close and choose it again | Only the approval |
| 4 | Ask for a bathroom of 2 by 3 metres with a door | It appears within 40 seconds. One undo removes it |
| 5 | Select a door, write "make this one 70 cm wide" | That door changes |
| 6 | Write "a bit wider" | The same door |
| 7 | Write in French | The answer is in French |
| 8 | Ask for something long, press **Stop**, write again | It stops, and answers the next one |
| 9 | Switch to **Look only**, ask for a change | Refused, with the reason |
| 10 | Drag the edge to both limits, and a wall at each | Nothing is covered. The wall follows |
| 11 | Add a photo of a hand-drawn plan, ask to draw it | The rooms are right. It says what it guessed |
| 12 | Add a PDF | Refused, with the advice |
| 13 | Turn off the internet, ask for something | The reason, and the request is back in the field |
| 14 | Disconnect Codex in the Assistant panel, connect ChatGPT from its own app, then click "Start a new chat" | The chat says that Codex is disconnected. Then Archi says that ChatGPT is, and that the chat takes its place |
| 15 | Close the chat, look at the running programs | Nothing of Archi Chat or its agent |
| 16 | Save, close, reopen | The changes are there, the conversation isn't |
| 17 | Remove Archi Chat, turn off the internet, draw, save, reopen | Everything works as before (SC-010) |
| 18 | With the internet, connect from an assistant's app | It works without Archi Chat (FR-002) |

## Check with a real agent

These use the project owner's AI account, so they run only after their agreement:

- `npm run probe`: the 20 attempts of SC-006.
- `npm run time`: ten small changes and ten rooms with a clock (SC-002), and ten new conversations (SC-003). About 8 minutes, without another chat open.
- SC-011: ten photos of plans drawn by hand.

## Check with people

- SC-004: five people who have never seen the Assistant panel.
- SC-005: someone who can follow a README and paste a command, with a clock, on two days.
