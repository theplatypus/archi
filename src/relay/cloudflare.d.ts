// The part of Cloudflare Workers that `worker.ts` uses. Cloudflare's own types would replace those of the browser everywhere.
interface WebSocket {
  accept(): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

interface ResponseInit {
  webSocket?: WebSocket;
}

declare class WebSocketPair {
  readonly 0: WebSocket;
  readonly 1: WebSocket;
}

declare class WebSocketRequestResponsePair {
  constructor(request: string, response: string);
}

interface DurableObjectState {
  readonly storage: {
    readonly kv: { get<T>(key: string): T | undefined; put(key: string, value: unknown): void };
    deleteAll(): Promise<void>;
    setAlarm(time: number): Promise<void>;
    deleteAlarm(): Promise<void>;
  };
  acceptWebSocket(socket: WebSocket): void;
  getWebSockets(): WebSocket[];
  setWebSocketAutoResponse(pair: WebSocketRequestResponsePair): void;
}

/** Its methods, called from elsewhere. Every answer comes later. */
type DurableObjectStub<T> = {
  [Name in Exclude<keyof T, "fetch">]: T[Name] extends (...given: infer Given) => infer Answer ? (...given: Given) => Promise<Awaited<Answer>> : never;
} & { fetch(request: Request): Promise<Response> };

interface DurableObjectNamespace<T> {
  getByName(name: string): DurableObjectStub<T>;
  jurisdiction(name: "eu"): DurableObjectNamespace<T>;
}

interface ExecutionContext {
  waitUntil(work: Promise<unknown>): void;
}

declare module "cloudflare:workers" {
  export abstract class DurableObject<Env> {
    protected readonly ctx: DurableObjectState;
    protected readonly env: Env;
    constructor(context: DurableObjectState, env: Env);
    fetch?(request: Request): Response | Promise<Response>;
    alarm?(): void | Promise<void>;
    webSocketMessage?(socket: WebSocket, data: string | ArrayBuffer): void | Promise<void>;
    webSocketClose?(socket: WebSocket): void | Promise<void>;
    webSocketError?(socket: WebSocket): void | Promise<void>;
  }
}
