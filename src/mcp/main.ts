// The tools: started by an assistant, which speaks MCP on standard input and output. Nothing else may write there.
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { version } from "../../package.json";
import { ports } from "../bridge/messages";
import { openDoor } from "./door";

const door = await openDoor();

serveStdio(() => {
  const server = new McpServer({ name: "archi", title: "Archi", version });
  server.registerTool(
    "connect",
    {
      title: "Connect to Archi",
      description: "Says whether Archi's tools are ready for the plan that is open in Archi. Changes nothing.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => {
      const text = door
        ? `Archi's tools ${version} are ready on port ${door.port}, with Node ${process.versions.node}. Pages connected: ${door.pages.size}. ` +
          "This is a first check: plans can't be read yet."
        : `Archi's tools can't be reached, because ports ${ports[0]} to ${ports.at(-1)} are all in use. Close other assistants, then start this one again.`;
      return { content: [{ type: "text", text }], isError: !door };
    },
  );
  return server;
});

// The assistant has closed its side, even if it never said anything.
process.stdin.on("close", () => door?.close());
