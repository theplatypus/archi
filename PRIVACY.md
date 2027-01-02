# Privacy

This is about Archi as you install it on your own computer. The page on the web has its own part: [Archi online](#archi-online).
Last changed on 2 January 2027.

**In short**: whoever makes Archi gets nothing from you. Without an assistant, nothing leaves your computer. With the chat, what you
write, the files you add and your whole plan go to OpenAI.

## Archi without an assistant

Your plans are files on your computer. Archi has no account, no server, no statistics and no advertising. It doesn't use the internet.

If you change which way the 3D view turns, your browser keeps that one setting. Delete the data of the Archi page in your browser to remove it.

## The chat with Codex

The chat only starts when you ask for it. You sign in with your own ChatGPT account, and then choose whether Codex may see your plan.

**What goes to OpenAI, so that Codex can answer**

- What you write in the chat
- The pictures and text files you add, with their names. Archi makes pictures smaller first, and leaves out what is hidden in them, such as
  the place where a photo was taken. A text file goes as it is
- The whole plan, with the names you gave to the project, its floors, its rooms and its furniture, and what is selected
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

## Archi online

This is about Archi as a page on the web, which you use without installing anything. Last changed on 2 January 2027.

**In short**: your plan stays in your browser and in the files that you save. It only leaves your computer when you connect an assistant. It then goes
through Archi's server to this assistant and the company behind it. Archi's server keeps nothing of it.

### Who runs it

Nicolas Bloyet, who makes Archi. Write to [nicolas.bloyet@gmail.com](mailto:nicolas.bloyet@gmail.com) with any question about this.

### Without an assistant

Archi has no account, no cookies, no statistics and no advertising. Once the page is there, it sends nothing until you click "Show the code".

The page comes from [Cloudflare](https://www.cloudflare.com/privacypolicy/), the company that runs Archi's server. Like for any page, it sees the address of
your computer on the internet, and which browser you use.

### With an assistant

An assistant such as Claude, ChatGPT or Mistral's only gets to your plan after you have given it the code and clicked Connect. Until you disconnect:

- It can read the whole plan, with the names you gave to the project, its floors, its rooms and its furniture, and what is selected. This goes to the company
  behind the assistant, and its own privacy policy applies.
- What it asks for and what Archi answers go through Archi's server. Both ways are encrypted, but the server itself has to be able to read
  what it passes on. It doesn't look at it, write it down or keep it.
- What you write to the assistant only goes to the assistant. Archi gets the changes that it asks for.

### What Archi's server keeps

- While a code or a connection is there: whether you have answered, whether the assistant may change the plan, how the assistant calls itself
  until you have answered, and two secrets, scrambled so that nobody can read them. All this is deleted when it ends. Cloudflare could restore what was
  deleted for up to 30 days. It never holds a plan, a name in it, a request or the code.
- How many requests there were today, from everybody together
- Only in memory, the address of a computer that opens a connection or gives a wrong code, or its first half, so that nobody can stop the others. It is
  forgotten when somebody uses the server more than a minute later

What is kept is in the European Union. On their way, messages can pass through computers of Cloudflare in other countries.

There is no list of requests. Whoever runs Archi sees how many requests and errors there were, and nothing about you. Some assistants send
your name and your email address with each request, without being asked. Archi's server doesn't read them, pass them on or keep them. Cloudflare carries them.

### What your browser keeps

- One word, once you have connected an assistant, so that the first step is folded away
- Which way the 3D view turns, once you have changed it in the settings

Neither is ever sent. Delete the data of the Archi page in your browser to remove both.

### How to end it

- Click Disconnect, or close the page. The assistant can't reach your plan any more, at the latest after 2 minutes.
- Remove Archi in the settings of the assistant. What it has already read stays with the company behind it.

### Without a server

There is also an Archi for your own computer. It is one file that opens in your browser, with the same editor and the same project files, and works
without the internet. Assistants with an app on your computer, such as ChatGPT and Claude Desktop, connect to it without Archi's server. What they see
still goes to the company behind them.

It takes about 10 minutes and two commands in a terminal, once.

## Questions

Write to the address in the file [NOTICE](NOTICE). It is also at the top of each built file of Archi.

Archi isn't made, endorsed or sponsored by OpenAI, or by any other company behind an assistant.
