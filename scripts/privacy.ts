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
    .replace(/\[(.+?)\]\(((?:https|mailto):.+?)\)/g, '<a href="$2" rel="noreferrer">$1</a>');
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

/** `source` is the address of the source of this version, once it is public. */
export function privacyPage(source?: string, notice = read("PRIVACY.md")): string {
  const part = /^## Archi online\n([\s\S]*?)^## /m.exec(notice)?.[1];
  if (part === undefined || !part.includes("](mailto:")) throw new Error("PRIVACY.md has no part about Archi online, or nobody to write to.");
  // The last title of the part is that of the Archi without a server.
  const where = source === undefined ? "Where to get it will be here as soon as Archi's source is public." : `[How to get it](${source}#build-and-open-it)`;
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
${pageOf(`${part.trim()}\n\n${where}`)}
<h2>Independent</h2>
<p>Archi isn't made, endorsed or sponsored by any company behind an assistant, or by one that hosts it.</p>
</body>
</html>
`;
}

/** The host gives it at `/privacy`. */
export const addPrivacy = (source?: string): Plugin => ({
  name: "archi:privacy",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "privacy.html", source: privacyPage(source) });
  },
});
