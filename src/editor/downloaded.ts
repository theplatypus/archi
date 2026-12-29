// The editor of the downloaded page: its assistants are programs on the user's computer.
import type { Session } from "../core";
import { Chat } from "./chat";
import { browserChatLink } from "./chat-link";
import { browserLink } from "./link";
import { Editor } from "./store";

export const downloadedEditor = (session?: Session): Editor => new Editor(session, undefined, undefined, browserLink, (assistant, tell) => new Chat(assistant, browserChatLink, tell));
