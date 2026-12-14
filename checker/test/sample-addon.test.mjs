import test from "node:test";
import assert from "node:assert/strict";
import { checkAddon, overall } from "../src/addon.mjs";
import { answer } from "../../samples/addon/addon.mjs";

// The kit's own sample add-on, served from memory at a made-up address.
const sample = async link => {
  const body = answer(new URL(link).pathname.replace(/^\/open-movies/, ""));
  return { status: body ? 200 : 404, url: link, text: async () => JSON.stringify(body ?? { error: "Not found" }) };
};

test("the sample add-on works with sUP", async () => {
  const report = await checkAddon("https://example.github.io/open-movies/manifest.json", { fetch: sample, isPublicHost: async () => true });
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.parts.map(part => [part.part, part.verdict]), [["catalogs", "works"], ["playback", "works"]]);
  assert.equal(overall(report), "works");
});
