import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { checkPosterPack } from "../src/posters.mjs";

const sample = await readFile(new URL("../../samples/poster-pack/noir.json", import.meta.url), "utf8");
const pack = extra => JSON.stringify({ format: "sup.posters", version: 1, id: "com.example.test", name: "Test",
  posters: [{ key: "a", look: "portrait" }], ...extra });

test("the sample poster pack works, and styles the looks it names", () => {
  const report = checkPosterPack(sample);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.equal(report.name, "Noir (sample)");
  assert.equal(report.posters.length, 5);
  assert.deepEqual(report.looks, { portrait: "portrait", editorial: "editorial", square: "square", appleWide: "wide" });
});

test("what sUP refuses or skips is an error", () => {
  const errors = text => checkPosterPack(text).errors.join("\n");
  assert.match(errors("{"), /valid JSON/);
  assert.match(errors(JSON.stringify({ format: "sup.badges" })), /needs "format": "sup.posters"/);
  assert.match(errors(pack({ version: 2 })), /"version" must be 1/);
  assert.match(errors(pack({ name: "" })), /Add a "name"/);
  assert.match(errors(pack({ posters: [] })), /Add "posters"/);
  assert.match(errors(pack({ posters: [{ key: "a b", look: "portrait" }] })), /needs a "key"/);
  assert.match(errors(pack({ posters: [{ key: "a", look: "circle" }] })), /"look" must be one of/);
  assert.match(errors(pack({ posters: [{ key: "a", look: "portrait" }, { key: "a", look: "square" }] })), /already has this key/);
  assert.match(errors(pack({ posters: Array.from({ length: 26 }, (_, index) => ({ key: `p${index}`, look: "portrait" })) })),
    /at most 25 posters; sUP skips the other 1/);
  assert.match(errors(pack({ looks: { square: "a" } })), /"looks": square names "a", a portrait poster/);
  assert.match(errors(pack({ looks: { portrait: "b" } })), /isn't one of the pack's posters/);
});

test("what sUP draws differently from what the pack says is a warning", () => {
  const warnings = poster => checkPosterPack(pack({ posters: [{ key: "a", ...poster }] })).warnings.join("\n");
  assert.match(warnings({ look: "portrait", frame: "sparkles" }), /"frame" must be one of none, hairline, accent, gold; sUP draws the default/);
  assert.match(warnings({ look: "appleWide", style: "edge" }), /Edge needs a tall card/);
  assert.match(warnings({ look: "portrait", ratings: ["imdb", "nope"] }), /doesn't know the rating nope/);
  assert.match(warnings({ look: "portrait", fields: ["rating", "cast"] }), /doesn't know the field cast/);
  assert.match(warnings({ look: "portrait", dimsWatched: "yes" }), /must be true or false/);
  assert.match(warnings({ look: "portrait", sparkle: true }), /doesn't read "sparkle"/);
  assert.match(checkPosterPack(pack({ id: undefined })).warnings.join("\n"), /Add an "id"/);
  assert.match(checkPosterPack(pack({ homepage: "http://example.com" })).warnings.join("\n"), /must be an https link/);
});
