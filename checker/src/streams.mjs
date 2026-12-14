import { httpsURL, linkProblem, privateParts } from "./links.mjs";

// The titles an add-on is asked for when it's checked: a recent film, a
// classic and a show's first episode, which nearly every source covers.
export const checkTitles = [
  { kind: "movie", id: "tt15239678", tmdb: "tmdb:693134", name: "Dune: Part Two" },
  { kind: "movie", id: "tt0111161", tmdb: "tmdb:278", name: "The Shawshank Redemption" },
  { kind: "series", id: "tt0903747:1:1", tmdb: "tmdb:1396:1:1", name: "Breaking Bad (S1 E1)" },
];

// Rows that are a message, not a file: sUP shows none of them as a source.
export const noticeMarks = ["🚫", "ℹ", "⚠", "❌", "🔄", "⛔", "🛑", "📊"];
export function isNoticeRow(...texts) {
  return texts.some(text => {
    const plain = String(text ?? "").replace(/[︎️]/g, "").trim();
    return noticeMarks.some(mark => plain.startsWith(mark) || plain.startsWith(`[${mark}`));
  });
}

// An add-on's own placeholder clips on its own host ("invalid key" videos,
// status videos, donation rows). Case-sensitive: `/Videos/<id>/stream` on a
// media server is a real file.
const statusPath = /^\/(?:videos\/[\w-]+\.mp4$|status\/video\/|donations?\/)/;
const allowedHeader = /^(?:referer|origin|user-agent|accept|accept-language|sec-fetch-(?:dest|mode|site)|dnt)$/i;
const ignoredHeader = /^(?:connection|accept-encoding|range|icy-metadata)$/i;
export const maximumRows = 120;
export const maximumHosts = 10;
export const maximumFiles = 50;

// Why sUP left a row out, for a developer.
function rowProblem(stream) {
  if (!stream || typeof stream !== "object") return "not an object";
  if (typeof stream.url !== "string" || !stream.url) {
    if (typeof stream.infoHash === "string") return "torrent (plays only through a debrid service)";
    if (stream.nzbUrl) return "usenet link";
    if (stream.ytId || stream.externalUrl) return "web page or YouTube video, not a file";
    return "no url";
  }
  return linkProblem(stream.url) ?? "link refused";
}

// The rows of a stream answer that sUP can play, and why the rest were left
// out. `isPublicHost(url)` may check each file host (the command-line checker
// looks its name up); it defaults to yes.
export async function playableRows(streams, addonLink, { isPublicHost = async () => true } = {}) {
  const result = { files: [], dropped: {}, listed: 0 };
  if (!Array.isArray(streams)) return result;
  result.listed = streams.length;
  const drop = reason => { result.dropped[reason] = (result.dropped[reason] ?? 0) + 1; };
  if (streams.length > maximumRows) result.dropped[`over ${maximumRows} rows (only the first ${maximumRows} are read)`] = streams.length - maximumRows;
  const secrets = privateParts(addonLink);
  const addonHost = httpsURL(addonLink)?.hostname;
  const hosts = new Map();
  const seen = new Set();
  const candidates = [];
  for (const stream of streams.slice(0, maximumRows)) {
    const url = httpsURL(stream?.url);
    if (!url) { drop(rowProblem(stream)); continue; }
    if (seen.has(url.href)) { drop("duplicate link"); continue; }
    if ((url.hostname === addonHost && statusPath.test(url.pathname)) || isNoticeRow(stream.name, stream.description, stream.title)) {
      drop("notice row (starts with a status emoji, or is a status clip)");
      continue;
    }
    const carriesSetup = secrets.some(part => url.href.includes(part));
    if (carriesSetup && (url.hostname !== addonHost || stream.headers || stream.behaviorHints?.proxyHeaders)) {
      drop("link carries the add-on's setup to another host, or with headers");
      continue;
    }
    const input = stream.headers ?? stream.behaviorHints?.proxyHeaders?.request ?? {};
    let headersOK = input && typeof input === "object" && !Array.isArray(input);
    if (headersOK) for (const [name, value] of Object.entries(input)) {
      if (ignoredHeader.test(name)) continue;
      if (!allowedHeader.test(name) || typeof value !== "string" || !/^[\x20-\x7e]{1,1024}$/.test(value)
          || secrets.some(part => value.includes(part)) || (/^(?:referer|origin)$/i.test(name) && !httpsURL(value))) {
        headersOK = false;
        break;
      }
    }
    if (!headersOK) { drop("request headers sUP doesn't send"); continue; }
    if (!hosts.has(url.hostname)) {
      if (hosts.size >= maximumHosts) { drop(`more than ${maximumHosts} file hosts`); continue; }
      hosts.set(url.hostname, Promise.resolve().then(() => isPublicHost(url)).catch(() => false));
    }
    seen.add(url.href);
    candidates.push({ host: url.hostname, url: url.href, stream });
  }
  for (const candidate of candidates) {
    if (await hosts.get(candidate.host)) result.files.push(candidate);
    else drop("file host isn't reachable on the public internet");
  }
  if (result.files.length > maximumFiles) {
    result.dropped[`over ${maximumFiles} files (sUP keeps the first ${maximumFiles})`] = result.files.length - maximumFiles;
    result.files = result.files.slice(0, maximumFiles);
  }
  return result;
}

const titleList = names => new Intl.ListFormat("en", { type: "conjunction" }).format([...new Set(names)]);
const verdict = (level, headline, detail) => ({ verdict: level, headline, detail });

// What a playback add-on's answers say about it. `found`, per test title:
// `{ title, files, rows }`, or `{ title, error }` with `error.status` when
// it answered with an HTTP error.
export function streamVerdict(found) {
  const playing = found.filter(item => item.files?.length);
  const plays = playing.reduce((sum, item) => sum + item.files.length, 0);
  const rows = found.flatMap(item => Array.isArray(item.rows) ? item.rows : []).filter(row => row && typeof row === "object");
  const torrents = rows.filter(row => !row.url && typeof row.infoHash === "string").length;
  const links = rows.filter(row => typeof row.url === "string" && !isNoticeRow(row.name, row.description, row.title)).length;
  const notice = rows.find(row => isNoticeRow(row.name, row.description, row.title));
  const pages = rows.filter(row => !row.url && !row.infoHash && (row.externalUrl || row.ytId)).length;
  if (plays) {
    return verdict("works", "Works with sUP", `Found ${plays} ${plays === 1 ? "file" : "files"} sUP can play for ${
      titleList(playing.map(item => item.title.name))}.${torrents ? " It also lists torrents, which play only through a debrid service." : ""}`);
  }
  const answered = found.filter(item => !item.error);
  if (!answered.length) {
    const status = found.map(item => item.error?.status).find(Number.isInteger);
    if ([401, 402, 403].includes(status)) {
      return verdict("no", "It refused sUP", `It answered with an error (${status}). If it needs setting up, open its configure page and check the link it gives you.`);
    }
    return verdict("unsure", "Didn't answer", "It didn't answer in time for the test titles. It may be slow or down right now.");
  }
  if (torrents && !links) {
    return verdict("no", "Torrents only", "It lists torrents, and sUP plays a torrent only through a debrid service. List https file links instead.");
  }
  if (notice && !links) {
    const said = String(notice.title ?? notice.description ?? notice.name ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
    return verdict("no", "It sent a notice, not files", `Instead of files it said "${said}".`);
  }
  if (links) {
    return verdict("unsure", "Its links were left out", `It listed ${links} ${links === 1 ? "link" : "links"}, but none passed sUP's link rules. See why below.`);
  }
  if (pages) return verdict("no", "Only web pages", "It lists web pages or YouTube videos, not files sUP can play.");
  return verdict("unsure", "Found nothing to test", `It answered, but listed nothing for ${titleList(answered.map(item => item.title.name))}. It may cover only some titles or languages.`);
}
