// The thin layer for Cloudflare Workers, and for others who run its program `workerd`. All rules are in the other
// files. The names of the two classes stay: the host keeps what they store by them.
import { DurableObject } from "cloudflare:workers";
import { type RelayByeReason, type RelayMessage, signOfLife } from "../bridge/relay";
import { type Given, type Served, serve } from "./desk";
import { Front, type Host } from "./front";
import { type Kept, type Line, Room } from "./room";

interface Env {
  readonly PLANS: DurableObjectNamespace<Plan>;
  readonly DAYS: DurableObjectNamespace<Day>;
  /** "off" stops everything about assistants, at once. */
  readonly RELAY?: string;
  /** "eu" keeps all in the European Union. Only Cloudflare can: `workerd` alone stops with an error. */
  readonly KEPT_IN?: string;
  /** Requests in a day. A little less than the host allows, so that people hear of it from Archi. */
  readonly MOST_A_DAY?: string;
}

/** At one place. One of them is the page, and others may try. */
const MOST_WAYS = 4;
/** Milliseconds for a page to say who it is. */
const SAYS_HELLO_WITHIN = 10_000;
const DAY = 24 * 60 * 60_000;

/** One connected plan, and a desk for what needs none. */
export class Plan extends DurableObject<Env> {
  readonly #lines = new Map<WebSocket, Line>();
  readonly #silent = new Map<WebSocket, ReturnType<typeof setTimeout>>();
  readonly #room: Room;
  /** Known once an assistant comes, who brings it. */
  #place = "";

  constructor(context: DurableObjectState, env: Env) {
    super(context, env);
    context.setWebSocketAutoResponse(new WebSocketRequestResponsePair(signOfLife.ask, signOfLife.answer));
    const current = context.getWebSockets().find((socket) => socket.deserializeAttachment() === true);
    this.#room = new Room(() => this.#place, { keep: (kept) => this.#keep(kept) }, context.storage.kv.get<Kept>("kept"), current && this.#lineOf(current));
  }

  /** For an assistant. */
  serve(given: Given): Promise<Served> {
    this.#place = given.place ?? "";
    return serve(given, this.#room);
  }

  /** For a page. */
  override fetch(): Response {
    if (this.ctx.getWebSockets().length >= MOST_WAYS) return new Response("Too many", { status: 503 });
    const { 0: theirs, 1: ours } = new WebSocketPair();
    // The host keeps it while this program sleeps.
    this.ctx.acceptWebSocket(ours);
    this.#silent.set(ours, setTimeout(() => ours.close(1000), SAYS_HELLO_WITHIN));
    return new Response(null, { status: 101, webSocket: theirs });
  }

  override async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer): Promise<void> {
    this.#hasSpoken(socket);
    const line = this.#lineOf(socket);
    await this.#room.hear(line, typeof data === "string" ? data : "");
    if (this.#room.isCurrent(line) && socket.deserializeAttachment() !== true) socket.serializeAttachment(true);
  }

  override webSocketClose(socket: WebSocket): Promise<void> {
    return this.#lose(socket);
  }

  override webSocketError(socket: WebSocket): Promise<void> {
    return this.#lose(socket);
  }

  override alarm(): void {
    this.#room.tick();
  }

  #hasSpoken(socket: WebSocket): void {
    clearTimeout(this.#silent.get(socket));
    this.#silent.delete(socket);
  }

  async #lose(socket: WebSocket): Promise<void> {
    this.#hasSpoken(socket);
    await this.#room.lost(this.#lineOf(socket));
    this.#lines.delete(socket);
  }

  /** Always the same one for a socket. */
  #lineOf(socket: WebSocket): Line {
    const known = this.#lines.get(socket);
    if (known) return known;
    const line: Line = {
      say: (message) => say(socket, message),
      hangUp: () => {
        socket.serializeAttachment(false);
        socket.close(1000);
      },
    };
    this.#lines.set(socket, line);
    return line;
  }

  #keep(kept: Kept | undefined): void {
    const { storage } = this.ctx;
    // With the alarm. The host then frees the place.
    if (!kept) return void storage.deleteAll();
    storage.kv.put("kept", kept);
    const times = [kept.unusedUntil, kept.awayUntil].filter((time) => time !== undefined);
    void (times.length === 0 ? storage.deleteAlarm() : storage.setAlarm(Math.min(...times)));
  }
}

/** Counts the requests of all. Only a number and a day. */
export class Day extends DurableObject<Env> {
  add(requests: number): number {
    const { kv } = this.ctx.storage;
    const day = Math.floor(Date.now() / DAY);
    const kept = kv.get<{ readonly day: number; readonly requests: number }>("requests");
    const all = (kept?.day === day ? kept.requests : 0) + requests;
    if (requests > 0) kv.put("requests", { day, requests: all });
    return all;
  }
}

function say(socket: WebSocket, message: RelayMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // It is gone, and the host will say so.
  }
}

function there<T extends DurableObject<Env>>(env: Env, all: DurableObjectNamespace<T>, name: string): DurableObjectStub<T> {
  return (env.KEPT_IN === "eu" ? all.jurisdiction("eu") : all).getByName(name);
}

/** One for all requests that this part of the host answers. */
const front = new Front();

export default {
  fetch(request: Request, env: Env, context: ExecutionContext): Promise<Response> {
    const host: Host = {
      at: (name) => {
        const plan = there(env, env.PLANS, name);
        return { serve: (given) => plan.serve(given), open: (asked) => plan.fetch(asked) };
      },
      count: (requests) => there(env, env.DAYS, "requests").add(requests),
      mostADay: Number(env.MOST_A_DAY) || 90_000,
      isOn: env.RELAY !== "off",
      later: (work) => context.waitUntil(work),
      sayBye,
    };
    return front.answer(request, host);
  },
};

function sayBye(reason: RelayByeReason): Response {
  const { 0: theirs, 1: ours } = new WebSocketPair();
  ours.accept();
  say(ours, { type: "bye", reason });
  ours.close(1000);
  return new Response(null, { status: 101, webSocket: theirs });
}
