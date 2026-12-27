// Asks the user in a window of the system, which no page can imitate or answer. Only written for the Mac so far.
import { execFile } from "node:child_process";

const ALLOW = "Allow";
const REFUSE = "Don’t allow";

/** The sign comes as an argument, never as a part of the script. */
const SCRIPT = `on run argv
  tell current application to activate
  set answer to display dialog (item 1 of argv) with title "Archi Chat" buttons {"${ALLOW}", "${REFUSE}"} default button "${REFUSE}" cancel button "${REFUSE}" with icon note giving up after 120
  if gave up of answer then return ""
  return button returned of answer
end run`;

export const wordsFor = (sign: string) =>
  `Let Archi use the AI assistant on this computer?\n\nOnly agree if you have just asked for a chat in Archi, and it shows:\n\n${sign}`;

export const askInWindow = (sign: string, signal: AbortSignal): Promise<boolean> =>
  new Promise((resolve) => {
    execFile("/usr/bin/osascript", ["-e", SCRIPT, wordsFor(sign)], { signal }, (error, stdout) => resolve(!error && stdout.trim() === ALLOW));
  });
