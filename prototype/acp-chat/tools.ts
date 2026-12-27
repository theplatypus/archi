// Archi's own tools, started by the agent. Agents may start them several times and stop them at will (Codex starts them
// twice), while the code of a page works once. So the helper holds the connection, and these only pass requests on.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import type { Door, Reply } from "../../src/mcp/door";
import { createServer } from "../../src/mcp/tools";

const { ARCHI_ASK: address = "", ARCHI_KEY: key = "" } = process.env;

const door: Door = {
  port: 0,
  connect: async () => ({ status: "connected", permission: "change" }),
  async ask(request) {
    try {
      const answer = await fetch(address, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(request) });
      return answer.ok ? ((await answer.json()) as Reply) : { status: "not-connected" };
    } catch {
      return { status: "not-connected" };
    }
  },
  close: () => {},
};

serveStdio(() => createServer(door));
