import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { checkSkinPack, contrastOnBlack } from "../src/skins.mjs";

const sample = await readFile(new URL("../../samples/skin-pack/marquee.json", import.meta.url), "utf8");

test("the sample skin pack works", () => {
  const report = checkSkinPack(sample, "https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/samples/skin-pack/marquee.json");
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.equal(report.name, "Marquee (sample)");
  assert.deepEqual(report.skins.map(skin => skin.layout), ["matinee", "headliner", "filmstrip"]);
  assert.equal(report.parts[0].headline, "Adding it puts on Marquee Cinema");
});

test("the default player sample is sUP's own look", async () => {
  const text = await readFile(new URL("../../samples/skin-pack/default.json", import.meta.url), "utf8");
  const report = checkSkinPack(text, "https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/samples/skin-pack/default.json");
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  // The defaults, and no accent: it wears the viewer's.
  assert.deepEqual(JSON.parse(text).skins, [
    { key: "default", name: "Default Player", layout: "filmstrip", titleFont: "system", shade: "standard" },
  ]);
});

test("an accent has to read on black", () => {
  assert.ok(contrastOnBlack("#E50914") < 4.5);
  assert.ok(contrastOnBlack("#F2B33D") > 11);
  const report = checkSkinPack(JSON.stringify({ format: "sup.skins", id: "a", name: "A",
    skins: [{ key: "red", layout: "headliner", accent: "#E50914" }, { key: "bad", layout: "matinee", accent: "red" }] }));
  assert.equal(report.errors.length, 2);
  assert.match(report.errors[0], /4\.38 to 1 on black/);
  assert.match(report.errors[1], /#RRGGBB/);
});

test("what sUP skips is an error, what it draws differently a warning", () => {
  const report = checkSkinPack(JSON.stringify({ format: "sup.skins", name: "A", homepage: "http://example.com",
    skins: [
      { key: "one", layout: "filmstrip", titleFont: "serif", shade: "darkest", glow: true },
      { key: "one", layout: "matinee" },
      { key: "bad key", layout: "matinee" },
      { key: "orbit", layout: "orbit" },
    ] }));
  assert.equal(report.errors.length, 3);
  assert.equal(report.skins.length, 1);
  assert.ok(report.warnings.some(warning => warning.includes(`Add an "id"`)));
  assert.ok(report.warnings.some(warning => warning.includes(`"homepage" must be an https link`)));
  assert.ok(report.warnings.some(warning => warning.includes(`"shade" must be one of light, standard, deep`)));
  assert.ok(report.warnings.some(warning => warning.includes(`Filmstrip shows the title's logo`)));
  assert.ok(report.warnings.some(warning => warning.includes(`sUP doesn't read "glow"`)));
  assert.match(checkSkinPack("{").errors[0], /isn't valid JSON/);
  assert.match(checkSkinPack(JSON.stringify({ format: "sup.posters" })).errors[0], /Not a skin pack/);
  assert.match(checkSkinPack(JSON.stringify({ format: "sup.skins", name: "A", skins: [] })).errors[0], /Add "skins"/);
});
