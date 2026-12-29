# Privacy

This is about Archi as you install it on your own computer. Last changed on 29 December 2026.

**In short**: whoever makes Archi gets nothing from you. Without an assistant, nothing leaves your computer. With the chat, what you
write, the files you add and your whole plan go to OpenAI.

## Archi without an assistant

Your plans are files on your computer. Archi has no account, no server, no statistics and no advertising. It doesn't use the internet.

## The chat with Codex

The chat only starts when you ask for it. You sign in with your own ChatGPT account, and then choose whether Codex may see your plan.

**What goes to OpenAI, so that Codex can answer**

- What you write in the chat
- The pictures and text files you add, with their names. Archi makes pictures smaller first, and leaves out what is hidden in them, such as
  the place where a photo was taken. A text file goes as it is
- The whole plan, with the names you gave to the project, its rooms and its furniture, and what is selected
- What any connection shows, such as the address of your computer on the internet

Codex is OpenAI's own program. What OpenAI does with all this, and how long it keeps it, is in
[OpenAI's privacy policy](https://openai.com/policies/privacy-policy/) and in the settings of your ChatGPT account.

**What OpenAI gives to Archi Chat**

- A pass to use your ChatGPT plan. It never gives your password or your ChatGPT conversations
- When you sign in, your identity at OpenAI, which can hold your name, picture and email address. Archi Chat checks that it is genuine, and doesn't
  keep it

**What stays on your computer**

- The pass, and a number that stands for this computer, in `~/Library/Application Support/Archi Chat`. Only your user can read it
- In your browser, a key so that Archi Chat knows this page again, and that you have read whose plan the chat uses
- The conversation, only while the chat is open

**How to end it**

- Close the chat: the conversation is deleted from your computer. OpenAI may still have it.
- Run `npm run install-chat -- remove` in the folder of Archi: this signs you out at OpenAI, and deletes Archi Chat with all it has kept.
  When OpenAI can't be reached, remove Archi in the settings of ChatGPT too.
- Delete the data of the Archi page in your browser: this deletes both.

The chat isn't for children under 13, or under the age at which your country lets them agree to this themselves.

## Archi with an assistant in its own app

When you connect an assistant such as ChatGPT or Claude, and allow it to see your plan, the whole plan goes to that assistant, and from there to
the company behind it. Its own privacy policy applies. Archi keeps nothing about it.

## Questions

Write to the address in the file [NOTICE](NOTICE). It is also at the top of each built file of Archi.

Archi isn't made, endorsed or sponsored by OpenAI, or by any other company behind an assistant.
