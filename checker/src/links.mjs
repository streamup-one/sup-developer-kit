// Link rules sUP applies to every add-on link and every file link an add-on
// lists. These run in Node and in the browser (no imports).

const ipv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const reservedSuffix = /\.(?:local|localhost|internal|test|invalid|onion)$/i;

// A public HTTPS link as sUP accepts it, or null: https only, no user name or
// password, no port, no #fragment, a dotted host name that isn't an IP
// address or a local name.
export function httpsURL(value, base) {
  if (typeof value !== "string" || !value || value.length > 12000) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash
        && url.hostname.includes(".") && !url.hostname.endsWith(".")
        && !reservedSuffix.test(url.hostname)
        && !ipv4.test(url.hostname) && !url.hostname.startsWith("[")) return url;
  } catch {}
  return null;
}

// Why a link isn't one sUP opens, in a few words.
export function linkProblem(value) {
  if (typeof value !== "string" || !value) return "no link";
  let url;
  try { url = new URL(value); } catch { return "not a valid link"; }
  if (url.protocol === "http:") return "plain http (sUP needs https)";
  if (url.protocol !== "https:") return `${url.protocol.replace(/:$/, "")} link (sUP needs https)`;
  if (url.username || url.password) return "has a user name or password in it";
  if (url.port) return "uses a port number";
  if (url.hash) return "has a #fragment";
  if (ipv4.test(url.hostname) || url.hostname.startsWith("[")) return "uses an IP address instead of a host name";
  if (reservedSuffix.test(url.hostname) || !url.hostname.includes(".")) return "uses a local host name";
  return null;
}

// A pasted add-on link as the manifest link it stands for, or null:
// a stremio:// link, a GitHub repository or file, the add-on's folder, or
// its setup page (…/configure), which sits beside its manifest.
export function manifestURL(input) {
  const raw = typeof input === "string" && input.length <= 8192
    ? input.trim().replace(/^(?:stremio|nuvio):\/\//i, "https://") : "";
  let url = httpsURL(raw);
  if (!url) return null;
  if (url.hostname === "github.com") {
    const [owner, repo, mode, ref, ...file] = url.pathname.split("/").filter(Boolean);
    if (owner && repo && (!mode || (mode === "blob" && ref && file.length))) {
      url = new URL(`https://raw.githubusercontent.com/${owner}/${repo}/${ref || "HEAD"}/${file.length ? file.join("/") : "manifest.json"}`);
    }
  }
  if (!/\.json$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/configure\/?$/i, "").replace(/\/$/, "") + "/manifest.json";
  }
  return url;
}

// The long parts of an add-on's own link (18 characters or more): where
// configurable add-ons keep their setup, often with keys in it.
export function privateParts(link) {
  try { return new URL(link).pathname.split("/").filter(part => part.length >= 18); }
  catch { return []; }
}
