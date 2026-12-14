import { createHash } from 'node:crypto';

export const CATEGORY_CHANNEL_KEYS = new Map([
  ['verified', 'DISCORD_VERIFIED_ADDONS_CHANNEL_ID'],
  ['beta', 'DISCORD_BETA_ADDONS_CHANNEL_ID']
]);

const MAX_DOCUMENT_BYTES = 512_000;
const MAX_ADDONS = 500;
const ALLOWED_CATEGORIES = new Set(CATEGORY_CHANNEL_KEYS.keys());

export function isSafeHTTPSURL(value, { manifest = false } = {}) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname) return false;
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) return false;
    if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(hostname)) return false;
    const private172 = hostname.match(/^172\.(\d{1,3})\./);
    if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return false;
    if (hostname === '::1' || hostname.startsWith('fc') || hostname.startsWith('fd') || hostname.startsWith('fe80:')) return false;
    return !manifest || url.pathname.toLowerCase().endsWith('/manifest.json');
  } catch {
    return false;
  }
}

export function githubRawCandidates(value) {
  let url;
  try { url = new URL(value); } catch { return []; }
  if (url.hostname !== 'github.com') return [value];

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) return [];
  const [owner, repository] = parts;

  if (parts[2] === 'blob' && parts.length >= 5) {
    return [`https://raw.githubusercontent.com/${owner}/${repository}/${parts[3]}/${parts.slice(4).join('/')}`];
  }

  if (parts.length === 2) {
    return ['main', 'master'].flatMap((branch) => [
      `https://raw.githubusercontent.com/${owner}/${repository}/${branch}/streamup-addon.json`,
      `https://raw.githubusercontent.com/${owner}/${repository}/${branch}/addon.json`,
      `https://raw.githubusercontent.com/${owner}/${repository}/${branch}/manifest.json`
    ]);
  }

  return [value];
}

export async function fetchJSON(url, fetchImpl = fetch) {
  if (!isSafeHTTPSURL(url)) throw new Error('Only public HTTPS URLs are allowed.');
  let currentURL = url;
  let response;
  for (let redirectCount = 0; redirectCount <= 3; redirectCount += 1) {
    response = await fetchImpl(currentURL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'sUP-Addon-Repository/1.0'
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(12_000)
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location || redirectCount === 3) throw new Error('The linked file redirected too many times.');
    currentURL = new URL(location, currentURL).href;
    if (!isSafeHTTPSURL(currentURL)) throw new Error('The linked file redirected to an unsafe address.');
  }
  if (!response.ok) throw new Error(`The linked file returned HTTP ${response.status}.`);

  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > MAX_DOCUMENT_BYTES) throw new Error('The linked JSON file is too large.');
  const text = await response.text();
  if (Buffer.byteLength(text) > MAX_DOCUMENT_BYTES) throw new Error('The linked JSON file is too large.');

  try { return JSON.parse(text); } catch { throw new Error('The linked file is not valid JSON.'); }
}

function urlsFromMessage(message) {
  const attachmentURLs = [...message.attachments.values()]
    .filter((attachment) => attachment.name?.toLowerCase().endsWith('.json'))
    .map((attachment) => attachment.url);
  const contentURLs = message.content.match(/https:\/\/[^\s<>]+/g) || [];
  return [...new Set([...attachmentURLs, ...contentURLs.map((url) => url.replace(/[),.;]+$/, ''))])];
}

function submissionFromManifest(manifest, manifestURL) {
  return {
    id: manifest.id,
    manifestURL,
    name: manifest.name,
    description: manifest.description || `${manifest.name} Stremio addon`,
    author: null,
    tags: Array.isArray(manifest.types) ? manifest.types : [],
    iconURL: manifest.logo || null,
    sourceURL: null,
    setup: null
  };
}

function isManifest(document) {
  return typeof document?.id === 'string'
    && typeof document?.name === 'string'
    && typeof document?.version === 'string'
    && (Array.isArray(document?.resources) || Array.isArray(document?.types));
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean ? clean.slice(0, maxLength) : null;
}

function standardConfigurationURL(manifestURL) {
  const url = new URL(manifestURL);
  url.pathname = '/configure';
  url.search = '';
  url.hash = '';
  return url.href;
}

function validatedSetup(submission, manifest, manifestURL) {
  const declared = submission?.setup;
  const identity = [submission?.id, submission?.name, manifest?.id, manifest?.name, new URL(manifestURL).hostname]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const knownExternalDebrid = identity.includes('comet') || identity.includes('aiostreams');
  const manifestRequiresConfiguration = manifest?.behaviorHints?.configurationRequired === true;

  if (!declared && !knownExternalDebrid && !manifestRequiresConfiguration) return null;

  const kind = declared?.kind || (knownExternalDebrid ? 'debrid' : 'configuration');
  if (!['configuration', 'debrid'].includes(kind)) {
    throw new Error('setup.kind must be configuration or debrid.');
  }
  const configurationURL = cleanText(declared?.configurationURL, 2_000)
    || standardConfigurationURL(manifestURL);
  if (!isSafeHTTPSURL(configurationURL)) {
    throw new Error('setup.configurationURL must be public HTTPS.');
  }

  return {
    required: declared?.required !== false,
    kind,
    usesStreamUpDebrid: declared?.usesStreamUpDebrid === true,
    configurationURL
  };
}

export async function validateSubmissionDocument(document, sourceURL, category, fetchImpl = fetch) {
  if (!ALLOWED_CATEGORIES.has(category)) throw new Error('Unknown repository category.');
  const submission = isManifest(document) ? submissionFromManifest(document, sourceURL) : document;
  const manifestURL = cleanText(submission?.manifestURL, 2_000);
  if (!manifestURL || !isSafeHTTPSURL(manifestURL, { manifest: true })) {
    throw new Error('Submission must contain an HTTPS manifestURL ending in /manifest.json.');
  }

  const manifest = isManifest(document) && sourceURL === manifestURL
    ? document
    : await fetchJSON(manifestURL, fetchImpl);
  if (!isManifest(manifest)) throw new Error('The manifest is missing id, name, version, resources, or types.');

  const id = cleanText(submission.id, 120) || cleanText(manifest.id, 120);
  const name = cleanText(submission.name, 120) || cleanText(manifest.name, 120);
  const description = cleanText(submission.description, 600)
    || cleanText(manifest.description, 600)
    || `${name} Stremio addon`;
  if (!id || !name) throw new Error('Submission id and name are required.');

  const tags = Array.isArray(submission.tags)
    ? [...new Set(submission.tags.map((tag) => cleanText(tag, 40)).filter(Boolean))].slice(0, 20)
    : [];
  const iconURL = cleanText(submission.iconURL, 2_000) || cleanText(manifest.logo, 2_000);
  const author = cleanText(submission.author, 120);
  const declaredSourceURL = cleanText(submission.sourceURL, 2_000);
  if (iconURL && !isSafeHTTPSURL(iconURL)) throw new Error('iconURL must be public HTTPS.');
  if (declaredSourceURL && !isSafeHTTPSURL(declaredSourceURL)) throw new Error('sourceURL must be public HTTPS.');
  const setup = validatedSetup(submission, manifest, manifestURL);

  return {
    id,
    manifestID: manifest.id,
    name,
    description,
    manifestURL,
    category,
    author,
    iconURL,
    sourceURL: declaredSourceURL,
    tags,
    setup,
    updatedAt: new Date().toISOString()
  };
}

export async function resolveMessageSubmission(message, category, fetchImpl = fetch) {
  const urls = urlsFromMessage(message);
  if (!urls.length) throw new Error('Attach a JSON file or include a GitHub/HTTPS link.');

  const errors = [];
  for (const submittedURL of urls) {
    for (const candidate of githubRawCandidates(submittedURL)) {
      try {
        const document = await fetchJSON(candidate, fetchImpl);
        const item = await validateSubmissionDocument(document, candidate, category, fetchImpl);
        return {
          ...item,
          sourceURL: item.sourceURL || submittedURL,
          updatedAt: message.editedTimestamp
            ? new Date(message.editedTimestamp).toISOString()
            : new Date(message.createdTimestamp).toISOString()
        };
      } catch (error) {
        errors.push(error.message);
      }
    }
  }
  throw new Error(errors.at(-1) || 'No valid addon submission was found.');
}

export function buildCatalog(repositoryName, items) {
  const byIdentity = new Map();
  // If a manifest is accidentally posted in more than one channel, prefer the
  // verified classification. Within a category, the newest post wins.
  const classificationPriority = new Map([['verified', 2], ['beta', 1]]);
  for (const item of items) {
    const key = (item.manifestID || item.manifestURL).toLowerCase();
    const previous = byIdentity.get(key);
    const isHigherPriority = previous
      && classificationPriority.get(item.category) > classificationPriority.get(previous.category);
    const isNewerInSameCategory = previous
      && item.category === previous.category
      && Date.parse(item.updatedAt) >= Date.parse(previous.updatedAt);
    if (!previous || isHigherPriority || isNewerInSameCategory) {
      byIdentity.set(key, item);
    }
  }

  const categoryOrder = new Map([['verified', 0], ['beta', 1]]);
  const addons = [...byIdentity.values()]
    .sort((a, b) => (categoryOrder.get(a.category) - categoryOrder.get(b.category))
      || a.name.localeCompare(b.name))
    .slice(0, MAX_ADDONS);
  const document = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repositoryName,
    addons
  };
  const body = `${JSON.stringify(document, null, 2)}\n`;
  return {
    document,
    body,
    etag: `"${createHash('sha256').update(body).digest('hex')}"`
  };
}
