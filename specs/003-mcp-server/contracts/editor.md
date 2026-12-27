# Contract: Editor Controls

Zones and rules 19 to 24 are those of [design/README.md](../../../design/README.md). Where this page is more precise, it applies.

| Zone | Control | Does |
| --- | --- | --- |
| Top bar | **Assistant** button, always the same width | Opens and closes the panel. Shows a plug when off, a pencil with the name for "Look and change", an eye with the name for "Look only". Red while an assistant waits for an answer. Its tooltip says the state in full |
| Top bar, project menu | **Connect an assistant** | Opens the same panel |
| Top bar | Undo, redo | Their tooltip and accessible name give the step: "Undo: Add a bathroom, by Claude (⌘Z)" |
| Left panel | **Assistant** panel | See below |
| Canvas | Highlight | A green outline that fades within 4 seconds. Without movement for people who prefer less of it |
| Canvas | Message under the top bar | "Claude: Add a bathroom", for 4 seconds, read out by screen readers. Also "Claude is disconnected" when the other side ends it, and "Claude is disconnected. The chat takes its place" when the user starts the chat |

## The panel

| State | Content |
| --- | --- |
| Code | The sentence with the code, **Copy**, and "First time?" with how to add the tools, and what to do when nothing happens |
| Asking | "Claude wants to connect", **Look and change** or **Look only**, what it will read and where that may go, **Connect**, **Refuse** |
| On | "Claude is connected", the same two choices, the advice about "this one", **Disconnect** |
| Other version | Above the code: which side to update |
| Browser keeps Archi from this computer | Above the code: how to allow it. Only when the browser says so and no tools answer |

- The keyboard reaches everything. Focus moves to **Connect** when an assistant asks, unless the user is typing.
- Escape closes the panel. In the first two states this also ends the attempt.
- The name of the assistant is always shown as plain text.
- A refused request shows nothing in Archi. The assistant tells the user.
