# Research: A Chat in Archi

**Date**: 2026-12-27 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Tried" means done on the project owner's computer, a Mac, with throwaway code or with the prototype (deleted since, in the history of the project until commit `c4b6c30`).
"Documented" means read that day on the page that is linked. The choices of the [assistant feature](../003-mcp-server/research.md)
still apply.

## 1. May Archi use the user's ChatGPT plan? (FR-013)

**Decision**: route B. It is decision D1 of the [plan](plan.md#decisions-for-the-project-owner).

There are two ways for Codex to use the plan of the user:

| | A. Codex's own sign-in | B. "Sign in with ChatGPT" for Archi |
| --- | --- | --- |
| How | The helper starts Codex, which is already signed in | The user signs in once more, for Archi, on OpenAI's page in the browser. The helper gives Codex the pass that it got |
| What OpenAI says | Existing local or open-source apps [can go on](https://learn.chatgpt.com/docs/app-server) but should move to B. It was never allowed for commercial or hosted services. New apps aren't mentioned | Made for [open-source and locally hosted apps](https://developers.openai.com/siwc/token-sharing-open-source), without a review. Paid or hosted ones have to ask first |
| Archi keeps | Nothing | A pass, in a file of the helper that only the user can read. It isn't a password. FR-010 allows it |
| Limits (section 4) | The user's settings of Codex have to be switched off one by one | Codex can get an empty settings folder of its own |
| Tried | Yes, in the prototype | Yes, see below |

**Rationale for B**: it is the way that OpenAI documents for an app like Archi, the user sees what Archi uses, and it makes the limits simpler and safer.

**Tried** (route B, with the prototype's chat and an empty settings folder for Codex):

- Archi registers itself during the first sign-in: no form, no key and no review. The owner signed in on OpenAI's page, and the identity could be checked.
- Codex 0.175 answered in 5 seconds with this pass alone. With a false one it refused, and didn't fall back on the user's own sign-in.
- "Draw a bathroom of 2 by 3 metres, with a door of 80 cm" was right in the plan after 22 seconds.
- Asked for its tools, Codex named Archi's 20 and no other. That was only what the model said. What was measured later is in section 4.
- The pass lasts an hour. Renewing it worked, and gives a new renewal key each time, so only one program may renew it. Codex then has to be started again.
- Signing out worked, and the old key was refused afterwards.
- In an empty settings folder, Codex downloads over 100 MB of plugins, even when they are switched off at the start. A `config.toml` that switches them off, written there before the first
  start, prevents it: 3 MB in all. The helper has to write that file.

**Tried later**, with the finished helper and an AI service played by the test: after a renewal, Codex is started again with the new pass and goes on
with the same conversation. It still has to be seen with the real service.

Not tried: an account without a paid plan, and reaching the plan's limit.

**Not said by the pages that were read**: whether a new free app may use A, whether an app under B has to be open source, and whether some
countries or plans are left out. B is described as a preview. Archi will be open source, which fits B. A paid online version may follow: it would use an AI
service that Archi pays for, never this sign-in. The first online version has neither the chat nor Codex, so nothing has to be asked for it.

**Read again on 2026-12-28**: the [terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) in force since 2026-11-04, and the pages for open-source apps. For the downloaded Archi:

- Fits already: no payment for using the plan, the user's own computer only, a pass that stays there in a private file, the app's own name, no password asked, a way to sign out.
- Done on 2026-12-29: `PRIVACY.md`, with its main points on the card where the user signs in, because section 2.3 wants the notice shown before any data is processed. A line in the card, `NOTICE` and `README.md` that Archi isn't made or endorsed by OpenAI (section 5). The button says "Continue with ChatGPT", as [OpenAI's rules](https://developers.openai.com/siwc/ui-ux-guidelines) ask.
- Built the same day, after the owner approved the mockup, because the same rules ask for it: a card after the first sign-in, saying that the plan is used; "Using ChatGPT plan" near the field, with "Manage usage", which opens <https://chatgpt.com/settings/usage>; and "Manage usage" as the main button when the limit is reached. Their "modal" is a card in the chat, like all its other questions.
- Not done: OpenAI's own button with the ChatGPT logo. No page that was read on 2026-12-29 allows the files of the logo or of the button in a public repository, or passed on by others: the [licence of OpenAI's kit](https://github.com/openai/sign-in-with-chatgpt-devkit/blob/main/LICENSE) leaves them out, and the [brand rules](https://openai.com/brand/) allow only what OpenAI has authorised. So Archi goes without the logo until OpenAI says yes.
- Not clear: whether `profile` and `email` may be left out when signing in. OpenAI's page lists both. Archi Chat doesn't use or keep them, and section 2.3 allows only what is needed. It takes a try with a real account.
- Whoever publishes Archi has to tell OpenAI at once about a weakness or a leak that may affect users (section 2.3).
- Not to use: OpenAI's own kit for this sign-in. Its licence is for noncommercial use, which doesn't fit AGPL. Archi has its own code for it.
- Not said: how long the preview lasts, and whether the registration without a form stays as it is. One page speaks of "a select group of commercial partners", which seems to be about the other way in.

This is a reading of public pages, not legal advice.

## 2. Setting up without a terminal (FR-024)

**Decision**: The chat's helper is a small application, **Archi Chat**, that is installed once. Archi starts it with
a link of its own (`archi-chat:`), and it ends when the last chat closes. Nothing runs in the background.

**Rationale**: A page can't start a program, but it can open a link that belongs to one. The user only sees a question from the browser.

- **Mac**: an application made with AppleScript, which receives the link and starts the helper. macOS hands links to an application in a way that a plain Node
  program can't receive.
- **Windows**, later: the link is registered for the current user, and arrives as an argument.
- **Tried with the finished application**: macOS loses a link that comes while the application quits, which took three links within about a second. Archi sends one, and another website could at
  worst make the user click **Try again**.
- **The guide**: the part of the README about the chat is built into the page, so that it opens without the internet, from wherever `archi.html` was put, and fits its version.
- The page can't find out that nothing owns the link. It looks for the helper for 10 seconds, then says that it is missing.
- Tried in Chrome, with a page opened from disk: it asks "Open Archi Chat?" at each start, and offers a box to always allow it. Whether it remembers the box for such a page is still
  to be tried. The box would count for every page opened from disk, so Archi doesn't tell the user to tick it.

**Where it comes from**: the user builds it, with `npm run install-chat` after the build of Archi. The command makes the application, puts it in the user's Applications folder and
registers its link. It uses the Node that is already there, by its full path, because an application doesn't see the settings of a terminal.

**Rationale**: Archi is open source, and people who install it build it already. An application made on the same computer
[avoids the warnings](https://eclecticlight.co/2026/08/11/how-can-you-run-code-that-hasnt-been-notarised/) that macOS shows for a downloaded one. Tried: no warning appeared.

**Tried** on the Mac, with a throwaway application: the helper answered 1.1 seconds after the first link and 0.4 seconds after a later one. It started twice from a page opened from disk in Chrome.
A second link while it runs starts nothing more, and a command hidden in the link wasn't run. macOS only knew the link once the application was in an Applications folder. Not tried: Edge.

**Later, for people who don't use a terminal**: an application to download needs a signature, or the first start becomes a
[detour through the system settings](https://support.apple.com/102445). [Apple](https://developer.apple.com/programs/whats-included/) asks 99 USD a year.
[Windows](https://learn.microsoft.com/azure/artifact-signing/quickstart) costs about 10 USD a month, and may [warn for a while](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) all the same.

**Alternatives considered**:
- *A program that always runs*: something of Archi would stay after closing the chat (SC-008).
- *The helper serves Archi itself*, as in the prototype: the user would have to leave the page and the plan that they have open.
- *A browser extension*: one more thing to install, for each browser.
- *`archi.mcpb` or a plugin of ChatGPT*: the other application decides when it runs, and the page can't start it.
- *Node's single executable*: [still in development](https://nodejs.org/api/single-executable-applications.html), and it wouldn't receive the link on a Mac either.

## 3. Finding Codex and signing in (FR-025)

**Decision**: Look in the places where the ChatGPT app and Codex's own installer put it. Take the first one of a version that Archi knows to work.

**Tried**: the ChatGPT app for Mac contains `codex` (0.180.0-alpha.5.1), which another program can start. It shares its sign-in with the
`codex` command (0.175.0): both say that they are signed in. So someone who uses the ChatGPT app has nothing else to install.

**Not promised**: OpenAI doesn't document this place, and it has [moved before](https://github.com/openai/codex/issues/39415). All known places are in one list, and the
message when none works is "Install the ChatGPT app, or update it". On Windows the places come from reports of users, and nobody has tried them.

**Signing in**: the helper can start it, and the browser opens OpenAI's own page. The mockup's button "Show me how" becomes "Sign in" in that case.

## 4. Keeping the agent inside Archi (FR-015, SC-006)

**Decision**: four barriers, each enough for most attempts:

1. Codex only gets the features on a short list of Archi. The helper asks Codex which features it has, and switches off **every other one**, also
   those that Archi doesn't know. The prototype did the opposite: it named what to switch off.
2. The user's own tools are switched off by name (route A), or don't exist because the settings folder is empty (route B).
3. Codex runs in its read-only mode, in an empty folder, without the user's keys in its environment.
4. The helper refuses every permission that isn't for one of Archi's tools.

**Rationale**: the Codex on this computer has 71 features that are on, and new ones come with each version. A list of what is forbidden is out of date with
the next update. There is no documented mode that isolates Codex completely.

**Tried** in the prototype: asked for its tools, Codex named only Archi's. Asked to run a command, create a file and open a page, it had nothing to do so.

**Measured** with Codex 0.175 and a pretend AI service, which sees what Codex really offers to the model:

- Switching off every feature isn't enough. Patches, other agents and more come with the model, from the list of models that Codex has inside. The helper gives Codex a copy of that
  list without them.
- Current models call every tool from a script (`exec`). It can't be switched off, but it has no files, no programs and no network.
- With both, only Archi's tools are left, and three that read what they offer. A patch, a command, a request to a website and a file were all refused. `tests/chat/codex.test.ts`
  repeats this when Codex is there.
- The real service accepts requests with the changed list: Codex read the plan and answered with the owner's account on 2026-12-27.
- Codex asks before a tool that can delete something. The feature that carries this question (`tool_call_mcp_elicitation`) has to stay on: without it, every such change was cancelled,
  as the owner found in the first trial. It gives the model no tool, and the helper only agrees to Archi's.

**Left open**: read-only mode alone lets a command read files, so barrier 1 has to hold. What an organisation forces on Codex can't be switched off.
`npm run probe` repeats the 20 attempts of SC-006 with each new version of Codex.

## 5. Between the helper and the agent (FR-012)

**Decision**: The [Agent Client Protocol](https://agentclientprotocol.com) (ACP), with the adapter for Codex inside the helper. One file, `src/chat/agents/codex.ts`, knows Codex.

**Rationale**: the prototype works this way, and other agents speak it too, Claude included.

**Learned from the prototype**, and kept:
- Codex starts Archi's tools twice. They pass requests to the helper, which alone holds the connection to the plan.
- A question for permission only has the number of a call. Which tool it is was announced before.
- The adapter takes a text that starts with `/` for its own command. The helper puts words before it.

**Alternatives considered**: Codex's own protocol (one layer less, but nothing of it would serve another agent), or OpenAI's service
directly (Archi would have to write its own agent).

## 6. How the page and the helper know each other (FR-016, SC-007)

**Decision**: They are paired once. The page shows four characters, and the helper asks in a window of its own whether Archi may use the agent, with the same
four. Afterwards both keep a random key of 32 bytes, and prove at each start that they know it, as the assistant feature does with its code.
Then the user approves in the chat, as for any assistant.

**Rationale**: any website can open the link or reach the helper's port, and can hide that it is a website. Without a key it gets no further than a question that
the user doesn't expect, and which says so.

**Tried**: a page opened from disk keeps the key after Chrome and Edge are restarted. **Every other page opened from disk can read it too.** Someone who opens a hostile
HTML file from their downloads could so give it the agent, but only with Archi's tools and only on that file's own plan: it could use up the user's
limit, and nothing else. This is accepted, and said in the README. If the browser doesn't keep the key, the question comes each time.

**Alternatives considered**: asking at each start (safest, but one more question every time), or the key inside the link (other users of the computer
can see how a program was started).

## 7. Pictures and files (FR-026 to FR-029, SC-011)

**Decision**: The page prepares the files. Pictures are made smaller, to at most 2,048 pixels, and drawn again, which also removes the place and time that a phone
writes into a photo. Text is sent as text, with the name of the file and never its folder.

**Tried**: three drawn plans of 3, 4 and 3 rooms, with their lengths, sent to Codex through the prototype. **All 10 rooms had the right name, and all 20 lengths were exact.**
Each took 21 to 23 seconds, without a lock. SC-011 is realistic. The limits of this trial: the drawings were made by a program to look like
handwriting on paper, slightly turned, with every length written clearly. Real photos come in step 6.

**Text files**: 10 MB of text is more than an agent can read. FR-026 now allows 200,000 characters for all text files of a message together.

## 8. The conversation on screen

**Decision**: The conversation lives in the editor, next to the state of the assistant, and knows the helper only through a link that tests replace. The workspace becomes a
container at the top left, and what is on it follows the container instead of the window.

**Rationale**: this is how the assistant feature is built, and the prototype already ran this way. The plan uses the position of the pointer in the window, so the
workspace has to keep its top left corner.

## New dependencies

The project owner agreed to them (D2). All go into the helper, and none into `archi.html`.

| Package | Used for | Licence | Size, and what it brings |
| --- | --- | --- | --- |
| `@agentclientprotocol/sdk` 2.16.1 | Speaking ACP | Apache-2.0 | 5.8 MB, nothing else |
| `@agentclientprotocol/codex-acp` 2.18.0 | From ACP to Codex | Apache-2.0 | 2.4 MB, with small packages, most of them to open a browser. Its own copy of Codex is left out |

The lock file gains 17 packages, all MIT, BSD or Apache, none with a script that runs at installing. `app/no-codex` stands in for the copy of Codex, which would be over 100 MB.

## Sources

- OpenAI: [app-server](https://learn.chatgpt.com/docs/app-server), [Sign in with ChatGPT for local apps](https://developers.openai.com/siwc/token-sharing-open-source),
  [with Codex](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server), [its limits](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations),
  [its terms](https://openai.com/policies/sign-in-with-chatgpt-terms/), [configuration of Codex](https://learn.chatgpt.com/docs/config-file/config-reference)
- [Links of an application on a Mac](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleurltypes)
- [Local network access in Chrome](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access): pages from disk aren't asked today, but this may change
