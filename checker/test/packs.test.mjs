import test from "node:test";
import assert from "node:assert/strict";
import { checkBadgePack, checkIconPack, iconCode, testablePattern } from "../src/packs.mjs";

const pack = (filters, extra = {}) => JSON.stringify({ name: "Test", groups: [{ id: "resolution", name: "Resolution" }], filters, ...extra });
const badge = (id, pattern, imageURL = `https://art.example.com/${id}.png`) => ({ id, groupId: "resolution", name: id.toUpperCase(), pattern, imageURL });

test("a good badge pack", () => {
  const report = checkBadgePack(pack([badge("4k", "(?i)\\b(2160p|4k|uhd)\\b"), badge("1080p", "(?i)\\b1080p\\b")]));
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.equal(report.badges.length, 2);
  assert.equal(report.badges[0].matches, 2);
  assert.equal(report.parts[0].verdict, "works");
});

test("badges that sUP skips are named", () => {
  const report = checkBadgePack(pack([
    badge("good", "(?i)remux"),
    { id: "no-pattern", imageURL: "https://art.example.com/x.png" },
    badge("http", "(?i)hdr", "http://art.example.com/hdr.png"),
    badge("svg", "(?i)dv", "https://art.example.com/dv.svg"),
    badge("bad", "(?i)(unclosed", "https://art.example.com/bad.png"),
    badge("other-group", "(?i)atmos"),
  ].map((entry, index) => index === 5 ? { ...entry, groupId: "audio" } : entry)));
  assert.deepEqual(report.errors, []);
  assert.equal(report.badges.length, 5);
  const text = report.warnings.join("\n");
  assert.match(text, /no "pattern"/);
  assert.match(text, /Android TV/);
  assert.match(text, /SVG/);
  assert.match(text, /JavaScript/);
  assert.match(text, /group "audio"/);
});

test("art inside the file needs the pack's link", () => {
  const inline = "data:image/png;base64," + btoa("png bytes here!!");
  const text = pack([badge("x", "(?i)x", inline)]);
  assert.match(checkBadgePack(text).errors[0], /by its link/);
  assert.deepEqual(checkBadgePack(text, "https://packs.example.com/badges.json").errors, []);
});

test("not a badge pack", () => {
  assert.match(checkBadgePack("{").errors[0], /valid JSON/);
  assert.match(checkBadgePack('{"name":"x"}').errors[0], /No badges/);
});

test("inline flags become JavaScript flags", () => {
  assert.equal(testablePattern("(?i)HEVC").regex.test("x265 hevc"), true);
  assert.ok(testablePattern("(?x) a b").error);
});

test("rating icon packs", () => {
  const report = checkIconPack(JSON.stringify({ name: "Icons", icons: [
    { name: "IMDb (IM)", url: "https://art.example.com/imdb.png" },
    { name: "RT (Rotten Tomatoes)", url: "https://art.example.com/rt.png" },
    { name: "Popcorn", url: "https://art.example.com/pc.png" },
    { name: "Something", url: "https://art.example.com/s.png" },
  ] }));
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.icons.map(icon => icon.code), ["IM", "RT", "PC", null]);
  assert.match(report.warnings[0], /can't tell which rating/);
  assert.equal(iconCode("Letterboxd"), "LB");
  assert.equal(iconCode("mal score"), "ML");
});
