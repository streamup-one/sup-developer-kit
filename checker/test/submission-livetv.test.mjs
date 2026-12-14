import test from "node:test";
import assert from "node:assert/strict";
import { checkSubmission } from "../src/submission.mjs";
import { checkGuide, checkPlaylist, xmltvTime } from "../src/livetv.mjs";

const manifest = { id: "org.example.films", version: "1.0.0", name: "Example Films", types: ["movie"], resources: ["stream"] };
const fetchManifest = async () => ({ status: 200, text: async () => JSON.stringify(manifest) });

test("a submission file", async () => {
  const good = { manifestURL: "https://films.example.com/manifest.json", name: "Example Films", description: "Films.", tags: ["movies"], setup: null, iconURL: null, sourceURL: null };
  const report = await checkSubmission(JSON.stringify(good), null, { fetch: fetchManifest });
  assert.deepEqual(report.errors, []);
  assert.equal(report.parts[0].headline, "Ready to post");

  const bad = await checkSubmission(JSON.stringify({ ...good, manifestURL: "http://films.example.com/manifest.json", setup: { kind: "other" } }), null, { fetch: null });
  assert.equal(bad.errors.length, 2);
});

test("a bare manifest needs its link", async () => {
  const report = await checkSubmission(JSON.stringify(manifest), "https://films.example.com/manifest.json");
  assert.deepEqual(report.errors, []);
  assert.match(report.warnings[0], /bare manifest/);
});

test("playlists", () => {
  const playlist = [
    '#EXTM3U x-tvg-url="https://guide.example.com/guide.xml"',
    '#EXTINF:-1 tvg-id="news.example" tvg-logo="https://img.example.com/n.png" group-title="News;HD",Example News',
    "https://live.example.com/news.m3u8",
    "#EXTINF:-1,Old Channel",
    "http://live.example.com/old.ts|Referer=https://example.com/",
    "#EXTINF:-1,Not a link",
    "rtmp://live.example.com/x",
  ].join("\n");
  const report = checkPlaylist(playlist);
  assert.deepEqual(report.errors, []);
  assert.equal(report.channels.length, 2);
  assert.equal(report.channels[0].group, "News");
  assert.equal(report.parts[0].notes[0], "Guide: https://guide.example.com/guide.xml");
  assert.equal(report.warnings.length, 3);
  assert.match(checkPlaylist("not a playlist").errors[0], /#EXTM3U/);
});

test("guides", () => {
  assert.equal(xmltvTime("20261214120000 +0100"), Date.UTC(2026, 11, 14, 11));
  assert.equal(xmltvTime("20261214"), Date.UTC(2026, 11, 14));
  const now = Date.UTC(2026, 11, 14, 12);
  const guide = `<?xml version="1.0"?><tv>
    <channel id="news.example"><display-name>Example News</display-name></channel>
    <programme channel="news.example" start="20261214120000 +0000" stop="20261214130000 +0000"><title>Noon News</title></programme>
    <programme channel="news.example" start="bad"><title>Broken</title></programme>
  </tv>`;
  const report = checkGuide(guide, now);
  assert.deepEqual(report.errors, []);
  assert.equal(report.warnings.length, 1);
  assert.match(report.parts[0].detail, /1 channel, 2 programmes \(1 on now or soon\)/);
});
