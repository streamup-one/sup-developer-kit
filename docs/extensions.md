# Extensions

Extensions are small JavaScript sources. sUP runs them **on its own servers, in
a sandbox, never on the viewer's device**, and shows what they return like any
other source. Viewers add a repository's link on streamup.one, under
**sUP One → Your add-ons**.

sUP reads three repository formats. The first is the simplest to write and is
what the [sample](../samples/extension) uses.

## Repository (Nuvio format)

A JSON file with a `scrapers` list ([schema](../schemas/extension-repository.schema.json)):

```json
{
  "name": "My Sources",
  "scrapers": [
    { "id": "my-source", "name": "My Source", "filename": "my-source.js", "supportedTypes": ["movie", "tv"] }
  ]
}
```

| Field | Rule |
|---|---|
| `id` | Required. Keep it stable: a new `id` (or a moved repository file) is a new source viewers must add again. |
| `filename` | Required. An https `.js` link, or a name relative to the repository file's folder. |
| `name` | Shown to viewers; up to 120 characters. |
| `supportedTypes` | `movie`, `tv`/`series`, or `anime` (both). Missing means both. |
| `disabledPlatforms` | Listing both `ios` and `tv` leaves the source out. |

sUP reads the first 250 entries. Other fields (`version`, `logo`, …) are
ignored. **To ship an update, overwrite the same `.js` file**: sUP fetches it
again within about 15 minutes.

### The script

The script is CommonJS (no `import`/`export`, no top-level `await`). Export
`getStreams`:

```js
async function getStreams(tmdbId, mediaType, season, episode) {
  // tmdbId: "693134"; mediaType: "movie" or "tv";
  // season, episode: numbers for "tv" (TMDB numbering), undefined for "movie".
  return [{ name: "My Source", title: "1080p", url: "https://…/file.mp4" }];
}
module.exports = { getStreams };
```

Return a list of streams (or a Promise of one). Each follows the same rules as
an add-on's streams ([docs/addons.md](addons.md#streams)): direct https links,
the same header allow-list, up to 20 `subtitles` with a `lang` each. A
`quality` field is read for the resolution.

Your script is called when a viewer opens a title page, not only on Play, so
keep it quick and polite to the sites it reads.

## Sora modules and Mangayomi indexes

Also read, for sources written for those apps:

- **Sora:** a module JSON with `sourceName` and `scriptUrl` (https `.js`).
  sUP calls `searchResults`, then `extractEpisodes` when present, then
  `extractStreamUrl`. It matches your search results to the title exactly
  (ignoring case, accents, punctuation and a trailing year). At most 20 streams.
- **Mangayomi:** a JSON list whose entries have `sourceCodeUrl` (https `.js`),
  `sourceCodeLanguage: 1` and `itemType: 1`. sUP calls `search`, `getDetail`
  and `getVideoList` on your `DefaultExtension`.

Link to these by a URL that ends in `.json`.

## What a script can use

| Available | Notes |
|---|---|
| `fetch(url, { method, headers, body, signal })` | https and public hosts only; GET, HEAD and POST; up to 2 redirects followed for you. A failed request answers `status: 0` instead of throwing. Bodies are read as UTF-8 text. No cookie jar: read `set-cookie` and send `Cookie` yourself. |
| `require("cheerio")`, `require("crypto-js")`, `require("axios")` | cheerio 1.1, crypto-js 4.2 (the whole library, not its parts), and a small axios. Nothing else can be required. |
| `URL`, `URLSearchParams`, `TextEncoder`, `TextDecoder`, `atob`, `btoa` | |
| `crypto.getRandomValues`, `crypto.subtle.digest` | No other WebCrypto. |
| `setTimeout`, `clearTimeout`, `AbortController`, `AbortSignal.timeout/any` | Each wait is cut to 3 seconds. No `setInterval`. |
| `console` | Accepted, but logs go nowhere. |

Not available: `process`, `Buffer`, `document`, `XMLHttpRequest`, `Headers`,
`Request`, `Response`, settings from the viewer (`SCRAPER_SETTINGS` is
always `{}`).

Requests come from sUP's servers, not the viewer's address.

## Limits for each run

| Limit | Value |
|---|---|
| Run time | 10 seconds (and the whole list must be ready within 16) |
| Requests | 50, at most 6 at once |
| Each response read | 6 MB |
| Script size | 1.5 MB |
| Answer | 400,000 characters of JSON |
| Memory | 96 MB |

A run that goes over is stopped and shows no streams.
