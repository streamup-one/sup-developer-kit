// Skin packs (`sup.skins`), checked the way the sUP apps and streamup.one
// read them. sUP is tolerant: a skin it can't read is skipped, an accent that
// doesn't read on black is left out, and a value it doesn't know is drawn as
// the default. The checker is strict, so a skin looks the way its author
// meant on every TV.

export const skinPackFormat = "sup.skins";
export const skinPackLimit = 12;
export const skinNameLimit = 40;

export const skinLayouts = ["filmstrip", "headliner", "matinee"];
export const skinValues = {
  titleFont: ["system", "serif", "rounded", "condensed"],
  shade: ["light", "standard", "deep"],
};
const knownKeys = new Set(["key", "name", "layout", "accent", ...Object.keys(skinValues)]);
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

// WCAG contrast of a #RRGGBB colour against black.
export function contrastOnBlack(hex) {
  const linear = channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  const [red, green, blue] = [1, 3, 5].map(index => linear(parseInt(hex.slice(index, index + 2), 16) / 255));
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05) / 0.05;
}

function checkSkin(skin, index, keys, errors, warnings) {
  const where = `Skin ${index + 1}`;
  if (!isObject(skin)) {
    errors.push(`${where} isn't an object; sUP skips it.`);
    return null;
  }
  const label = typeof skin.key === "string" ? `Skin "${skin.key}"` : where;
  if (typeof skin.key !== "string" || !keyPattern.test(skin.key)) {
    errors.push(`${label} needs a "key" of 1 to 40 letters, digits, dots, dashes or underscores; sUP skips it. ` +
      "The key names the skin for good: change it and sUP adds it again as a new skin.");
    return null;
  }
  if (keys.has(skin.key)) {
    errors.push(`${label}: another skin already has this key; sUP skips the second.`);
    return null;
  }
  if (!skinLayouts.includes(skin.layout)) {
    errors.push(`${label}: "layout" must be one of ${skinLayouts.join(", ")}; sUP skips it.`);
    return null;
  }
  if (skin.name !== undefined) {
    if (typeof skin.name !== "string" || !skin.name.trim() || hasControl(skin.name)) {
      warnings.push(`${label}: "name" isn't plain text, so it takes the pack's name.`);
    } else if (codePoints(skin.name.trim()) > skinNameLimit) {
      warnings.push(`${label}: its name is cut to ${skinNameLimit} characters.`);
    }
  }
  if (skin.accent !== undefined) {
    if (typeof skin.accent !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(skin.accent)) {
      errors.push(`${label}: "accent" must be a colour as #RRGGBB; sUP leaves it out and uses the viewer's accent.`);
    } else {
      const contrast = contrastOnBlack(skin.accent);
      if (contrast < 4.5) {
        errors.push(`${label}: ${skin.accent} reads at ${contrast.toFixed(2)} to 1 on black, under 4.5 to 1; ` +
          "sUP leaves it out and uses the viewer's accent. Try a lighter shade.");
      }
    }
  }
  for (const [key, allowed] of Object.entries(skinValues)) {
    if (skin[key] === undefined) continue;
    if (!allowed.includes(skin[key])) warnings.push(`${label}: "${key}" must be one of ${allowed.join(", ")}; sUP draws the default.`);
  }
  if (skin.layout === "filmstrip" && skin.titleFont !== undefined && skin.titleFont !== "system") {
    warnings.push(`${label}: Filmstrip shows the title's logo when it has one; "titleFont" sets the title only when there's no logo.`);
  }
  const unknownKeys = Object.keys(skin).filter(key => !knownKeys.has(key));
  if (unknownKeys.length) warnings.push(`${label}: sUP doesn't read ${unknownKeys.map(key => `"${key}"`).join(", ")}.`);
  keys.add(skin.key);
  return { key: skin.key, name: typeof skin.name === "string" && skin.name.trim() ? skin.name.trim() : null, layout: skin.layout };
}

export function checkSkinPack(text, sourceURL = null) {
  const report = { kind: "skin pack", name: null, errors: [], warnings: [], parts: [], skins: [] };
  let pack;
  try { pack = JSON.parse(text); }
  catch (error) { report.errors.push(`That isn't valid JSON: ${error.message}`); return report; }
  if (!isObject(pack) || pack.format !== skinPackFormat) {
    report.errors.push(`Not a skin pack: it needs "format": "${skinPackFormat}".`);
    return report;
  }
  if (pack.version !== undefined && pack.version !== 1) {
    report.errors.push(`"version" must be 1. sUP refuses a pack for a version it doesn't know.`);
  }
  if (typeof pack.name !== "string" || !pack.name.trim() || hasControl(pack.name)) {
    report.errors.push(`Add a "name" (plain text): sUP shows it beside each of the pack's skins.`);
  } else {
    report.name = pack.name.trim();
    if (codePoints(report.name) > skinNameLimit) report.warnings.push(`The pack's name is cut to ${skinNameLimit} characters.`);
  }
  if (typeof pack.id !== "string" || !pack.id.trim() || hasControl(pack.id)) {
    report.warnings.push(`Add an "id", such as "com.example.marquee". sUP makes each skin's id from it and the skin's key; ` +
      "without one it uses the name, so renaming the pack would add its skins again.");
  } else if (codePoints(pack.id.trim()) > 100) {
    report.warnings.push(`"id" is cut to 100 characters.`);
  }
  if (pack.author !== undefined && (typeof pack.author !== "string" || !pack.author.trim() || hasControl(pack.author))) {
    report.warnings.push(`"author" must be plain text; sUP leaves it out.`);
  }
  if (pack.homepage !== undefined && !httpsLink(pack.homepage)) {
    report.warnings.push(`"homepage" must be an https link; sUP credits the link the pack was added from instead.`);
  }
  const listed = Array.isArray(pack.skins) ? pack.skins : [];
  if (!listed.length) {
    report.errors.push(`Add "skins": a list of 1 to ${skinPackLimit} skins.`);
    return report;
  }
  if (listed.length > skinPackLimit) {
    report.errors.push(`A pack holds at most ${skinPackLimit} skins; sUP skips the other ${listed.length - skinPackLimit}.`);
  }
  const keys = new Set();
  listed.slice(0, skinPackLimit).forEach((skin, index) => {
    const read = checkSkin(skin, index, keys, report.errors, report.warnings);
    if (read) report.skins.push(read);
  });
  if (!report.skins.length) {
    report.errors.push("None of the pack's skins can be read, so sUP can't add it.");
    return report;
  }
  const first = report.skins[0];
  report.parts.push({
    part: "Player Style", verdict: "works",
    headline: `Adding it puts on ${first.name ?? report.name ?? first.key}`,
    detail: `Its ${report.skins.length === 1 ? "skin joins" : `${report.skins.length} skins join`} the three layouts in Player Style ` +
      `on Apple TV and Android TV; the first is put on, and the viewer can pick another.`,
  });
  if (sourceURL && !/^https:\/\//i.test(sourceURL)) report.warnings.push("sUP adds packs from https links only.");
  return report;
}
