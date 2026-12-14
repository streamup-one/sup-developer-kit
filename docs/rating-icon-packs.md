# Rating icon packs

A rating icon pack replaces the small logos sUP draws beside each rating
(IMDb, Rotten Tomatoes, Letterboxd…). Viewers add one by its link (or by
pasting it) in sUP's Customize settings or on streamup.one. Check yours with
`sup-check icons <file or link>`. Schema:
[rating-icon-pack.schema.json](../schemas/rating-icon-pack.schema.json).

```json
{
  "name": "My Icons",
  "icons": [
    { "name": "IMDb (IM)", "url": "https://raw.githubusercontent.com/you/icons/main/imdb.png" },
    { "name": "Letterboxd (LB)", "url": "https://raw.githubusercontent.com/you/icons/main/letterboxd.png" }
  ]
}
```

The list may also be called `items`, `pack` or `entries`, or be a bare list.
Up to 300 icons; each needs a `name` and an https `url`.

## Which rating an icon is for

sUP reads it from the icon's **name**. Put the two-letter code in capitals,
in brackets or first: `IMDb (IM)` and `IM (IMDb)` both work.

| Code | Rating | Also recognized by |
|---|---|---|
| `IM` | IMDb | imdb |
| `RT` | Rotten Tomatoes (critics) | tomatometer, rotten, tomatoes |
| `PC` | Rotten Tomatoes (audience) | popcornmeter, popcorn, audience |
| `MC` | Metacritic (critics and users) | metacritic |
| `LB` | Letterboxd | letterboxd |
| `TM` | TMDB | tmdb, themoviedb |
| `TR` | Trakt | trakt |
| `ML` | MyAnimeList | myanimelist, mal |
| `AN` | AniList | anilist |
| `RE` | Roger Ebert | ebert |

An icon sUP can't place still shows up for viewers to assign by hand.

## Art

Icons keep their own shape and are drawn at a fixed height, so a wide logo
draws wide. Use https PNG; as with badges, a changed icon needs a new link.
Logos of rating services are their owners' trademarks: share packs only with
art you may share.
