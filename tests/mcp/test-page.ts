// An Archi page played by a test: it says exactly what the test wants, right or wrong.
import { once } from "node:events";
import WebSocket from "ws";
import { type PageMessage, type Permission, type Result, type ToolsMessage, fromTools, readMessage, version } from "../../src/bridge/messages";
import { isProof, makeNonce, prove, readCode } from "../../src/bridge/proof";

/** Of these tests only, so that an Archi that is open on this computer doesn't come in. */
export const testPorts = Array.from({ length: 10 }, (_, index) => 47_200 + index);

type Hello = Extract<ToolsMessage, { type: "hello" }>;

export class TestPage {
  readonly #socket: WebSocket;
  readonly #port: number;
  readonly nonce = makeNonce();
  readonly heard: string[] = [];
  #wake: () => void = () => {};
  isClosed = false;
  /** Why the tools closed, as a WebSocket says it. */
  closeCode = 0;

  private constructor(socket: WebSocket, port: number) {
    this.#socket = socket;
    this.#port = port;
    socket.on("message", (data: Buffer) => {
      this.heard.push(data.toString());
      this.#wake();
    });
    socket.on("close", (code) => {
      this.closeCode = code;
      this.isClosed = true;
      this.#wake();
    });
    socket.on("error", () => {});
  }

  /** Comes in and says hello. */
  static async enter(port: number, hello: Record<string, unknown> = {}): Promise<TestPage> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin: "null" });
    const page = new TestPage(socket, port);
    await once(socket, "open");
    page.send({ type: "hello", version, nonce: page.nonce, ...hello });
    return page;
  }

  /** Comes in, and answers the tools as Archi does. The user's answer is left to the test. */
  static async withCode(port: number, code: string): Promise<TestPage> {
    const page = await TestPage.enter(port);
    void page.prove(code);
    return page;
  }

  send(message: PageMessage | Record<string, unknown>): void {
    this.#socket.send(JSON.stringify(message));
  }

  sendText(text: string): void {
    this.#socket.send(text);
  }

  /** The next message, or "closed". */
  async next(): Promise<ToolsMessage | "closed"> {
    while (this.heard.length === 0) {
      if (this.isClosed) return "closed";
      await new Promise<void>((resolve) => (this.#wake = resolve));
    }
    const text = this.heard.shift() ?? "";
    const message = readMessage(fromTools, text);
    if (!message) throw new Error(`The tools said ${text}`);
    return message;
  }

  async nextHello(): Promise<Hello> {
    const message = await this.next();
    if (message === "closed" || message.type !== "hello") throw new Error(`Not a hello: ${JSON.stringify(message)}`);
    return message;
  }

  /** Whether the tools know the code. Proves it back when they do, and says so when they don't. */
  async prove(code: string): Promise<Hello | undefined> {
    const hello = await this.nextHello();
    const facts = { code: readCode(code) ?? "", pageNonce: this.nonce, toolsNonce: hello.nonce, port: this.#port };
    if (await isProof(hello.proof, { ...facts, role: "tools" })) {
      this.send({ type: "proof", proof: await prove({ ...facts, role: "page" }) });
      return hello;
    }
    this.send({ type: "bye", reason: "wrong-code" });
    this.close();
    return undefined;
  }

  approve(permission: Permission = "change"): void {
    this.send({ type: "approved", permission });
  }

  /** Answers the next request. */
  async answer(result: Result): Promise<ToolsMessage> {
    const request = await this.next();
    if (request === "closed" || request.type !== "request") throw new Error(`Not a request: ${JSON.stringify(request)}`);
    this.send({ type: "answer", id: request.id, result });
    return request;
  }

  close(): void {
    this.#socket.close();
  }
}
