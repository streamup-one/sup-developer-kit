# Live TV playlists and guides

Viewers add a live TV provider to sUP with an M3U playlist link (or an Xtream
Codes login) and, optionally, an XMLTV guide. Check yours with
`sup-check playlist <file or link>` and `sup-check guide <file or link>`.

Add-ons can list live channels too: see [Live channels](addons.md#live-channels).

## Playlist (M3U)

```
#EXTM3U x-tvg-url="https://example.com/guide.xml.gz"
#EXTINF:-1 tvg-id="news.example" tvg-name="Example News" tvg-logo="https://example.com/news.png" group-title="News" tvg-chno="4",Example News
https://example.com/live/news.m3u8
```

- The first line must be `#EXTM3U`. The file is read as UTF-8 (Latin-1 if it
  isn't).
- `x-tvg-url` (or `url-tvg`) on that line names the guide; only the first of a
  comma-separated list is used. A guide link the viewer types wins over it.
- Each channel is an `#EXTINF` line, then its link. The name is the text after
  the first comma; `tvg-name` stands in when it's empty.
- Read: `tvg-id`, `tvg-name`, `tvg-logo` (relative links work),
  `group-title` (up to the first `;`), `tvg-chno`, `user-agent`, `referrer`.
  `#EXTVLCOPT:http-user-agent=` and `http-referrer=` are read too.
- Links must be http or https. Headers may follow a `|`:
  `https://…/news.m3u8|User-Agent=Box&Referer=https://example.com/`.
  The Apple apps send only `User-Agent` and `Referer`.
- HLS (`.m3u8`) over https plays best. A channel keeps up to 3 links.
- Separator entries (names like `#### NEWS ####`) are left out.
- Not read: catch-up, `tvg-shift`, `tvg-country`, `tvg-language`, `#KODIPROP`,
  `#EXTGRP`.

## Guide (XMLTV)

```xml
<tv>
  <channel id="news.example"><display-name>Example News</display-name><icon src="https://example.com/news.png"/></channel>
  <programme channel="news.example" start="20261214120000 +0000" stop="20261214130000 +0000">
    <title>Noon News</title>
    <desc>The day's headlines.</desc>
  </programme>
</tv>
```

- gzip (`.xml.gz`) is fine.
- Read: `channel@id`, every `display-name`, `icon@src`;
  `programme@channel`, `@start`, `@stop` (missing means 30 minutes), `title`
  (required), and `sub-title` or else `desc`.
- Times are `yyyyMMddHHmmss` with an optional `+hhmm`, `+hh:mm` or `+hh`; no
  zone means UTC.
- sUP keeps what airs from 3 hours ago to 36 hours ahead (Android TV: 1 hour
  ago to 12 hours ahead), so a guide that's refreshed daily is enough.

### Matching channels to the guide

1. A match the viewer made by hand.
2. `tvg-id` equal to a guide `channel@id` (or a programme's `channel`).
3. The same ids, ignoring case, accents and punctuation, when only one fits.
4. The channel's name against the guide's `display-name`s, when only one fits.

Give every channel a `tvg-id` that's in your guide and matching just works.
