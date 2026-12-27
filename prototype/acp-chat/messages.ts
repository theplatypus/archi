// What the chat page and its helper say to each other, as JSON over one WebSocket.
import type { AgentEvent } from "./agent";

export type FromPage =
  /** First. The key is in the address that the helper printed, the code is the one of Archi's Assistant panel. */
  | { readonly type: "start"; readonly key: string; readonly code: string }
  | { readonly type: "prompt"; readonly text: string }
  | { readonly type: "stop" };

export type FromHelper =
  | { readonly type: "ready"; readonly name: string }
  | AgentEvent
  | { readonly type: "done"; readonly reason: string }
  | { readonly type: "failed"; readonly message: string };
