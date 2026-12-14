import { httpsURL, manifestURL } from "./links.mjs";
import { checkTitles, playableRows, streamVerdict } from "./streams.mjs";

// Checks an add-on or extension repository link the way sUP reads it:
// its manifest, then a few well-known titles, catalogs and subtitles.
// Runs in Node 22+ and in browsers (the add-on must then allow CORS, as
// every add-on Stremio's web app can use already does).

const manifestLimit = 512_000;
const streamLimit = 4_000_000;
const catalogLimit = 4_000_000;
const verdict = (level, headline, detail, notes = []) => ({ verdict: level, headline, detail, notes });
const resourceName = resource => typeof resource === "string" ? resource : resource?.name;

class CheckError extends Error {}

async function read(fetchImpl, link, { timeout, limit }) {
  let response;
  try {
    response = await fetchImpl(link, { headers: { Accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(timeout) });
  } catch (error) {
    throw Object.assign(new CheckError(error?.name === "TimeoutError" ? "It didn't answer in time." : "Couldn't reach it."), { cause: error });
  }
  const text = await response.text();
  if (text.length > limit) throw Object.assign(new CheckError(`Its answer is larger than sUP reads (${Math.round(limit / 1000)} KB).`), { status: response.status });
  return { status: response.status, url: response.url || link, text };
}

function parseJSON(text, what) {
  try { return JSON.parse(text); } catch { throw new CheckError(`${what} isn't valid JSON.`); }
}

// What sUP installs from a Stremio manifest: a playback source, a catalog
// add-on, a subtitle add-on, or several of these at once.
export function manifestParts(json) {
  const resources = Array.isArray(json?.resources) ? json.resources : [];
  const stream = resources.find(entry => resourceName(entry) === "stream");
  const subtitles = resources.find(entry => ["subtitles", "subtitle"].includes(resourceName(entry)));
  const catalogs = resources.some(entry => resourceName(entry) === "catalog") && Array.isArray(json.catalogs) && json.catalogs.length > 0;
  const types = (stream?.types ?? json.types ?? []).filter?.(type => type === "movie" || type === "series") ?? [];
  const prefixes = stream?.idPrefixes ?? json.idPrefixes;
  const ids = !Array.isArray(prefixes) || !prefixes.length ? ["tt"]
    : [...(prefixes.includes("tt") ? ["tt"] : []), ...(prefixes.some(p => p === "tmdb" || p === "tmdb:") ? ["tmdb"] : [])];
  const subtitleTypes = (subtitles?.types ?? json.types ?? ["movie", "series"]).filter?.(type => type === "movie" || type === "series") ?? [];
  const parts = [];
  if (stream && types.length && ids.length) parts.push({ part: "playback", types, ids });
  if (catalogs) parts.push({ part: "catalogs" });
  if (!parts.length && subtitles && subtitleTypes.length) parts.push({ part: "subtitles", types: subtitleTypes });
  return parts;
}

// Problems in a manifest that don't stop sUP installing it.
export function manifestWarnings(json) {
  const warnings = [];
  if (typeof json.description !== "string" || !json.description.trim()) warnings.push("Add a `description`: sUP shows it when someone installs the add-on.");
  if (json.logo && !httpsURL(json.logo)) warnings.push("`logo` should be a public https image link.");
  const stream = (json.resources ?? []).find(entry => resourceName(entry) === "stream");
  const prefixes = stream?.idPrefixes ?? json.idPrefixes;
  if (stream && Array.isArray(prefixes) && prefixes.length && !prefixes.some(p => ["tt", "tmdb", "tmdb:"].includes(p))) {
    warnings.push("Its streams answer only ids sUP's movies and shows don't use (sUP asks with IMDb `tt` ids, or `tmdb:` ids when an add-on declares only those). They can still play from its own catalogs.");
  }
  for (const catalog of Array.isArray(json.catalogs) ? json.catalogs.slice(0, 250) : []) {
    if (typeof catalog?.type !== "string" || typeof catalog?.id !== "string") {
      warnings.push("Every catalog needs a `type` and an `id`.");
      break;
    }
    const name = catalog.name ?? catalog.id;
    const required = (catalog.extra ?? []).filter(extra => extra?.isRequired);
    const unknown = required.map(extra => extra.name).filter(n => !["genre", "search", "skip", "date"].includes(n));
    if (unknown.length) warnings.push(`Catalog "${name}" requires ${unknown.map(n => `\`${n}\``).join(", ")}, which sUP never sends, so it can't be opened.`);
    else if (required.some(extra => extra.name === "search")) warnings.push(`Catalog "${name}" requires \`search\`, so it appears only in search results, never as a catalog on Home.`);
    else if (required.some(extra => extra.name === "genre" && !(Array.isArray(extra.options) && extra.options.length))) {
      warnings.push(`Catalog "${name}" requires a \`genre\` but lists no \`options\`, so sUP has none to send.`);
    }
  }
  if (Array.isArray(json.catalogs) && json.catalogs.length > 250) warnings.push(`It lists ${json.catalogs.length} catalogs; sUP reads the first 250.`);
  return warnings;
}

function extensionEntries(json, endpoint) {
  const js = raw => {
    const url = httpsURL(typeof raw === "string" && raw.startsWith("/") ? raw.replace(/^\/+/, "") : raw, endpoint);
    return url && /\.js$/i.test(url.pathname) ? url.href : null;
  };
  if (Array.isArray(json.scrapers)) {
    return { kind: "Nuvio repository", entries: json.scrapers.slice(0, 250).map(entry => {
      const disabled = Array.isArray(entry?.disabledPlatforms) ? entry.disabledPlatforms : [];
      const types = Array.isArray(entry?.supportedTypes) && entry.supportedTypes.length
        ? entry.supportedTypes.map(type => String(type).toLowerCase()) : ["movie"];
      const known = ["movie", "movies", "film", "series", "tv", "show", "shows", "anime"];
      const problem = typeof entry?.id !== "string" ? "has no `id`"
        : !js(entry.filename) ? "`filename` isn't a public https .js link"
        : !types.some(type => known.includes(type)) ? "`supportedTypes` has no movie or series type"
        : disabled.includes("ios") && disabled.includes("tv") ? "is disabled on iOS and TV"
        : null;
      return { name: String(entry?.name ?? entry?.id ?? "?"), problem };
    }) };
  }
  if (Array.isArray(json)) {
    if (json.some(item => item?.apk || item?.internalName)) throw new CheckError("This repository contains Android packages. sUP runs JavaScript sources only.");
    return { kind: "module list", entries: json.slice(0, 250).map(entry => {
      if (entry?.sourceName && entry?.scriptUrl) return { name: entry.sourceName, problem: js(entry.scriptUrl) ? null : "`scriptUrl` isn't a public https .js link" };
      if (entry?.sourceCodeUrl) {
        return { name: String(entry.name ?? "?"), problem: !js(entry.sourceCodeUrl) ? "`sourceCodeUrl` isn't a public https .js link"
          : Number(entry.sourceCodeLanguage) !== 1 ? "isn't JavaScript (`sourceCodeLanguage` 1)"
          : Number(entry.itemType) !== 1 && entry.isManga !== false ? "isn't a video source (`itemType` 1)" : null };
      }
      return { name: String(entry?.name ?? "?"), problem: "isn't a source sUP recognises" };
    }) };
  }
  if (json?.sourceName && json?.scriptUrl) {
    return { kind: "Sora module", entries: [{ name: json.sourceName, problem: js(json.scriptUrl) ? null : "`scriptUrl` isn't a public https .js link" }] };
  }
  if (json?.pluginLists || json?.meta?.signingKeyFingerprint) throw new CheckError("This repository contains Android packages. sUP runs JavaScript sources only.");
  return null;
}

function resourceLink(manifestLink, path) {
  const url = new URL(manifestLink);
  url.pathname = url.pathname.replace(/\/manifest\.json$/, path);
  return url.href;
}

async function checkPlayback(fetchImpl, link, part, options, own = []) {
  const ownTitles = own.filter(meta => part.types.includes(meta.type) && (part.ids.includes("tt") ? /^tt\d/.test(meta.id) : meta.id.startsWith("tmdb:")))
    .map(meta => ({ kind: meta.type, id: meta.id, tmdb: meta.id, name: String(meta.name ?? meta.id).slice(0, 60) }));
  const titles = [...checkTitles.filter(title => part.types.includes(title.kind)), ...ownTitles];
  const dropped = {};
  const found = await Promise.all(titles.map(async title => {
    const id = part.ids.includes("tt") ? title.id : title.tmdb;
    try {
      const response = await read(fetchImpl, resourceLink(link, `/stream/${title.kind}/${id}.json`), { timeout: 12_000, limit: streamLimit });
      if (response.status === 404) return { title, files: [], rows: [] };
      let streams;
      try { streams = JSON.parse(response.text)?.streams; } catch {}
      if (!Array.isArray(streams)) {
        return { title, error: { status: response.status, message: response.status === 200 ? "answered without a `streams` list" : `answered ${response.status}` } };
      }
      const rows = await playableRows(streams, link, options);
      for (const [reason, count] of Object.entries(rows.dropped)) dropped[reason] = (dropped[reason] ?? 0) + count;
      return { title, files: rows.files, rows: streams.slice(0, 120) };
    } catch (error) {
      return { title, error: { status: error.status, message: error.message } };
    }
  }));
  const result = streamVerdict(found);
  result.notes = [
    ...found.map(item => item.error ? `${item.title.name}: ${item.error.message}` : `${item.title.name}: ${item.files.length} playable of ${item.rows.length} listed`),
    ...Object.entries(dropped).map(([reason, count]) => `Left out ${count}: ${reason}`),
  ];
  return result;
}

// A catalog sUP can browse: every required extra is `skip`, or a `genre`
// with options (sUP sends the first option until the viewer picks one).
export function isBrowsable(catalog) {
  return (catalog?.extra ?? []).filter(extra => extra?.isRequired).every(extra => extra.name === "skip"
    || (extra.name === "genre" && Array.isArray(extra.options) && extra.options.length > 0));
}

async function checkCatalogs(fetchImpl, link, json) {
  const catalog = json.catalogs.find(item => typeof item?.type === "string" && typeof item?.id === "string" && isBrowsable(item));
  const count = `${json.catalogs.length} ${json.catalogs.length === 1 ? "catalog" : "catalogs"}`;
  if (!catalog) return verdict("unsure", "No catalog to open", `It has ${count}, but each one requires something sUP doesn't send.`);
  const genre = (catalog.extra ?? []).find(extra => extra?.isRequired && extra.name === "genre")?.options?.[0];
  const skip = (catalog.extra ?? []).some(extra => extra?.isRequired && extra.name === "skip");
  const extras = [genre && `genre=${encodeURIComponent(genre)}`, skip && "skip=0"].filter(Boolean).join("&");
  const path = `/catalog/${encodeURIComponent(catalog.type)}/${encodeURIComponent(catalog.id)}${extras ? `/${extras}` : ""}.json`;
  const response = await read(fetchImpl, resourceLink(link, path), { timeout: 9_000, limit: catalogLimit });
  if (![200, 201].includes(response.status)) return verdict("no", "Its catalog didn't open", `"${catalog.name ?? catalog.id}" answered ${response.status}.`);
  const metas = parseJSON(response.text, "Its catalog answer").metas;
  if (!Array.isArray(metas)) return verdict("no", "Its catalog has no `metas` list", `"${catalog.name ?? catalog.id}" answered without a \`metas\` list.`);
  const notes = [];
  const missing = metas.slice(0, 250).filter(meta => typeof meta?.id !== "string" || typeof meta?.type !== "string" || typeof meta?.name !== "string").length;
  if (missing) notes.push(`${missing} ${missing === 1 ? "title is" : "titles are"} missing \`id\`, \`type\` or \`name\`.`);
  const noPoster = metas.slice(0, 250).filter(meta => meta && !httpsURL(meta.poster)).length;
  if (noPoster) notes.push(`${noPoster} ${noPoster === 1 ? "title has" : "titles have"} no https \`poster\`.`);
  if (metas.length > 250) notes.push("sUP reads the first 250 titles of a page.");
  const own = metas.filter(meta => typeof meta?.id === "string" && ["movie", "series"].includes(meta.type)).slice(0, 2);
  return Object.assign(metas.length
    ? verdict("works", "Works with sUP", `It has ${count}; "${String(catalog.name ?? catalog.id).slice(0, 60)}" lists ${metas.length} titles.`, notes)
    : verdict("unsure", "Its catalog came back empty", `It has ${count}, but the first listed nothing just now.`, notes), { own });
}

async function checkSubtitles(fetchImpl, link) {
  const [title] = checkTitles;
  const response = await read(fetchImpl, resourceLink(link, `/subtitles/movie/${title.id}.json`), { timeout: 9_000, limit: 1_000_000 });
  if (![200, 201].includes(response.status)) return verdict("no", "Its subtitles didn't open", `It answered ${response.status} for ${title.name}.`);
  const list = parseJSON(response.text, "Its subtitles answer").subtitles;
  if (!Array.isArray(list)) return verdict("no", "No `subtitles` list", "It answered without a `subtitles` list.");
  const webLink = value => { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password; } catch { return false; } };
  const usable = list.slice(0, 400).filter(item => typeof (item?.lang ?? item?.lang_code) === "string" && webLink(item.url));
  const notes = usable.length < list.length ? [`${list.length - usable.length} left out: each needs a \`lang\` and a web \`url\`.`] : [];
  const plain = usable.filter(item => !httpsURL(item.url)).length;
  if (plain) notes.push(`${plain} use plain http; Android reads https subtitles only.`);
  const languages = new Set(usable.map(item => item.lang ?? item.lang_code)).size;
  return usable.length
    ? verdict("works", "Works with sUP", `It found ${usable.length} subtitles in ${languages} ${languages === 1 ? "language" : "languages"} for ${title.name}.`, notes)
    : verdict("unsure", "Found no subtitles to test", `It answered, but had no usable subtitles for ${title.name}.`, notes);
}

// `options.fetch`: the fetch to use. `options.isPublicHost(url)`: checks a
// file host (the command line looks its name up; browsers can't).
export async function checkAddon(input, options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const url = manifestURL(input);
  const report = { input, link: url?.href ?? null, kind: null, name: null, errors: [], warnings: [], parts: [] };
  if (!url) {
    report.errors.push("Use a public https link to the add-on's manifest.json (no port, no IP address).");
    return report;
  }
  try {
    const response = await read(fetchImpl, url.href, { timeout: 6_500, limit: manifestLimit });
    if (response.status === 429) throw new CheckError("It's limiting requests right now (429). Try again in a minute.");
    if ([401, 403].includes(response.status)) throw new CheckError(`It turned the checker away (${response.status}). sUP's server is turned away the same way, so devices would have to ask it themselves.`);
    if (response.status !== 200) throw new CheckError(`Its manifest answered ${response.status}.`);
    const json = parseJSON(response.text, "Its manifest");
    const extension = extensionEntries(json, response.url);
    if (extension) {
      report.kind = extension.kind;
      report.name = typeof json.name === "string" ? json.name : null;
      const good = extension.entries.filter(entry => !entry.problem);
      for (const entry of extension.entries.filter(entry => entry.problem)) report.warnings.push(`${entry.name} ${entry.problem}.`);
      report.parts.push(good.length
        ? verdict("works", "sUP can install it", `${good.length} of ${extension.entries.length} ${extension.entries.length === 1 ? "source" : "sources"} can be installed. The checker reads the list only; it doesn't run the sources.`)
        : verdict("no", "Nothing sUP can install", "None of its sources passed. See the warnings."));
      return report;
    }
    if (!Array.isArray(json?.resources) || typeof json.id !== "string" || typeof json.name !== "string") {
      throw new CheckError("This isn't an add-on manifest: it needs `id`, `name` and a `resources` list.");
    }
    if (!url.pathname.endsWith("/manifest.json")) throw new CheckError("Use the add-on's manifest.json link.");
    if (typeof json.version !== "string") throw new CheckError("Its manifest needs a `version` string, such as \"1.0.0\". sUP can't install it without one.");
    if (!Array.isArray(json.types)) throw new CheckError("Its manifest needs a `types` list, such as [\"movie\", \"series\"].");
    report.kind = "add-on";
    report.name = json.name;
    report.warnings.push(...manifestWarnings(json));
    if (json.behaviorHints?.configurationRequired === true) {
      report.warnings.push("It says it needs setting up first (`configurationRequired`). Check the link its configure page gives you, not the bare one.");
    }
    const parts = manifestParts(json);
    if (!parts.length) throw new CheckError("It doesn't provide catalogs, playback of movies and shows, or subtitles sUP can use.");
    // Catalogs first: their titles are tried for playback too.
    parts.sort((a, b) => (a.part === "catalogs" ? -1 : 0) - (b.part === "catalogs" ? -1 : 0));
    let own = [];
    for (const part of parts) {
      try {
        const result = part.part === "playback" ? await checkPlayback(fetchImpl, url.href, part, options, own)
          : part.part === "catalogs" ? await checkCatalogs(fetchImpl, url.href, json)
          : await checkSubtitles(fetchImpl, url.href);
        if (result.own) own = result.own;
        const { own: _, ...shown } = result;
        report.parts.push({ part: part.part, ...shown });
      } catch (error) {
        report.parts.push({ part: part.part, ...verdict("unsure", "Couldn't check it", error instanceof CheckError ? error.message : "It didn't answer the way sUP expected.") });
      }
    }
  } catch (error) {
    report.errors.push(error instanceof CheckError ? error.message : `Unexpected problem: ${error?.message ?? error}`);
  }
  return report;
}

// The overall answer: "works" only when every part works.
export function overall(report) {
  if (report.errors.length || !report.parts.length) return "no";
  if (report.parts.some(part => part.verdict === "no")) return "no";
  return report.parts.every(part => part.verdict === "works") ? "works" : "unsure";
}
