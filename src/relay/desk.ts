// Everything about MCP, for one request of an assistant. Runs beside the plan and not in front, where the host only
// lets a request compute for a moment. See "Where it runs" in specs/006-online-version/research.md.
import { createMcpHandler } from "@modelcontextprotocol/server";
import { readKey } from "../bridge/relay";
import { listCommands } from "../core";
import { type KeyedWay, createServer } from "../mcp/tools";
import type { Room } from "./room";

/** What the front hands on. While an update spreads, it can come from the version before: only add to it, and check what is new. */
export interface Given {
  readonly url: string;
  readonly headers: readonly (readonly [string, string])[];
  readonly body: string;
  /** Where the plan is, from the code or the key. Without one, no plan is needed or none can be found. */
  readonly place?: string;
  /** Too many wrong codes came from the same address. */
  readonly isTooMany?: boolean;
}

/** The front can be of the version before too. */
export interface Served {
  readonly status: number;
  readonly headers: readonly (readonly [string, string])[];
  readonly text: string;
  readonly isWrongCode: boolean;
}

// Prepared while the program starts, which doesn't count for a request.
const COMMANDS = listCommands();
createServer({ connectWithKey: () => Promise.reject(new Error("Unused")), askWithKey: () => Promise.reject(new Error("Unused")) }, COMMANDS);

export async function serve({ url, headers, body, place, isTooMany = false }: Given, room: Room): Promise<Served> {
  let isWrongCode = false;
  const way: KeyedWay = {
    async connectWithKey(_code, name) {
      if (isTooMany) return { status: "too-many" };
      const outcome = place === undefined ? ({ status: "no-code" } as const) : await room.connect(name);
      isWrongCode = outcome.status === "no-code";
      return outcome;
    },
    async askWithKey(given, request) {
      const key = readKey(given)?.key;
      return key === undefined || place === undefined ? { status: "not-connected" } : room.ask(key, request);
    },
  };
  const handler = createMcpHandler(() => createServer(way, COMMANDS));
  const answer = await handler.fetch(new Request(url, { method: "POST", headers: headers.map(([name, value]): [string, string] => [name, value]), body }));
  return { status: answer.status, headers: [...answer.headers], text: await answer.text(), isWrongCode };
}
