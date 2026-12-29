# Contract: Editor Controls

Zones and rules 25 to 36 are those of [design/README.md](../../../design/README.md#the-chat). Where this page is more precise, it applies.

| Zone | Control | Does |
| --- | --- | --- |
| Left panel | **Here, next to my plan**, **In my assistant's app** | Starts the chat, or shows the sentence with the code and **Back** |
| Chat panel | Left edge | Width from 280 to 900 pixels, in steps of 20 with the arrow keys. Double click: 360. The workspace keeps 480 |
| Chat panel | **Close** | Closes the chat and disconnects |
| Chat panel | Pairing | The four characters, and "Agree in the window of Archi Chat". Only the first time |
| Chat panel | **Look and change**, **Look only**, **Refuse** | The approval |
| Chat panel | Missing card | One sentence, one button (**How to install it**, which opens the part of the README about the chat in a new tab, **Get the ChatGPT app**, **Continue with ChatGPT**), and **Try again** |
| Chat panel | **Got it** | After the first sign-in only, before the approval: the chat uses the user's ChatGPT plan |
| Chat panel | **Manage usage** | Below the field while the chat can be used, and on the card at the limit of the plan. Opens <https://chatgpt.com/settings/usage> in a new tab |
| Chat panel | Paper clip, field, **Send** or **Stop** | Writing |
| Chat panel | **Start a new chat** | After the end of one |
| Top bar | Assistant button | Unchanged. In a narrow workspace, Snap, Sizes and then this button show only their icons, and keep their names for screen readers |

- **In the mockup**: the pairing and the missing cards, approved on 2026-12-27 (rule 33). They stay inside the chat panel, so no zone changes.
- **Workspace**: everything that was placed in the window is placed in the workspace. Without the chat, nothing moves by a pixel.
- **View**: a plan that is fitted is fitted again when the width changes. Another view keeps its zoom and its top left corner.
- **Keys**: with the focus in the chat, only the keys for files work as in the workspace. Delete, undo and Escape never reach the plan.
- **Focus**: goes to the field when the chat opens and after the approval, and back to the assistant button when it closes.
- **Screen readers**: answers are read when they are finished, not piece by piece. Actions and notes are read as they come.
- **Scrolling**: follows new text only when the user is at the end.
- **Text of the agent**: never a link, a picture or formatting.
- **Dropping a file**: anywhere but on the open chat, nothing happens.
