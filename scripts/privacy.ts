// The privacy notice of the page for the web, made from its part of PRIVACY.md, so that there is one text only.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

const root = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

const escaped = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const words = (text: string) =>
  escaped(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[(.+?)\]\((https:.+?)\)/g, '<a href="$2" rel="noreferrer">$1</a>');
const idOf = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, "-");

/** Only what the notice uses: titles, paragraphs, lists, links and bold. */
function pageOf(markdown: string): string {
  return markdown
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const title = /^### (.+)$/.exec(block)?.[1];
      if (title !== undefined) return `<h2 id="${idOf(title)}">${words(title)}</h2>`;
      if (block.startsWith("- ")) return `<ul>\n${block.slice(2).split("\n- ").map((item) => `<li>${words(item.replaceAll("\n ", ""))}</li>`).join("\n")}\n</ul>`;
      return `<p>${words(block.replaceAll("\n", " "))}</p>`;
    })
    .join("\n");
}

export function privacyPage(notice = read("PRIVACY.md"), holder = read("NOTICE")): string {
  const part = /^## Archi online\n([\s\S]*?)^## /m.exec(notice)?.[1];
  const address = /<([^\s@>]+@[^\s>]+)>/.exec(holder)?.[1];
  if (part === undefined || address === undefined) throw new Error("The privacy notice has no part about Archi online, or nobody to write to.");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy – Archi</title>
<style>
body { max-width: 640px; margin: 0 auto; padding: 32px 20px 64px; font: 16px/1.55 system-ui, sans-serif; color: #1f2933; background: #fff; }
h1 { font-size: 26px; } h2 { margin-top: 32px; font-size: 18px; } li { margin: 8px 0; } a { color: inherit; }
</style>
</head>
<body>
<h1>What happens to my plan</h1>
${pageOf(part)}
<h2 id="questions">Questions</h2>
<p>Write to <a href="mailto:${escaped(address)}">${escaped(address)}</a>.</p>
<p>Archi isn't made, endorsed or sponsored by any company behind an assistant, nor by Cloudflare.</p>
</body>
</html>
`;
}

/** The host gives it at `/privacy`. */
export const addPrivacy = (): Plugin => ({
  name: "archi:privacy",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "privacy.html", source: privacyPage() });
  },
});
