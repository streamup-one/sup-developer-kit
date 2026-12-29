# Add-ons

sUP reads add-ons written to the Stremio add-on protocol: a `manifest.json`
plus JSON answers at fixed paths. If your add-on already works elsewhere, most
of this page is about the few things sUP does differently.

Viewers add an add-on on streamup.one, under **sUP One → Your add-ons**, by
pasting its link. sUP's server then reads it for them, so **your add-on must be
reachable on the public internet over https**. Check yours with
[`sup-check`](../checker/README.md) before you share it.

Schemas: [manifest](../schemas/addon-manifest.schema.json) ·
[catalog](../schemas/addon-catalog.schema.json) ·
[streams](../schemas/addon-streams.schema.json) ·
[subtitles](../schemas/addon-subtitles.schema.json).
A complete working example: [samples/addon](../samples/addon).

## Share it

There's nothing to submit and no approval to wait for: your add-on's link is
all a viewer needs.

1. Host your add-on at a public https link.
2. Check it: `node checker/bin/sup-check.mjs https://your-addon.example.com/manifest.json`
3. Share the link anywhere you like.
4. Viewers paste it on streamup.one, under **sUP One → Your add-ons**, and
   press **Check it**. sUP tries it with a few well-known titles, and they
   install it from there. It then works on all their devices.

A live TV add-on goes under **sUP One → Live TV add-ons** instead.

**Updates:** keep the same link and viewers have nothing to do. If the link
has to change, keep the same `name`: adding the new link then replaces the old
add-on instead of adding a second one.

## The link

- `https://` only, with no port (`:7000`), no `user:password@`, no IP address
  and no local name (`.local`, `.localhost`, `.internal`, `.test`, `.invalid`,
  `.onion`). The name must resolve to public addresses.
- A link that doesn't end in `.json` gets `/manifest.json` added, and a
  trailing `/configure` is dropped, so viewers can paste your setup page's link.
- `stremio://` and `nuvio://` links are read as `https://`. A
  `github.com/<owner>/<repo>` link reads `manifest.json` from the default
  branch.
- **Keep private setup out of long path parts.** Any part of the path that's
  18 characters or longer (a token, an encoded config) is treated as the
  viewer's private setup: sUP hides it, and keeps a stream link that contains
  it only when the link points at your add-on's own host and needs no headers.

## Manifest

Required: `id`, `version` (a string, such as `"1.0.0"`), `name`, `types` (a
list) and `resources`. sUP reads the manifest within 6.5 seconds and up to
512 KB.

| Resource | What sUP does with it |
|---|---|
| `stream` | Playback. sUP asks for `movie` and `series` with IMDb ids (`tt…`). If your `idPrefixes` list only `tmdb`/`tmdb:`, it asks with `tmdb:` ids instead. No prefixes means IMDb ids. |
| `catalog` | Lists of titles viewers can put on their shelves. |
| `subtitles` | Subtitles for the title playing. |
| `meta` | Details for titles your catalogs list. |

An add-on that offers only subtitles is fine. One that offers none of
playback, catalogs or subtitles isn't added.

## Catalogs

`GET /catalog/{type}/{id}.json`, or with extras
`GET /catalog/{type}/{id}/{name=value&…}.json`.

- sUP sends these extras: `genre`, `skip`, `search` and `date`. A catalog that
  *requires* any other extra can't be opened.
- A catalog viewers can browse is one whose required extras are only `skip`,
  or `genre` with `options` (sUP opens the first option). sUP sends `skip=0`
  when `skip` is required.
- Answer at most 250 titles a page. Give each an `id` (IMDb ids let sUP match
  the title everywhere), `type`, `name` and an https `poster`.
- Up to 250 catalogs per add-on.

### Live channels

Catalogs of type `tv`, `sport`, `sports` or `events` list live channels in sUP's
Live TV. When your manifest sets `behaviorHints.epgProvider: true` and the
catalog declares a `date` extra, sUP also asks for `date=YYYY-MM-DD` pages and
reads a guide from them: `metasDetailed` channels whose `videos` are
programmes with `title`, `startTime` and `endTime` (ISO dates, end after
start). When a viewer tunes in, sUP asks `/stream/{type}/{channelId}.json`.

## Streams

`GET /stream/movie/tt1727587.json` and, for episodes,
`GET /stream/series/tt0903747:1:1.json` (season and episode after colons, not
encoded). Answer `{ "streams": [] }` when you have nothing; a `404` means the
same.

sUP plays **direct https links to video files and HLS**. For each stream:

- `url` follows the same rules as the add-on's link: https, no port, no IP
  address, no credentials, a public host.
- **Not played:** torrents (`infoHash`, magnet links) and plain `http`.
  `ytId` opens YouTube and `externalUrl` opens a web page; they're offered as
  links, not as files.
- **Download pages are left out.** Link to the file itself, not to a page that
  holds it.
- **Notices aren't files.** A stream whose `name`, `title` or `description`
  starts with 🚫 ℹ ⚠ ❌ 🔄 ⛔ 🛑 or 📊 (also after `[`) is read as a message to
  the viewer and isn't offered. So is a placeholder video your add-on serves
  from its own address to say something went wrong.
- **Headers:** `headers` or `behaviorHints.proxyHeaders.request` may hold only
  `Referer`, `Origin`, `User-Agent`, `Accept`, `Accept-Language`,
  `Sec-Fetch-Dest`, `Sec-Fetch-Mode`, `Sec-Fetch-Site` and `DNT`: printable
  text up to 1,024 characters, and `Referer`/`Origin` must be https links. Any
  other header (such as `Cookie`) drops the stream. `Connection`,
  `Accept-Encoding`, `Range` and `Icy-MetaData` are ignored.
- **Limits:** sUP reads the first 120 streams, from at most 10 hosts, and keeps
  at most 50.

What sUP shows and reads:

| Field | Use |
|---|---|
| `name` | The stream's first line (up to 320 characters). |
| `title` / `description` | The detail lines (up to 2,400 characters). Links and things that look like keys or passwords are removed. |
| Resolution | Read from the text, then `behaviorHints.filename`: 2160p/4K, 1440p, 1080p, 720p, 576p, 480p, 360p, 240p, 144p. |
| `behaviorHints.filename` | Helps subtitle add-ons match the file (up to 600 characters). |
| `behaviorHints.videoSize` | The file size in bytes. |
| `behaviorHints.bingeGroup` | Keeps the next episode on the same source. |
| `behaviorHints.videoHash` | 16 hex characters; helps subtitle matching. |
| `subtitles` | Up to 20 `{ id, url, lang }`, https, with a `lang`. |

### Who's asking

sUP's server asks your add-on on the viewer's behalf. It passes the viewer's
public address in `X-Forwarded-For`, `X-Real-IP` and `X-Client-IP`, as a device
asking directly would show. If you answer `429`, sUP waits as long as your
`Retry-After` asks before asking again. `401` or `403` tells the viewer your
add-on doesn't let sUP in.

## Subtitles

`GET /subtitles/{type}/{id}.json` answers `{ "subtitles": [{ "id", "url", "lang" }] }`.
`lang` is a language code (`eng`, `en`); `lang_code` is read when `lang` is
missing. Use https: Android TV reads only https subtitle links.

## Setup pages

If your add-on needs setting up, set `behaviorHints.configurable` (and
`configurationRequired` when it does nothing until then) and serve a
`/configure` page. The link that page gives viewers is the one they add.
