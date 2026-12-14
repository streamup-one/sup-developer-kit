#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { checkAddon, overall } from "../src/addon.mjs";
import { isPublicHost } from "../src/node-network.mjs";

const usage = `sup-check: checks things made for sUP the way sUP reads them.

  sup-check <add-on link>         an add-on (its manifest.json link) or an
                                  extension repository
  sup-check badges <file|link>    a badge pack
  sup-check icons <file|link>     a rating icon pack
  sup-check posters <file|link>   a poster pack
  sup-check skins <file|link>     a skin pack
  sup-check submission <file|link> an add-on repository submission
  sup-check playlist <file|link>  a live TV playlist (.m3u)
  sup-check guide <file|link>     a live TV guide (XMLTV .xml)

Options:
  --json     print the full report as JSON
  --offline  for a submission: check the file without reading its manifest
  --help   show this help

Exit status: 0 works, 1 not compatible, 2 not sure (some parts didn't check out).`;

const args = process.argv.slice(2);
const json = args.includes("--json");
const [first, second] = args.filter(arg => !arg.startsWith("--"));
if (!first || args.includes("--help")) {
  console.log(usage);
  process.exit(first || args.includes("--help") ? 0 : 1);
}

const marks = { works: "✓", unsure: "?", no: "✗" };
const words = { works: "Works with sUP", unsure: "Not sure yet", no: "Not compatible" };

// Text from a file path or an https link.
async function source(input) {
  if (/^https:\/\//i.test(input)) {
    const response = await fetch(input, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`${input} answered ${response.status}.`);
    return { text: await response.text(), link: response.url || input };
  }
  return { text: await readFile(input, "utf8"), link: null };
}

function print(report, level) {
  if (json) {
    console.log(JSON.stringify({ ...report, overall: level }, null, 2));
    return;
  }
  console.log(`${marks[level]} ${words[level]}${report.name ? `: ${report.name}` : ""}${report.kind ? ` (${report.kind})` : ""}`);
  if (report.link) console.log(`  ${report.link}`);
  for (const error of report.errors ?? []) console.log(`  ✗ ${error}`);
  for (const part of report.parts ?? []) {
    console.log(`\n  ${marks[part.verdict]} ${part.part ? `${part.part}: ` : ""}${part.headline}`);
    console.log(`    ${part.detail}`);
    for (const note of part.notes ?? []) console.log(`    · ${note}`);
  }
  if (report.warnings?.length) {
    console.log("\n  Warnings:");
    for (const warning of report.warnings) console.log(`    ! ${warning}`);
  }
}

const exitCode = { works: 0, no: 1, unsure: 2 };
let report;
let level;
try {
  if (["badges", "icons", "posters", "skins", "submission", "playlist", "guide"].includes(first)) {
    if (!second) throw new Error(`Give the ${first} file or link: sup-check ${first} <file|link>`);
    const { checkBadgePack, checkIconPack } = await import("../src/packs.mjs");
    const { checkSubmission } = await import("../src/submission.mjs");
    const { checkPlaylist, checkGuide } = await import("../src/livetv.mjs");
    const { checkPosterPack } = await import("../src/posters.mjs");
    const { checkSkinPack } = await import("../src/skins.mjs");
    const { text, link } = await source(second);
    report = first === "badges" ? checkBadgePack(text, link) : first === "icons" ? checkIconPack(text, link)
      : first === "posters" ? checkPosterPack(text, link)
      : first === "skins" ? checkSkinPack(text, link)
      : first === "playlist" ? checkPlaylist(text) : first === "guide" ? checkGuide(text)
      : await checkSubmission(text, link, args.includes("--offline") ? { fetch: null } : {});
    level = report.errors.length ? "no" : "works";
  } else {
    report = await checkAddon(first, { isPublicHost });
    level = overall(report);
  }
} catch (error) {
  report = { errors: [error.message], warnings: [], parts: [] };
  level = "no";
}
print(report, level);
process.exit(exitCode[level]);
