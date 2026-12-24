// The way from Archi to the tools that an assistant has started on this computer. See contracts/bridge.md.
import type { ByeReason, PageMessage, Request } from "../bridge/messages";

/** What comes from the tools. Nothing here is allowed yet: assistant.ts decides. */
export interface LinkEvents {
  /** An assistant has proved that it knows the code. */
  readonly proved: (name: string) => void;
  /** Tools of another version of Archi are there. */
  readonly otherVersion: (version: string) => void;
  readonly request: (request: Request) => void;
  /** The tools that had proved themselves are gone, or left. */
  readonly gone: () => void;
}

export interface Line {
  /** Speaks to the tools that have proved themselves. */
  readonly send: (message: PageMessage) => void;
  /** Says goodbye to them, or stops looking. */
  readonly close: (reason: ByeReason) => void;
}

/** Replaced by a fake one in tests. */
export interface Link {
  /** Looks for tools that know the code, until closed. */
  readonly look: (code: string, on: LinkEvents) => Line;
}
