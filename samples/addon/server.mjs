import { createServer } from "node:http";
import { answer } from "./addon.mjs";

// Serves the add-on live: node server.mjs, then add
// http://localhost:7000/manifest.json to a Stremio-compatible app on this
// computer. sUP itself needs a public https link (see the README).

const port = Number(process.env.PORT ?? 7000);
createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  const body = request.method === "GET" ? answer(path) : null;
  response.writeHead(body ? 200 : 404, {
    "Content-Type": "application/json; charset=utf-8",
    // Apps and web pages on other sites read add-ons, so allow any origin.
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=3600",
  });
  response.end(JSON.stringify(body ?? { error: "Not found" }));
}).listen(port, () => console.log(`Open Movies sample: http://localhost:${port}/manifest.json`));
