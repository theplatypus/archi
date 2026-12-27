// The chat of an Archi page, played by a test: it says exactly what the test wants, right or wrong.
import { once } from "node:events";
import WebSocket from "ws";
import { type ChatPageMessage, type HelperMessage, fromHelper, readChatMessage } from "../../src/bridge/chat";
import { version } from "../../src/bridge/messages";
import { isProof, makeNonce, prove } from "../../src/bridge/proof";

export interface Paired {
  readonly pairing: string;
  readonly key: string;
}

type Hello = Extract<HelperMessage, { type: "hello" }>;

export class TestChatPage {
  readonly #socket: WebSocket;
  readonly #port: number;
  readonly nonce = makeNonce();
  readonly heard: string[] = [];
  #wake: () => void = () => {};
  isClosed = false;

  private constructor(socket: WebSocket, port: number) {
    this.#socket = socket;
    this.#port = port;
    socket.on("message", (data: Buffer) => {
      this.heard.push(data.toString());
      this.#wake();
    });
    socket.on("close", () => {
      this.isClosed = true;
      this.#wake();
    });
    socket.on("error", () => {});
  }

  /** Comes in without a word. */
  static async enter(port: number): Promise<TestChatPage> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin: "null" });
    const page = new TestChatPage(socket, port);
    await once(socket, "open");
    return page;
  }

  /** Comes in with a pairing, and proves it. */
  static async known(port: number, { pairing, key }: Paired): Promise<TestChatPage> {
    const page = await TestChatPage.enter(port);
    page.send({ type: "hello", version, nonce: page.nonce, pairing });
    await page.prove(key);
    return page;
  }

  /** Comes in for the first time. The test decides what the user answers. */
  static async unknown(port: number, sign = "K7QF"): Promise<TestChatPage> {
    const page = await TestChatPage.enter(port);
    page.send({ type: "hello", version, nonce: page.nonce });
    await page.next();
    page.send({ type: "pair", sign });
    return page;
  }

  send(message: ChatPageMessage | Record<string, unknown>): void {
    this.#socket.send(JSON.stringify(message));
  }

  sendText(text: string): void {
    this.#socket.send(text);
  }

  /** The next message, or "closed". */
  async next(): Promise<HelperMessage | "closed"> {
    while (this.heard.length === 0) {
      if (this.isClosed) return "closed";
      await new Promise<void>((resolve) => (this.#wake = resolve));
    }
    const text = this.heard.shift() ?? "";
    const message = readChatMessage(fromHelper, text, true);
    if (!message) throw new Error(`The helper said ${text}`);
    return message;
  }

  /** Whether the helper knows the key. */
  async prove(key: string): Promise<boolean> {
    const hello = await this.next();
    if (hello === "closed" || hello.type !== "hello" || !("proof" in hello)) throw new Error(`Not a proof: ${JSON.stringify(hello)}`);
    const facts = this.facts(hello, key);
    if (!(await isProof(hello.proof, { ...facts, role: "tools" }))) return false;
    this.send({ type: "proof", proof: await prove({ ...facts, role: "page" }) });
    return true;
  }

  facts(hello: Hello, key: string) {
    return { program: "archi-chat", code: key, pageNonce: this.nonce, toolsNonce: hello.nonce, port: this.#port } as const;
  }

  leave(): void {
    this.#socket.terminate();
  }
}
