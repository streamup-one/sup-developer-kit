// Badge packs and rating icon packs, checked the way the sUP apps and
// streamup.one read them.

export const maximumBadges = 500;
export const maximumIcons = 300;
const maximumInlineBytes = 512 * 1024;
const badgeListKeys = ["filters", "badges", "items", "entries", "pack"];
const badgeImageKeys = ["imageURL", "imageUrl", "image", "icon", "url", "src"];
const iconImageKeys = ["url", "icon", "image", "imageURL", "imageUrl", "src"];
const inlineImageTypes = new Set(["image/svg+xml", "image/png", "image/jpeg", "image/gif", "image/webp"]);

// The two-letter codes icon packs put in each icon's name, and the words
// that also identify them.
export const iconCodes = {
  IM: { name: "IMDb", keywords: ["imdb"] },
  RT: { name: "Rotten Tomatoes", keywords: ["tomatometer", "rotten", "tomatoes"] },
  PC: { name: "RT Audience", keywords: ["popcornmeter", "popcorn", "audience"] },
  MC: { name: "Metacritic", keywords: ["metacritic"] },
  LB: { name: "Letterboxd", keywords: ["letterboxd"] },
  TM: { name: "TMDB", keywords: ["tmdb", "themoviedb"] },
  TR: { name: "Trakt", keywords: ["trakt"] },
  AN: { name: "AniList", keywords: ["anilist"] },
  ML: { name: "MyAnimeList", keywords: ["myanimelist", "mal"] },
  RE: { name: "Roger Ebert", keywords: ["ebert"] },
};
const keywordOrder = ["PC", "IM", "RT", "MC", "LB", "TM", "TR", "AN", "ML", "RE"];

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const firstString = (entry, keys) => keys.map(key => entry[key]).find(value => typeof value === "string");

// An http(s) image link as sUP keeps it, or null.
export function imageLink(raw) {
  if (typeof raw !== "string") return null;
  const link = raw.trim().replaceAll(" ", "%20");
  if (!link || link.length > 2000 || !/^[\x21-\x7e]+$/.test(link) || /["<>\\^`{|}]/.test(link)) return null;
  try {
    const url = new URL(link);
    if (!["https:", "http:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password) return null;
  } catch { return null; }
  return link;
}

// Art kept inside the pack as a data: link, when sUP can draw it.
export function inlineImage(raw) {
  if (typeof raw !== "string" || !/^data:/i.test(raw.trim())) return null;
  const link = raw.trim();
  const comma = link.indexOf(",");
  if (comma < 0 || link.length > 4 * maximumInlineBytes) return null;
  const header = link.slice(5, comma).toLowerCase().split(";").map(part => part.trim());
  if (!inlineImageTypes.has(header[0])) return null;
  const body = link.slice(comma + 1);
  let size;
  if (header.slice(1).includes("base64")) {
    const compact = body.replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4) return null;
    size = Math.floor(compact.length * 3 / 4) - (compact.match(/=+$/)?.[0].length ?? 0);
  } else {
    try { size = new TextEncoder().encode(decodeURIComponent(body)).length; } catch { return null; }
  }
  return size && size <= maximumInlineBytes ? { type: header[0], size } : null;
}

// sUP's apps match patterns with ICU regular expressions (Apple's
// NSRegularExpression, Java's on Android). Most patterns are also valid in
// JavaScript once a leading inline flag such as (?i) becomes a flag.
export function testablePattern(pattern) {
  const match = /^\(\?([imsx]+)\)/.exec(pattern);
  const flags = new Set(match ? match[1].split("") : []);
  const body = match ? pattern.slice(match[0].length) : pattern;
  if (flags.has("x")) return { error: "uses the (?x) flag, which JavaScript can't read" };
  try {
    return { regex: new RegExp(body, `u${flags.has("i") ? "i" : ""}${flags.has("m") ? "m" : ""}${flags.has("s") ? "s" : ""}`) };
  } catch (error) {
    try { return { regex: new RegExp(body, flags.has("i") ? "i" : "") }; }
    catch { return { error: `isn't one JavaScript can read (${error.message.replace(/^Invalid regular expression: /, "")})` }; }
  }
}

// Release names each badge is tried against, to show what it matches.
export const sampleNames = [
  "Movie.2024.2160p.UHD.BluRay.REMUX.DV.HDR10.HEVC.TrueHD.Atmos.7.1-GROUP",
  "Movie 2024 1080p WEB-DL DDP5.1 H.264 MULTI",
  "Show.S01E01.720p.HDTV.x264.AAC.2.0",
  "Movie (2024) 4K HDR10+ AV1 Opus 5.1 [ITA ENG]",
];

function parseRoot(text, what) {
  try { return { root: JSON.parse(text) }; }
  catch (error) { return { error: `That isn't valid JSON: ${error.message}` }; }
}

export function checkBadgePack(text, sourceURL = null) {
  const report = { kind: "badge pack", name: null, errors: [], warnings: [], parts: [], badges: [] };
  const { root, error } = parseRoot(text);
  if (error) { report.errors.push(error); return report; }
  const entries = Array.isArray(root) ? root : isObject(root) ? badgeListKeys.map(key => root[key]).find(Array.isArray) : null;
  if (!entries) {
    report.errors.push(`No badges found. Put them in a "filters" (or "badges") list; each needs a name, a pattern and an image link.`);
    return report;
  }
  if (isObject(root) && typeof root.name === "string") report.name = root.name.trim().slice(0, 120);
  else report.warnings.push(`Add a "name": sUP shows it in the pack list. Without one it names the pack after its file.`);
  const groups = new Set();
  if (isObject(root) && Array.isArray(root.groups)) {
    for (const group of root.groups) {
      if (typeof group?.id === "string" && group.id.trim()) groups.add(group.id.trim());
      else report.warnings.push(`Every group needs an "id".`);
    }
    if (root.groups.length > 60) report.warnings.push("sUP reads the first 60 groups.");
  }
  const seen = new Set();
  let inlineWithoutLink = 0;
  entries.forEach((entry, index) => {
    const where = `Badge ${index + 1}${typeof entry?.name === "string" ? ` ("${entry.name}")` : ""}`;
    if (!isObject(entry)) { report.warnings.push(`${where} isn't an object.`); return; }
    const name = firstString(entry, ["name", "title", "label"])?.trim() || (typeof entry.id === "string" ? entry.id.trim() : "");
    const pattern = firstString(entry, ["pattern", "regex", "match"])?.trim();
    const image = firstString(entry, badgeImageKeys);
    if (!name) { report.warnings.push(`${where} has no "name" (or "id") and is skipped.`); return; }
    if (!pattern) { report.warnings.push(`${where} has no "pattern" and is skipped.`); return; }
    if (pattern.length > 512) { report.warnings.push(`${where}: its pattern is longer than 512 characters and is skipped.`); return; }
    if (image === undefined) { report.warnings.push(`${where} has no "imageURL" and is skipped.`); return; }
    let art = null;
    if (/^data:/i.test(image.trim())) {
      art = inlineImage(image);
      if (!art) report.warnings.push(`${where}: its data: image isn't an SVG, PNG, JPEG, GIF or WebP under 512 KB, and is skipped.`);
      else if (!sourceURL) { inlineWithoutLink++; return; }
    } else {
      art = imageLink(image);
      if (!art) report.warnings.push(`${where}: "${image.slice(0, 80)}" isn't an http(s) image link, and is skipped.`);
      else if (art.startsWith("http:")) report.warnings.push(`${where}: its image uses plain http, which Android TV doesn't draw. Use https.`);
      else if (/\.svg(?:[?#]|$)/i.test(art)) report.warnings.push(`${where}: sUP's apps don't draw SVG from a link. Use PNG (or put the SVG inside the pack as a data: link).`);
    }
    if (!art) return;
    const key = `${image}§${pattern}`;
    if (seen.has(key)) { report.warnings.push(`${where} repeats another badge's image and pattern.`); return; }
    seen.add(key);
    const group = firstString(entry, ["groupId", "groupID", "group", "category"])?.trim();
    if (group && groups.size && !groups.has(group)) report.warnings.push(`${where}: group "${group}" isn't in "groups".`);
    const tested = testablePattern(pattern);
    if (tested.error) report.warnings.push(`${where}: its pattern ${tested.error}. The apps match with ICU and may still read it, but streamup.one's preview can't.`);
    else if (pattern.includes("\\p{")) report.warnings.push(`${where}: streamup.one's preview reads \\p{…} differently from the apps. Spell the letters out instead.`);
    const matches = tested.regex ? sampleNames.filter(sample => tested.regex.test(sample)).length : null;
    report.badges.push({ name: name.slice(0, 120), pattern, group: group ?? null, matches });
  });
  if (report.badges.length > maximumBadges) report.errors.push(`This pack has ${report.badges.length} badges; sUP takes at most ${maximumBadges}.`);
  if (!report.badges.length) {
    report.errors.push(inlineWithoutLink ? "This pack keeps its art inside the file. Check it by its link instead, as sUP adds it."
      : "No usable badges: each needs a name, a pattern and an image link.");
  } else if (inlineWithoutLink) {
    report.warnings.push("Some art is kept inside the file. sUP adds such a pack only by its link, never as pasted text.");
  }
  if (report.badges.length) {
    report.parts.push({ verdict: report.errors.length ? "no" : "works", headline: report.errors.length ? "Not usable" : "sUP can use it",
      detail: `${report.badges.length} ${report.badges.length === 1 ? "badge" : "badges"} sUP can draw${groups.size ? ` in ${groups.size} groups` : ""}.`,
      notes: [] });
  }
  return report;
}

export function iconCode(name) {
  const tokens = String(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const exact = tokens.find(token => token.length === 2 && Object.hasOwn(iconCodes, token));
  if (exact) return exact;
  const lowercased = String(name).toLowerCase();
  const words = new Set(tokens.map(token => token.toLowerCase()));
  for (const code of keywordOrder) {
    if (iconCodes[code].keywords.some(keyword => keyword.length >= 5 ? lowercased.includes(keyword) : words.has(keyword))) return code;
  }
  return null;
}

export function checkIconPack(text, sourceURL = null) {
  const report = { kind: "rating icon pack", name: null, errors: [], warnings: [], parts: [], icons: [] };
  const { root, error } = parseRoot(text);
  if (error) { report.errors.push(error); return report; }
  const entries = Array.isArray(root) ? root : isObject(root)
    ? ["icons", "items", "pack", "entries"].map(key => root[key]).find(Array.isArray) ?? Object.values(root).find(value => Array.isArray(value) && value.length)
    : null;
  if (!entries) { report.errors.push(`No icons found. Put them in an "icons" list; each needs a name and an image link.`); return report; }
  if (isObject(root) && typeof root.name === "string") report.name = root.name.trim().slice(0, 120);
  const seen = new Set();
  entries.forEach((entry, index) => {
    const where = `Icon ${index + 1}${typeof entry?.name === "string" ? ` ("${entry.name}")` : ""}`;
    if (!isObject(entry)) { report.warnings.push(`${where} isn't an object.`); return; }
    const name = firstString(entry, ["name", "title", "label"])?.trim();
    const url = imageLink(firstString(entry, iconImageKeys));
    if (!name || !url) { report.warnings.push(`${where} needs a "name" and an http(s) image "url"; it's skipped.`); return; }
    if (seen.has(url)) { report.warnings.push(`${where} repeats another icon's image.`); return; }
    seen.add(url);
    const code = iconCode(name);
    if (!code) report.warnings.push(`${where}: sUP can't tell which rating it's for. Put a code such as (IM) or (RT) in its name.`);
    report.icons.push({ name: name.slice(0, 120), url, code });
  });
  if (report.icons.length > maximumIcons) report.errors.push(`This pack has ${report.icons.length} icons; sUP takes at most ${maximumIcons}.`);
  if (!report.icons.length) report.errors.push("No usable icons: each needs a name and an image link.");
  else {
    const covered = [...new Set(report.icons.map(icon => icon.code).filter(Boolean))];
    report.parts.push({ verdict: report.errors.length ? "no" : "works", headline: report.errors.length ? "Not usable" : "sUP can use it",
      detail: `${report.icons.length} ${report.icons.length === 1 ? "icon" : "icons"} for ${covered.map(code => iconCodes[code].name).join(", ") || "no rating sUP knows"}.`,
      notes: [] });
  }
  return report;
}
