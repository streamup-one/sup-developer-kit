// Writes badges.json, pointing each badge at its art under the base link
// you give (where the art/ folder will be online):
//
//   node make-pack.mjs https://raw.githubusercontent.com/you/your-repo/main/art/
//
// Change art by giving it a new file name (or a new folder such as art/v2/):
// sUP keeps art it has already downloaded.

import { writeFile } from "node:fs/promises";

const base = process.argv[2] ?? "https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/samples/badge-pack/art/";
if (!/^https:\/\/.+\/$/.test(base)) {
  console.error("Give the https link of the folder that holds the art, ending in /.");
  process.exit(1);
}

// Groups decide each badge's tint in sUP: ids with "resolution" or "video"
// are gold, "codec" green, "audio" or "channel" white, "source" blue.
const groups = [
  { id: "resolution", name: "Resolution" },
  { id: "video-tech", name: "Picture" },
  { id: "video-codec", name: "Video Codec" },
  { id: "audio-channels", name: "Channels" },
  { id: "source", name: "Release" },
];

// Patterns are regular expressions over a release's name and description.
// sUP's apps use ICU syntax; (?i) at the start ignores case.
const badges = [
  ["4k", "resolution", "4K", "(?i)\\b(2160p|4k|uhd)\\b"],
  ["1080p", "resolution", "1080p", "(?i)\\b1080[pi]\\b"],
  ["720p", "resolution", "720p", "(?i)\\b720p\\b"],
  ["hdr", "video-tech", "HDR", "(?i)\\bhdr(10)?\\b"],
  ["hevc", "video-codec", "HEVC", "(?i)\\b(hevc|[hx]\\.?265)\\b"],
  ["av1", "video-codec", "AV1", "(?i)\\bav1\\b"],
  ["5-1", "audio-channels", "5.1", "(?i)((?<!\\d)5\\.1(?!\\d)|\\b6ch\\b)"],
  ["remux", "source", "Remux", "(?i)\\bremux\\b"],
  ["web", "source", "Web", "(?i)\\bweb[\\s._-]?(dl|rip)?\\b"],
];

const pack = {
  name: "Outline (sample)",
  groups,
  filters: badges.map(([id, groupId, name, pattern]) => ({ id, groupId, name, pattern, imageURL: `${base}${id}.png`, isEnabled: true })),
};
await writeFile(new URL("./badges.json", import.meta.url), `${JSON.stringify(pack, null, 2)}\n`);
console.log(`Wrote badges.json with ${badges.length} badges from ${base}`);
