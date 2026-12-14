// An add-on repository submission: the file a developer posts so a
// repository bot can list their add-on (see addon-repository-bot).

import { httpsURL } from "./links.mjs";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, length) => typeof value === "string" && value.trim() ? value.trim().slice(0, length) : null;

export function isManifest(document) {
  return typeof document?.id === "string" && typeof document?.name === "string" && typeof document?.version === "string"
    && (Array.isArray(document?.resources) || Array.isArray(document?.types));
}

async function readManifest(fetchImpl, link) {
  const response = await fetchImpl(link, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
  if (response.status !== 200) throw new Error(`The manifest answered ${response.status}.`);
  try { return JSON.parse(await response.text()); }
  catch { throw new Error("The manifest isn't valid JSON."); }
}

// `options.fetch` reads the manifest the submission points at; pass
// `{ fetch: null }` to check the file alone.
export async function checkSubmission(source, sourceURL = null, options = {}) {
  const report = { kind: "add-on submission", name: null, errors: [], warnings: [], parts: [] };
  let document;
  try { document = JSON.parse(source); }
  catch (error) { report.errors.push(`That isn't valid JSON: ${error.message}`); return report; }
  if (!isObject(document)) { report.errors.push("A submission is a JSON object."); return report; }

  const fromManifest = isManifest(document);
  const manifestLink = fromManifest ? sourceURL : text(document.manifestURL, 2000);
  if (!manifestLink || !httpsURL(manifestLink) || !new URL(manifestLink).pathname.toLowerCase().endsWith("/manifest.json")) {
    report.errors.push(fromManifest ? "Post the manifest by its public https link ending in /manifest.json."
      : `"manifestURL" must be a public https link ending in /manifest.json.`);
  }
  if (fromManifest) report.warnings.push("This is a bare manifest. A submission file lets you add an author, tags and setup details.");

  const fields = fromManifest ? {} : document;
  for (const key of ["iconURL", "sourceURL"]) {
    if (fields[key] != null && !httpsURL(text(fields[key], 2000) ?? "")) report.errors.push(`"${key}" must be a public https link (or null).`);
  }
  if (fields.tags != null && !Array.isArray(fields.tags)) report.errors.push(`"tags" must be a list of words.`);
  else if (fields.tags?.length > 20) report.warnings.push("Only the first 20 tags are kept.");
  if (fields.setup != null) {
    const setup = fields.setup;
    if (!isObject(setup)) report.errors.push(`"setup" must be an object (or null).`);
    else {
      if (setup.kind != null && !["configuration", "debrid"].includes(setup.kind)) report.errors.push(`"setup.kind" must be "configuration" or "debrid".`);
      if (setup.configurationURL != null && !httpsURL(text(setup.configurationURL, 2000) ?? "")) report.errors.push(`"setup.configurationURL" must be a public https link.`);
      if (setup.required != null && typeof setup.required !== "boolean") report.errors.push(`"setup.required" must be true or false.`);
    }
  }
  if (!fromManifest && !text(document.description, 600)) report.warnings.push(`Add a "description": the repository shows it under the name.`);

  let manifest = fromManifest ? document : null;
  const fetchImpl = options.fetch === undefined ? globalThis.fetch : options.fetch;
  if (!manifest && fetchImpl && !report.errors.length) {
    try { manifest = await readManifest(fetchImpl, manifestLink); }
    catch (error) { report.errors.push(error.message); }
  }
  if (manifest && !isManifest(manifest)) report.errors.push("The manifest is missing its id, name, version (a string), resources or types.");
  report.name = text(fields.name, 120) ?? text(manifest?.name, 120);
  if (!report.name && !(fetchImpl === null && !fromManifest)) report.errors.push("The submission needs a name (its own or the manifest's).");
  if (!report.errors.length) {
    report.parts.push({ verdict: "works", headline: "Ready to post", notes: [],
      detail: manifest ? `Lists ${report.name} from ${manifestLink}.` : `The file is well formed. Run it again online to read the manifest too.` });
  }
  return report;
}
