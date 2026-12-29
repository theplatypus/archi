// A host in memory: the front of the relay and what is behind it, as Cloudflare would join them.
import { type Given, serve } from "../../src/relay/desk";
import { Front, type Host, type Plans } from "../../src/relay/front";
import { PretendPage, PretendRelay } from "./pretend-page";

export const ADDRESS = "https://archi.example";

export class PretendHost implements Host {
  isOn = true;
  mostADay = 90_000;
  requests = 0;
  /** What the front has handed on, and to which place. */
  readonly given: { readonly name: string; readonly given: Given }[] = [];
  readonly opened: string[] = [];
  readonly byes: string[] = [];
  readonly plans = new Map<string, PretendRelay>();
  readonly working: Promise<unknown>[] = [];
  readonly front: Front;
  now = Date.UTC(2026, 11, 29, 12);

  constructor(random = () => 0.5) {
    this.front = new Front({ now: () => this.now, random });
  }

  readonly at = (name: string): Plans => {
    return {
      serve: (given) => {
        this.given.push({ name, given });
        return serve(given, this.planAt(name).room);
      },
      open: () => {
        this.opened.push(name);
        return Promise.resolve(new Response("open"));
      },
    };
  };
  readonly count = (requests: number) => Promise.resolve((this.requests += requests));
  readonly later = (work: Promise<unknown>) => void this.working.push(work);
  readonly sayBye = (reason: string) => {
    this.byes.push(reason);
    return new Response("bye");
  };

  planAt(name: string): PretendRelay {
    const plan = this.plans.get(name) ?? new PretendRelay(name);
    this.plans.set(name, plan);
    return plan;
  }

  async page(place: string): Promise<PretendPage> {
    const page = new PretendPage(this.planAt(place));
    await page.hello();
    return page;
  }

  ask(path: string, init: RequestInit = {}): Promise<Response> {
    return this.front.answer(new Request(ADDRESS + path, init), this);
  }

  /** As an assistant would. */
  async call(tool: string, input: Record<string, unknown>, headers: Record<string, string> = {}): Promise<{ status: number; text: string; failed: boolean }> {
    const answer = await this.ask("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-11-25", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: tool, arguments: input } }),
    });
    const text = await answer.text();
    if (answer.status !== 200) return { status: answer.status, text, failed: true };
    const { id, result } = JSON.parse(/^data: (\{.*)$/m.exec(text)?.[1] ?? text) as { id: number; result: { content: { text: string }[]; isError?: boolean } };
    if (id !== 7) throw new Error("The answer is for another request");
    return { status: 200, text: result.content[0]?.text ?? "", failed: result.isError === true };
  }
}
