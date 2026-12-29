// The headers that come with the page for the web, and where its source is. See specs/006-online-version/contracts/hosting.md.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

/** The headers of a page with one script inside. The browser runs that one only. */
export function headersOf(page: string): Record<string, string> {
  const [script, ...others] = Array.from(page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g), ([, text = ""]) => text);
  if (script === undefined || others.length > 0) throw new Error("The page has to hold exactly one script.");
  const hash = createHash("sha256").update(script).digest("base64");
  const allowed = [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    // The menus and dialogs add a style while they are open, so a hash isn't enough. Only what is in the page counts, never a file.
    "style-src 'unsafe-inline'",
    "img-src data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ];
  return {
    "Content-Security-Policy": allowed.join("; "),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    // Asks each time whether there is a newer one.
    "Cache-Control": "no-cache",
  };
}

/** Puts them into the file that the host reads, and sends them from `vite preview` too, so that tests see what visitors get. */
export function addHeaders(): Plugin {
  let folder = "";
  return {
    name: "archi:headers",
    enforce: "post",
    configResolved: ({ root, build }) => {
      folder = resolve(root, build.outDir);
    },
    // After everything that changes the page.
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const page = bundle["index.html"];
        if (page?.type !== "asset") throw new Error("There is no page to protect.");
        const lines = Object.entries(headersOf(String(page.source))).map(([name, value]) => `  ${name}: ${value}`);
        this.emitFile({ type: "asset", fileName: "_headers", source: `/*\n${lines.join("\n")}\n` });
      },
    },
    configurePreviewServer(server) {
      const lines = readFileSync(resolve(folder, "_headers"), "utf8").split("\n").slice(1);
      server.middlewares.use((_request, response, next) => {
        for (const line of lines) {
          const [, name, value] = /^ {2}([^:]+): (.+)$/.exec(line) ?? [];
          if (name && value) response.setHeader(name, value);
        }
        next();
      });
    },
  };
}

/** The address of the source of one commit, from the `repository` of package.json. */
export const sourceOf = (repository: string | undefined, commit: string): string | undefined => repository && `${repository.replace(/(\.git)?\/?$/, "")}/tree/${commit}`;
