// The built page and relay, run by Cloudflare's own program on this computer. Nothing goes online. Needs `npm run build`.
import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const root = resolve(import.meta.dirname, "../..");

const freePort = () =>
  new Promise<number>((done, fail) => {
    const server = createServer();
    server.on("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => (typeof address === "object" && address ? done(address.port) : fail(new Error("No port"))));
    });
  });

export class RelayHere {
  readonly #folder = mkdtempSync(join(tmpdir(), "archi-relay-"));
  readonly port: number;
  #process: ChildProcess | undefined;
  /** Everything its program has said. */
  written = "";

  readonly #by: "wrangler" | "workerd";

  private constructor(port: number, by: "wrangler" | "workerd") {
    this.port = port;
    this.#by = by;
  }

  /** `workerd` alone is how others host Archi, with the settings of its own file. */
  static async start(settings: Readonly<Record<string, string>> = {}, by: "wrangler" | "workerd" = "wrangler"): Promise<RelayHere> {
    const relay = new RelayHere(await freePort(), by);
    await relay.run(settings);
    return relay;
  }

  get address(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  /** Again after `stop`, at the same address and with what was kept. */
  async run(settings: Readonly<Record<string, string>> = {}): Promise<void> {
    const vars = Object.entries({ KEPT_IN: "here", ...settings }).flatMap(([name, value]) => ["--var", `${name}:${value}`]);
    const wrangler = join(root, "node_modules/wrangler/bin/wrangler.js");
    const given = ["dev", "--ip", "127.0.0.1", "--port", String(this.port), "--inspector-port", "0", "--persist-to", this.#folder, "--show-interactive-dev-session=false", ...vars];
    const alone = ["serve", "--experimental", "workerd.jsonc", "--socket-addr", `http=127.0.0.1:${this.port}`, "--data-dir", this.#folder];
    const [program, words] = this.#by === "workerd" ? [join(root, "node_modules/.bin/workerd"), alone] : [process.execPath, [wrangler, ...given]];
    const started = spawn(program, words, { cwd: root, stdio: "pipe", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
    this.#process = started;
    const hear = (data: Buffer) => {
      this.written += data.toString();
    };
    started.stdout.on("data", hear);
    started.stderr.on("data", hear);
    for (let tries = 0; tries < 300; tries++) {
      if (started.exitCode !== null) break;
      if (await fetch(this.address).then(({ ok }) => ok, () => false)) return;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error(`The relay didn't start:\n${this.written}`);
  }

  /** What it has kept stays. */
  async stop(): Promise<void> {
    const started = this.#process;
    this.#process = undefined;
    if (!started || started.exitCode !== null || started.signalCode !== null) return;
    const ended = new Promise((done) => started.once("exit", done));
    // With the usual signal, `workerd` waits for the pages that are open.
    started.kill(this.#by === "workerd" ? "SIGINT" : "SIGTERM");
    await ended;
  }

  async remove(): Promise<void> {
    await this.stop();
    rmSync(this.#folder, { recursive: true, force: true });
  }

  /** All that is on the disk, as bytes that can be searched. */
  get kept(): string {
    return readdirSync(this.#folder, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile())
      .map((file) => {
        const path = join(file.parentPath, file.name);
        try {
          return readFileSync(path, "latin1");
        } catch (error) {
          // Its program can remove a file at any moment.
          if (error instanceof Error && "code" in error && error.code === "ENOENT") return "";
          throw error;
        }
      })
      .join("\n");
  }

  /** An assistant, as it comes over the web. */
  async assistant(protocol: "newest" | "older" = "older", headers: Record<string, string> = {}) {
    const client = new Client({ name: "claude-ai", version: "1" }, { versionNegotiation: { mode: protocol === "newest" ? "auto" : "legacy" } });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${this.address}/mcp`), { requestInit: { headers } }));
    const ask = async (tool: string, input: Record<string, unknown> = {}) => {
      const { content, isError } = await client.callTool({ name: tool, arguments: input });
      return { text: content.map((part) => (part.type === "text" ? part.text : "")).join("\n"), failed: isError === true };
    };
    return { client, ask };
  }
}

export const keyIn = (text: string): string => /The key is ([2-9A-HJ-NP-Z]{42})\./.exec(text)?.[1] ?? /with this key: ([2-9A-HJ-NP-Z]{42})\./.exec(text)?.[1] ?? "";
