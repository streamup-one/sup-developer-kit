import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { routes } from "./addon.mjs";

// Writes every answer as a file under public/, so any static host (GitHub
// Pages, Netlify, Cloudflare Pages…) can serve the add-on with no server.

const out = join(dirname(fileURLToPath(import.meta.url)), "public");
await rm(out, { recursive: true, force: true });
for (const [path, body] of Object.entries(routes())) {
  const file = join(out, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(body, null, 2)}\n`);
}
console.log(`Wrote ${Object.keys(routes()).length} files to ${out}`);
