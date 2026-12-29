// What every request meets first: it finds the place of the plan, and keeps out what has no business here. It computes
// next to nothing and writes nothing down. Of what is said about a person, it only reads the address, for the limits. See contracts/hosting.md.
import { largestMessage } from "../bridge/messages";
import { readCode } from "../bridge/proof";
import { isPlace, placeOf, readKey } from "../bridge/relay";
import { RELAY_IS_FULL, RELAY_IS_LOST, RELAY_IS_OFF } from "../mcp/wording";
import type { Given, Served } from "./desk";
import { LIMITS, Rates } from "./limits";

export interface Plans {
  readonly serve: (given: Given) => Promise<Served>;
  /** Opens the way to a page. */
  readonly open: (request: Request) => Promise<Response>;
}

/** What the front needs of the host. */
export interface Host {
  /** What is at a place, or at a desk for what needs no plan. */
  readonly at: (name: string) => Plans;
  /** Adds to the requests of the day, and gives them all. */
  readonly count: (requests: number) => Promise<number>;
  readonly mostADay: number;
  /** Off, assistants aren't available, and the page goes on. */
  readonly isOn: boolean;
  /** Goes on after the answer. */
  readonly later: (work: Promise<unknown>) => void;
  /** Lets a page in, only to say goodbye. It couldn't read any other answer. */
  readonly sayBye: (reason: "full" | "too-many") => Response;
}

/** The only headers that go on. Some assistants add the name and the address of their user to others. */
const PASSED = ["accept", "content-type", "mcp-method", "mcp-name", "mcp-protocol-version"];
const DESKS = 4;
const DAY = 24 * 60 * 60_000;
/** One request in so many is counted, for all of them. Counting each would double them. */
export const COUNTED = 50;

export class Front {
  readonly #pages = new Rates(LIMITS.pages);
  readonly #wrongCodes = new Rates(LIMITS.wrongCodes);
  readonly #now: () => number;
  readonly #random: () => number;
  #day = -1;
  #requests = 0;
  #desk = 0;

  constructor({ now = Date.now, random = Math.random }: { readonly now?: () => number; readonly random?: () => number } = {}) {
    this.#now = now;
    this.#random = random;
  }

  async answer(request: Request, host: Host): Promise<Response> {
    const { pathname, host: address } = new URL(request.url);
    const place = /^\/page\/([^/]+)$/.exec(pathname)?.[1];
    if (pathname !== "/mcp" && place === undefined) return refusal(404, "Not found");
    this.#count(host);
    const origin = request.headers.get("origin");
    if (place !== undefined) return isFrom(origin, address) ? this.#page(request, place, host) : refusal(403, "Not from here");
    // Assistants send none. Another website could otherwise use the assistant of its visitor.
    if (origin !== null && !isFrom(origin, address)) return refusal(403, "Not from here");
    if (request.method !== "POST") return refusal(405, "Only POST", { allow: "POST" });
    return this.#assistant(request, host);
  }

  async #page(request: Request, place: string, host: Host): Promise<Response> {
    if (!isPlace(place)) return refusal(404, "Not found");
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return refusal(426, "Only a WebSocket", { upgrade: "websocket" });
    if (!host.isOn) return refusal(503, "Off");
    if (this.#isFull(host)) return host.sayBye("full");
    const visitor = visitorOf(request);
    if (visitor !== undefined && !this.#pages.allows(visitor, this.#now())) return host.sayBye("too-many");
    try {
      return await host.at(place).open(request);
    } catch {
      return refusal(503, "Not now");
    }
  }

  async #assistant(request: Request, host: Host): Promise<Response> {
    if (Number(request.headers.get("content-length") ?? 0) > largestMessage) return refusal(413, "Too large");
    const body = await request.text();
    if (body.length > largestMessage) return refusal(413, "Too large");
    const asked = readCall(body);
    if (asked && !host.isOn) return failed(asked.id, RELAY_IS_OFF);
    if (asked && this.#isFull(host)) return failed(asked.id, RELAY_IS_FULL);
    const visitor = visitorOf(request);
    const isTooMany = asked?.code !== undefined && visitor !== undefined && this.#wrongCodes.isOver(visitor, this.#now());
    const place = isTooMany ? undefined : asked?.code === undefined ? asked?.place : await placeOf(asked.code);
    const headers = [...request.headers].filter(([name]) => PASSED.includes(name));
    this.#desk = (this.#desk + 1) % DESKS;
    try {
      const { status, headers: given, text, isWrongCode } = await host.at(place ?? `desk ${this.#desk}`).serve({ url: request.url, headers, body, ...(place !== undefined && { place }), isTooMany });
      if (isWrongCode && visitor !== undefined) this.#wrongCodes.count(visitor, this.#now());
      return new Response(status === 202 || status === 204 ? null : text, { status, headers: [...given.map(([name, value]): [string, string] => [name, value]), ...Object.entries(OURS)] });
    } catch {
      return asked ? failed(asked.id, RELAY_IS_LOST) : refusal(503, "Not now");
    }
  }

  /** Learns roughly how much of the day is used. The answer doesn't wait for it. */
  #count(host: Host): void {
    const day = Math.floor(this.#now() / DAY);
    const isNew = day !== this.#day;
    if (isNew) {
      this.#day = day;
      this.#requests = 0;
    }
    const isCounted = this.#random() * COUNTED < 1;
    if (!isNew && !isCounted) return;
    const learn = async () => {
      try {
        const requests = await host.count(isCounted ? COUNTED : 0);
        if (day === this.#day) this.#requests = Math.max(this.#requests, requests);
      } catch {
        // The host will say so itself when a request can't be answered.
      }
    };
    host.later(learn());
  }

  #isFull({ mostADay }: Host): boolean {
    return this.#requests >= mostADay;
  }
}

interface Call {
  readonly id: string | number;
  /** Of `connect`, without its dashes. Empty when it is none. */
  readonly code?: string;
  readonly place?: string | undefined;
}

/** The call of a tool in a request. The tools check it: this only finds the way. */
function readCall(body: string): Call | undefined {
  let message: unknown;
  try {
    message = JSON.parse(body);
  } catch {
    return undefined;
  }
  const { id, method, params } = partsOf(message);
  if (method !== "tools/call" || (typeof id !== "string" && typeof id !== "number")) return undefined;
  const { name, arguments: input } = partsOf(params);
  const { code, key } = partsOf(input);
  if (name === "connect") return { id, code: (typeof code === "string" && readCode(code)) || "" };
  return { id, place: typeof key === "string" ? readKey(key)?.place : undefined };
}

const partsOf = (value: unknown) => (typeof value === "object" && value !== null ? value : {}) as Readonly<Record<string, unknown>>;

/** Behind a server that brings HTTPS, the host may not know that it is there. So only the names are compared. */
const isFrom = (origin: string | null, address: string) => origin !== null && URL.parse(origin)?.host === address;

/** Only in memory, for the limits. Elsewhere than at Cloudflare nobody says it, and all visitors would share one limit. */
const visitorOf = (request: Request) => request.headers.get("cf-connecting-ip") ?? undefined;

const OURS = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
const refusal = (status: number, text: string, headers: Record<string, string> = {}) => new Response(text, { status, headers: { ...OURS, ...headers } });

/** What a tool would say. As an error of the host, an assistant would only see a number. */
const failed = (id: Call["id"], text: string) =>
  Response.json({ jsonrpc: "2.0", id, result: { resultType: "complete", content: [{ type: "text", text }], isError: true } }, { headers: OURS });
