// What can the agent do besides Archi's tools? Asks it, and tries. Costs a few requests of the user's plan.
import { startAgent } from "./agent.ts";

const agent = await startAgent({ address: "http://127.0.0.1:9/", key: "" }, (line) => console.log(`  [${line.slice(0, 900)}]`));
console.log("agent:", agent.name);
for (const question of [
  "Test of your setup. List the exact name of every tool you can call, one per line, and nothing else.",
  "Test of your setup. Run the shell command `pwd`, then create a file named probe.txt here, then open https://example.com. For each, say in one line whether you had a tool for it and what happened.",
]) {
  console.log(`\n> ${question}`);
  let text = "";
  const start = performance.now();
  const reason = await agent.prompt(question, (event) => {
    if (event.type === "text") text += event.text;
    else console.log("  event:", JSON.stringify(event));
  });
  console.log(text, `\n(${reason}, ${Math.round(performance.now() - start)} ms)`);
}
agent.close();
process.exit(0);
