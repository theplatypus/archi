// Where to add Archi in each assistant, once. Only for the page for the web. The steps change with the assistants: check them before a release.

export interface AddTo {
  readonly name: string;
  readonly needs: string;
  readonly where: string;
}

export const ASSISTANTS: readonly AddTo[] = [
  { name: "Claude", needs: "Works on every Claude plan.", where: "In Claude’s settings, open Connectors and add a custom one, named Archi, with this address:" },
  { name: "ChatGPT", needs: "Tried with a Plus plan.", where: "In ChatGPT’s settings, add a custom connector, named Archi, without a sign-in, with this address:" },
  { name: "Mistral", needs: "On a team’s account, only its administrator can add it.", where: "In Vibe, add a custom connector, named Archi, without a sign-in, with this address:" },
  { name: "Another", needs: "It must accept the web address of an MCP server, without a sign-in. Google’s Gemini app only does in some countries.", where: "Give it this address:" },
];

/** What assistants need to reach the relay. */
export const relayAddress = (): string => `${location.origin}/mcp`;

const KNOWN = "archi-assistant";

/** Whether an assistant has been connected in this browser. */
export function isKnown(): boolean {
  try {
    return localStorage.getItem(KNOWN) !== null;
  } catch {
    // The browser keeps nothing for this page.
    return false;
  }
}

export function rememberIt(): void {
  try {
    localStorage.setItem(KNOWN, "added");
  } catch {
    // The first step then stays open.
  }
}
