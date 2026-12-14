import test from "node:test";
import assert from "node:assert/strict";
import { httpsURL, linkProblem, manifestURL } from "../src/links.mjs";
import { isNoticeRow, playableRows, streamVerdict, checkTitles } from "../src/streams.mjs";

const addon = "https://addon.example.com/manifest.json";

test("links: only public https links without ports or IP addresses", () => {
  assert.ok(httpsURL("https://cdn.example.com/film.mp4"));
  for (const bad of ["http://cdn.example.com/a.mp4", "https://cdn.example.com:8443/a.mp4", "https://192.168.1.4/a.mp4",
    "https://[2001:db8::1]/a.mp4", "https://box.local/a.mp4", "https://user:pw@cdn.example.com/a.mp4", "https://localhost/a.mp4"]) {
    assert.equal(httpsURL(bad), null, bad);
    assert.ok(linkProblem(bad), bad);
  }
});

test("links: pasted add-on links become manifest links", () => {
  assert.equal(manifestURL("stremio://addon.example.com/manifest.json").href, addon);
  assert.equal(manifestURL("https://addon.example.com/configure").href, addon);
  assert.equal(manifestURL("https://addon.example.com/abc/").href, "https://addon.example.com/abc/manifest.json");
  assert.equal(manifestURL("https://github.com/someone/my-addon").href, "https://raw.githubusercontent.com/someone/my-addon/HEAD/manifest.json");
  assert.equal(manifestURL("http://addon.example.com/manifest.json"), null);
});

test("notice rows start with a status emoji", () => {
  assert.ok(isNoticeRow("⚠️ Set up your debrid key"));
  assert.ok(isNoticeRow(null, "[❌] Key expired"));
  assert.ok(!isNoticeRow("4K HDR", "Big Buck Bunny"));
});

test("playable rows: the rules sUP applies to each row", async () => {
  const secret = "a".repeat(24);
  const link = `https://addon.example.com/${secret}/manifest.json`;
  const rows = await playableRows([
    { name: "1080p", url: "https://cdn.example.com/a.mp4" },
    { name: "1080p again", url: "https://cdn.example.com/a.mp4" },
    { name: "plain", url: "http://cdn.example.com/b.mp4" },
    { name: "torrent", infoHash: "0".repeat(40) },
    { name: "⚠️ Key expired", url: "https://cdn.example.com/c.mp4" },
    { name: "own status clip", url: "https://addon.example.com/videos/failed_access.mp4" },
    { name: "setup elsewhere", url: `https://other.example.net/${secret}/d.mp4` },
    { name: "setup on own host", url: `https://addon.example.com/${secret}/play/e.mp4` },
    { name: "cookie", url: "https://cdn.example.com/f.mp4", behaviorHints: { proxyHeaders: { request: { Cookie: "x=1" } } } },
    { name: "referer", url: "https://cdn.example.com/g.mp4", behaviorHints: { proxyHeaders: { request: { Referer: "https://site.example.com/" } } } },
  ], link);
  assert.deepEqual(rows.files.map(file => file.stream.name), ["1080p", "setup on own host", "referer"]);
  assert.equal(rows.listed, 10);
  assert.equal(Object.values(rows.dropped).reduce((a, b) => a + b, 0), 7);
});

test("playable rows: hosts that aren't public are left out", async () => {
  const rows = await playableRows([{ url: "https://private.example.com/a.mp4" }, { url: "https://cdn.example.com/b.mp4" }], addon,
    { isPublicHost: async url => url.hostname !== "private.example.com" });
  assert.deepEqual(rows.files.map(file => file.url), ["https://cdn.example.com/b.mp4"]);
});

test("stream verdicts", () => {
  const [dune, shawshank] = checkTitles;
  assert.equal(streamVerdict([{ title: dune, files: [{}], rows: [{ url: "https://x.example.com/a.mp4" }] }]).verdict, "works");
  assert.equal(streamVerdict([{ title: dune, files: [], rows: [{ infoHash: "0".repeat(40) }] }]).headline, "Torrents only");
  assert.equal(streamVerdict([{ title: dune, files: [], rows: [{ name: "⚠️ Configure me" }] }]).headline, "It sent a notice, not files");
  assert.equal(streamVerdict([{ title: dune, files: [], rows: [{ externalUrl: "https://shop.example.com" }] }]).headline, "Only web pages");
  assert.equal(streamVerdict([{ title: dune, error: { status: 403 } }, { title: shawshank, error: { status: 403 } }]).headline, "It refused sUP");
  assert.equal(streamVerdict([{ title: dune, error: { message: "timeout" } }]).verdict, "unsure");
  assert.equal(streamVerdict([{ title: dune, files: [], rows: [] }]).headline, "Found nothing to test");
});
