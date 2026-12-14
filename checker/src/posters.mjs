// Poster packs (`sup.posters`), checked the way the sUP apps and
// streamup.one read them. sUP is tolerant: a poster it can't read is
// skipped and a value it doesn't know is drawn as the default. The checker
// is strict, so a pack draws on every device the way its author meant.

export const posterPackFormat = "sup.posters";
export const posterPackLimit = 25;
export const posterNameLimit = 40;

export const posterLooks = ["portrait", "editorial", "square", "appleWide", "appleWideTrailer"];
// The looks tall enough for the Edge style; the wide ones draw an Info Bar instead.
const edgeLooks = new Set(["portrait", "editorial", "square"]);
export const posterValues = {
  style: ["pills", "infoBar", "edge"],
  title: ["logo", "text", "hidden"],
  artwork: ["original", "clean"],
  titlePlacement: ["onPoster", "underPoster"],
  frame: ["none", "hairline", "accent", "gold"],
  logoSize: ["small", "standard", "large"],
  titleFont: ["system", "serif", "rounded", "condensed"],
  ratingTint: ["score", "artwork"],
  ratingMark: ["logo", "star"],
  badgeStyle: ["ribbon", "tab"],
  shade: ["black", "artwork"],
  alignment: ["standard", "centered"],
};
export const posterFields = ["rating", "genre", "releaseDate", "language"];
export const posterRatings = ["tmdb", "imdb", "tomatoes", "tomatoesaudience", "metacritic", "metacriticuser", "trakt", "letterboxd",
  "rogerebert", "myanimelist", "average"];
const posterSwitches = ["showsWatchStatus", "showsBadge", "showsStatus", "dimsWatched", "colorsRatings"];
const knownKeys = new Set(["key", "name", "look", "fields", "ratings", ...Object.keys(posterValues), ...posterSwitches]);
const keyPattern = /^[A-Za-z0-9._-]{1,40}$/;

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const hasControl = text => /[\u0000-\u001F\u007F]/.test(text);
const codePoints = text => [...text].length;

function httpsLink(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password && url.hostname.includes(".");
  } catch { return false; }
}

// One poster: what sUP skips (errors) and what it draws differently from
// what the pack says (warnings).
function checkPoster(poster, index, keys, errors, warnings) {
  const where = `Poster ${index + 1}`;
  if (!isObject(poster)) {
    errors.push(`${where} isn't an object; sUP skips it.`);
    return null;
  }
  const label = typeof poster.key === "string" ? `Poster "${poster.key}"` : where;
  if (typeof poster.key !== "string" || !keyPattern.test(poster.key)) {
    errors.push(`${label} needs a "key" of 1 to 40 letters, digits, dots, dashes or underscores; sUP skips it. ` +
      "The key names the poster for good: change it and sUP adds it again as a new poster.");
    return null;
  }
  if (keys.has(poster.key)) {
    errors.push(`${label}: another poster already has this key; sUP skips the second.`);
    return null;
  }
  if (!posterLooks.includes(poster.look)) {
    errors.push(`${label}: "look" must be one of ${posterLooks.join(", ")}; sUP skips it.`);
    return null;
  }
  if (poster.name !== undefined) {
    if (typeof poster.name !== "string" || !poster.name.trim() || hasControl(poster.name)) {
      warnings.push(`${label}: "name" isn't plain text, so it takes the pack's name.`);
    } else if (codePoints(poster.name.trim()) > posterNameLimit) {
      warnings.push(`${label}: its name is cut to ${posterNameLimit} characters.`);
    }
  }
  for (const [key, allowed] of Object.entries(posterValues)) {
    if (poster[key] === undefined) continue;
    if (!allowed.includes(poster[key])) warnings.push(`${label}: "${key}" must be one of ${allowed.join(", ")}; sUP draws the default.`);
  }
  for (const key of posterSwitches) {
    if (poster[key] !== undefined && typeof poster[key] !== "boolean") {
      warnings.push(`${label}: "${key}" must be true or false; sUP draws the default.`);
    }
  }
  if (poster.style === "edge" && !edgeLooks.has(poster.look)) {
    warnings.push(`${label}: Edge needs a tall card, so ${poster.look} draws an Info Bar instead.`);
  }
  if (poster.titlePlacement !== undefined && poster.title !== "text") {
    warnings.push(`${label}: "titlePlacement" only places a text title; this poster's title is ${poster.title ?? "logo"}.`);
  }
  if (poster.fields !== undefined) {
    const list = Array.isArray(poster.fields) ? poster.fields : typeof poster.fields === "string" ? poster.fields.split(",") : null;
    if (!list) warnings.push(`${label}: "fields" must be a list of ${posterFields.join(", ")}.`);
    else {
      const unknown = list.filter(field => !posterFields.includes(field));
      if (unknown.length) warnings.push(`${label}: sUP doesn't know the field${unknown.length === 1 ? "" : "s"} ${unknown.join(", ")}; it leaves them out.`);
    }
  }
  if (poster.ratings !== undefined) {
    if (!Array.isArray(poster.ratings) || !poster.ratings.length) {
      warnings.push(`${label}: "ratings" must be a list of 1 to 3 of ${posterRatings.join(", ")}; sUP shows the TMDB score.`);
    } else {
      const unknown = poster.ratings.filter(rating => !posterRatings.includes(rating));
      if (unknown.length) warnings.push(`${label}: sUP doesn't know the rating${unknown.length === 1 ? "" : "s"} ${unknown.join(", ")}; it leaves them out.`);
      if (new Set(poster.ratings).size !== poster.ratings.length) warnings.push(`${label}: a rating is listed twice; sUP shows it once.`);
      if (poster.ratings.length > 3) warnings.push(`${label}: sUP shows the first 3 ratings.`);
    }
    if (poster.look === "appleWideTrailer") warnings.push(`${label}: the trailer card shows no ratings, so "ratings" does nothing here.`);
  }
  const unknownKeys = Object.keys(poster).filter(key => !knownKeys.has(key));
  if (unknownKeys.length) warnings.push(`${label}: sUP doesn't read ${unknownKeys.map(key => `"${key}"`).join(", ")}.`);
  keys.set(poster.key, poster.look);
  return { key: poster.key, name: typeof poster.name === "string" && poster.name.trim() ? poster.name.trim() : null, look: poster.look };
}

export function checkPosterPack(text, sourceURL = null) {
  const report = { kind: "poster pack", name: null, errors: [], warnings: [], parts: [], posters: [], looks: {} };
  let pack;
  try { pack = JSON.parse(text); }
  catch (error) { report.errors.push(`That isn't valid JSON: ${error.message}`); return report; }
  if (!isObject(pack) || pack.format !== posterPackFormat) {
    report.errors.push(`Not a poster pack: it needs "format": "${posterPackFormat}".`);
    return report;
  }
  if (pack.version !== undefined && pack.version !== 1) {
    report.errors.push(`"version" must be 1. sUP refuses a pack for a version it doesn't know.`);
  }
  if (typeof pack.name !== "string" || !pack.name.trim() || hasControl(pack.name)) {
    report.errors.push(`Add a "name" (plain text): sUP shows it beside each of the pack's posters.`);
  } else {
    report.name = pack.name.trim();
    if (codePoints(report.name) > posterNameLimit) report.warnings.push(`The pack's name is cut to ${posterNameLimit} characters.`);
  }
  if (typeof pack.id !== "string" || !pack.id.trim() || hasControl(pack.id)) {
    report.warnings.push(`Add an "id", such as "com.example.noir". sUP makes each poster's id from it and the poster's key; ` +
      "without one it uses the name, so renaming the pack would add its posters again.");
  } else if (codePoints(pack.id.trim()) > 100) {
    report.warnings.push(`"id" is cut to 100 characters.`);
  }
  if (pack.author !== undefined && (typeof pack.author !== "string" || !pack.author.trim() || hasControl(pack.author))) {
    report.warnings.push(`"author" must be plain text; sUP leaves it out.`);
  }
  if (pack.homepage !== undefined && !httpsLink(pack.homepage)) {
    report.warnings.push(`"homepage" must be an https link; sUP credits the link the pack was added from instead.`);
  }
  const listed = Array.isArray(pack.posters) ? pack.posters : [];
  if (!listed.length) {
    report.errors.push(`Add "posters": a list of 1 to ${posterPackLimit} posters.`);
    return report;
  }
  if (listed.length > posterPackLimit) {
    report.errors.push(`A pack holds at most ${posterPackLimit} posters; sUP skips the other ${listed.length - posterPackLimit}.`);
  }
  const keys = new Map();
  listed.slice(0, posterPackLimit).forEach((poster, index) => {
    const read = checkPoster(poster, index, keys, report.errors, report.warnings);
    if (read) report.posters.push(read);
  });
  if (!report.posters.length) {
    report.errors.push("None of the pack's posters can be read, so sUP can't add it.");
    return report;
  }
  if (pack.looks !== undefined) {
    if (!isObject(pack.looks)) report.errors.push(`"looks" must map a look to one of the pack's poster keys.`);
    else {
      for (const [look, key] of Object.entries(pack.looks)) {
        if (!posterLooks.includes(look)) report.errors.push(`"looks": ${look} isn't a look sUP has.`);
        else if (!keys.has(key)) report.errors.push(`"looks": ${look} names "${key}", which isn't one of the pack's posters.`);
        else if (keys.get(key) !== look) report.errors.push(`"looks": ${look} names "${key}", a ${keys.get(key)} poster.`);
        else report.looks[look] = key;
      }
    }
  } else {
    for (const poster of report.posters) if (!report.looks[poster.look]) report.looks[poster.look] = poster.key;
  }
  const styled = Object.keys(report.looks);
  report.parts.push({
    part: "Looks", verdict: styled.length ? "works" : "unsure",
    headline: styled.length ? `Adding it styles ${styled.join(", ")}` : "Adding it changes no look",
    detail: styled.length
      ? "Each of these looks starts using the pack's poster for it; the viewer's other looks stay as they are."
      : "Its posters join the viewer's own, but no look starts using one. Add \"looks\" to choose.",
  });
  if (sourceURL && !/^https:\/\//i.test(sourceURL)) report.warnings.push("sUP adds packs from https links only.");
  return report;
}
