// After a release: does the address give the page and the privacy notice of this build, and does the relay answer? Several times in a row, because old and
// new versions answer side by side at first. `node scripts/answers.ts <address> <what the relay answers to a stranger>`
import { readFileSync } from "node:fs";

const [address, expected] = process.argv.slice(2);
if (address === undefined || expected === undefined) throw new Error("Which address, and which answer of the relay?");

const IN_A_ROW = 12;
const GIVE_UP_AFTER = 5 * 60_000;
const built = (name: string) => readFileSync(new URL(`../dist/online/page/${name}.html`, import.meta.url), "utf8");
const pages = { "/": built("index"), "/privacy": built("privacy") };

/** What is wrong, or nothing. */
const look = async () => {
  for (const [path, page] of Object.entries(pages)) {
    const answer = await fetch(address + path);
    if (answer.status !== 200) return `${path} answers ${answer.status}`;
    if ((await answer.text()) !== page) return `${path} is of another version`;
  }
  const relay = await fetch(`${address}/page/2222222222222222`);
  return relay.status === Number(expected) ? undefined : `the relay answers ${relay.status}, not ${expected}`;
};

const start = Date.now();
let right = 0;
let wrong = "";
while (right < IN_A_ROW) {
  const problem = await look().catch((error: unknown) => String(error));
  right = problem === undefined ? right + 1 : 0;
  if (problem !== undefined && problem !== wrong) console.log((wrong = problem));
  if (Date.now() - start > GIVE_UP_AFTER) {
    console.error(`Not right after 5 minutes: ${wrong}. To go back to the version before: npx wrangler rollback`);
    process.exit(1);
  }
  await new Promise((done) => setTimeout(done, 1_000));
}
console.log(`${address} gives this version`);
