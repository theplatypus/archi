// The tools: started by an assistant, which speaks MCP on standard input and output. Nothing else may write there.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { openDoor } from "./door";
import { createServer } from "./tools";

const door = await openDoor();

serveStdio(() => createServer(door));

// The assistant has closed its side, even if it never said anything.
process.stdin.on("close", () => door?.close());
