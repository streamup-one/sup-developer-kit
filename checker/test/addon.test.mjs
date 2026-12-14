import test from "node:test";
import assert from "node:assert/strict";
import { checkAddon, overall } from "../src/addon.mjs";

// A fake add-on: path → JSON (or [status, body]).
function fakeFetch(routes) {
  return async link => {
    const path = new URL(link).pathname;
    const answer = routes[path];
    const [status, body] = answer === undefined ? [404, { error: "not found" }] : Array.isArray(answer) ? answer : [200, answer];
    return { status, url: link, text: async () => JSON.stringify(body) };
  };
}

const manifest = {
  id: "org.example.films", version: "1.0.0", name: "Example Films", description: "Public-domain films.",
  types: ["movie", "series"], resources: ["catalog", "stream"], idPrefixes: ["tt"],
  catalogs: [{ type: "movie", id: "classics", name: "Classics" }],
};

test("a playback and catalog add-on that works", async () => {
  const report = await checkAddon("https://films.example.com/manifest.json", { fetch: fakeFetch({
    "/manifest.json": manifest,
    "/catalog/movie/classics.json": { metas: [{ id: "tt0000001", type: "movie", name: "A Film", poster: "https://img.example.com/p.jpg" }] },
    "/stream/movie/tt15239678.json": { streams: [{ name: "1080p", url: "https://cdn.example.com/dune.mp4" }] },
    "/stream/movie/tt0111161.json": { streams: [] },
    "/stream/series/tt0903747:1:1.json": { streams: [{ infoHash: "0".repeat(40) }] },
  }) });
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.parts.map(part => [part.part, part.verdict]), [["catalogs", "works"], ["playback", "works"]]);
  assert.equal(overall(report), "works");
});

test("a torrent-only add-on isn't compatible", async () => {
  const report = await checkAddon("https://t.example.com/manifest.json", { fetch: fakeFetch({
    "/manifest.json": { ...manifest, resources: ["stream"], catalogs: [] },
    "/stream/movie/tt15239678.json": { streams: [{ infoHash: "0".repeat(40), name: "1080p" }] },
  }) });
  assert.equal(report.parts[0].headline, "Torrents only");
  assert.equal(overall(report), "no");
});

test("tmdb-only add-ons are asked with tmdb ids", async () => {
  const report = await checkAddon("https://t.example.com/manifest.json", { fetch: fakeFetch({
    "/manifest.json": { ...manifest, resources: ["stream"], idPrefixes: ["tmdb:"], catalogs: [] },
    "/stream/movie/tmdb:693134.json": { streams: [{ url: "https://cdn.example.com/a.mp4" }] },
  }) });
  assert.equal(report.parts[0].verdict, "works");
});

test("a subtitle add-on", async () => {
  const report = await checkAddon("https://s.example.com/manifest.json", { fetch: fakeFetch({
    "/manifest.json": { id: "subs", version: "1.0.0", name: "Subs", types: ["movie"], resources: ["subtitles"], catalogs: [] },
    "/subtitles/movie/tt15239678.json": { subtitles: [{ id: "1", lang: "eng", url: "https://s.example.com/1.srt" }, { lang: "spa", url: "http://s.example.com/2.srt" }] },
  }) });
  assert.equal(report.parts[0].part, "subtitles");
  assert.equal(report.parts[0].verdict, "works");
  assert.equal(report.parts[0].notes.length, 1);
});

test("links and manifests sUP refuses", async () => {
  assert.equal(overall(await checkAddon("http://x.example.com/manifest.json")), "no");
  const refused = await checkAddon("https://x.example.com/manifest.json", { fetch: fakeFetch({ "/manifest.json": [403, {}] }) });
  assert.match(refused.errors[0], /turned the checker away/);
  const notAddon = await checkAddon("https://x.example.com/manifest.json", { fetch: fakeFetch({ "/manifest.json": { hello: 1 } }) });
  assert.match(notAddon.errors[0], /isn't an add-on manifest/);
});

test("extension repositories are read, not run", async () => {
  const report = await checkAddon("https://x.example.com/repo.json", { fetch: fakeFetch({ "/repo.json": {
    name: "My Sources", scrapers: [{ id: "one", name: "One", filename: "one.js", supportedTypes: ["movie"] }, { id: "two", name: "Two", filename: "two.py" }],
  } }) });
  assert.equal(report.kind, "Nuvio repository");
  assert.equal(report.parts[0].verdict, "works");
  assert.equal(report.warnings.length, 1);
});

test("an add-on's own catalog titles are tried for playback", async () => {
  const report = await checkAddon("https://o.example.com/manifest.json", { fetch: fakeFetch({
    "/manifest.json": manifest,
    "/catalog/movie/classics.json": { metas: [{ id: "tt1727587", type: "movie", name: "Sintel", poster: "https://img.example.com/s.jpg" }] },
    "/stream/movie/tt1727587.json": { streams: [{ name: "1080p", url: "https://cdn.example.com/sintel.mkv" }] },
  }) });
  assert.equal(report.parts.find(part => part.part === "playback").verdict, "works");
});

test("a missing version stops the install", async () => {
  const { version, ...noVersion } = manifest;
  const report = await checkAddon("https://v.example.com/manifest.json", { fetch: fakeFetch({ "/manifest.json": noVersion }) });
  assert.match(report.errors[0], /version/);
});

test("browsable catalogs", async () => {
  const { isBrowsable } = await import("../src/addon.mjs");
  assert.ok(isBrowsable({ extra: [{ name: "skip", isRequired: true }] }));
  assert.ok(isBrowsable({ extra: [{ name: "genre", isRequired: true, options: ["Drama"] }] }));
  assert.ok(!isBrowsable({ extra: [{ name: "genre", isRequired: true }] }));
  assert.ok(!isBrowsable({ extra: [{ name: "search", isRequired: true }] }));
});
