import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { checkAddon } from "../src/addon.mjs";

const folder = new URL("../../samples/extension/", import.meta.url);

test("the sample extension repository is accepted", async () => {
  const manifest = await readFile(new URL("manifest.json", folder), "utf8");
  const fetch = async link => ({ status: link.endsWith("/manifest.json") ? 200 : 404, url: link, text: async () => manifest });
  const report = await checkAddon("https://example.github.io/open-movies-extension/manifest.json", { fetch });
  assert.deepEqual(report.errors, []);
  assert.equal(report.parts[0].verdict, "works", JSON.stringify(report.parts));
});

test("the sample extension answers the way sUP calls it", async () => {
  // sUP wraps a script as (function (module, exports, require) { … }).
  const code = await readFile(new URL("open-movies.js", folder), "utf8");
  const module = { exports: {} };
  vm.runInNewContext(`(function (module, exports, require) {\n${code}\n})`)(module, module.exports, () => { throw new Error("no modules"); });
  const streams = await module.exports.getStreams("133701", "movie", undefined, undefined);
  assert.equal(streams.length, 1);
  assert.match(streams[0].url, /^https:\/\/download\.blender\.org\//);
  assert.equal(streams[0].subtitles[0].lang, "eng");
  // (The script runs in its own realm, so compare lengths, not arrays.)
  assert.equal((await module.exports.getStreams("1", "movie")).length, 0);
  assert.equal((await module.exports.getStreams("45745", "tv", 1, 1)).length, 0);
});
