# Poster packs

A poster pack is a set of posters: ways sUP dresses its poster cards. A
poster says which look it's for and what its cards show: the art, the
title, ratings, genre, a frame, a shade under the details. A pack can hold
a poster for each look, so adding it restyles the viewer's whole Home in
one go.

Viewers add a pack by its link (or by pasting the file) in Poster Studio on
Apple TV, iPhone, iPad and Android, or on streamup.one → Posters. Its
posters join the viewer's own saved posters on that kind of device, and the
looks the pack styles start using them. The viewer can change, rename or
delete them like any poster of their own. Check yours with
`sup-check posters <file or link>`. Schema:
[poster-pack.schema.json](../schemas/poster-pack.schema.json). A complete
example: [samples/poster-pack](../samples/poster-pack).

```json
{
  "format": "sup.posters",
  "version": 1,
  "id": "com.example.noir",
  "name": "Noir",
  "author": "Your name",
  "homepage": "https://example.com/noir",
  "posters": [
    {
      "key": "portrait",
      "look": "portrait",
      "style": "edge",
      "title": "hidden",
      "fields": ["rating", "genre"],
      "frame": "hairline"
    }
  ],
  "looks": { "portrait": "portrait" }
}
```

## The pack

| Field | Rule |
|---|---|
| `format` | Required: `"sup.posters"`. |
| `version` | `1`. sUP refuses a pack for a version it doesn't know. |
| `id` | Keep it stable, such as `com.example.noir` (up to 100 characters). Each poster's id comes from the pack's `id` and the poster's `key`, so adding the pack again changes its posters in place instead of adding copies. Without an `id`, the `name` stands in. |
| `name` | Required, up to 40 characters. Shown beside each of the pack's posters. |
| `author` | Optional, up to 60 characters. |
| `homepage` | Optional https link. sUP credits it; without one, the link the pack was added from. |
| `posters` | Required: 1 to 25 posters. |
| `looks` | Optional: which poster (by `key`) each look uses once the pack is added. Without it, every look the pack has posters for uses its first. With it, only the looks it names change. |

## A poster

Only `key` and `look` are required. Everything else falls back to the
default in the table, the same as a fresh poster in Poster Studio.

| Field | Values | Default |
|---|---|---|
| `key` | 1 to 40 letters, digits, `.`, `-` or `_`; unique in the pack. It names the poster for good: change it and sUP adds it again as a new poster. | |
| `name` | Up to 40 characters. | the pack's `name` |
| `look` | `portrait`, `editorial`, `square`, `appleWide`, `appleWideTrailer` | |
| `style` | `pills` (a caption), `infoBar`, `edge` | `pills` |
| `title` | `logo`, `text`, `hidden` | `logo` |
| `artwork` | `original` (the title's own poster or backdrop), `clean` (key art with no printed title) | `original` |
| `titlePlacement` | `onPoster`, `underPoster`: where a `text` title sits. Leave it out to follow each device. | |
| `fields` | Any of `rating`, `genre`, `releaseDate`, `language` | `["rating"]` |
| `ratings` | 1 to 3 of `tmdb`, `imdb`, `tomatoes`, `tomatoesaudience`, `metacritic`, `metacriticuser`, `trakt`, `letterboxd`, `rogerebert`, `myanimelist`, `average`, in order | `["tmdb"]` |
| `showsWatchStatus` | Watched, watching, saved and favorite marks | `true` |
| `showsBadge` | An award, a festival win or a top-ten trending rank | `true` on `appleWideTrailer`, else `false` |
| `showsStatus` | A line such as Just Released or New Episode Tomorrow | `true` on `appleWideTrailer`, else `false` |
| `frame` | `none`, `hairline`, `accent`, `gold` | `none` |
| `logoSize` | `small`, `standard`, `large` | `standard` |
| `titleFont` | `system`, `serif`, `rounded`, `condensed` | `system` |
| `dimsWatched` | Watched titles draw dimmed until focused | `false` |
| `colorsRatings` | Scores tinted | `false` |
| `ratingTint` | `score` (green, gold or red by how good), `artwork` (the art's own color) | `score` |
| `ratingMark` | `logo` or `star` before a single site score | `logo` |
| `badgeStyle` | `ribbon`, `tab` | `ribbon` |
| `shade` | `black`, `artwork` (the fade under the details takes the art's color) | `black` |
| `alignment` | `standard`, `centered` | `standard` |

## How sUP draws them

- **Edge needs a tall card.** On `appleWide`, a poster set to `edge` draws an
  Info Bar instead.
- **A caption shows one rating, an Info Bar all of them.** Sites other than
  TMDB come from the viewer's MDBList connection; until they connect it, the
  TMDB score stands in. The `average` is the mean of every rating a title has.
- **The trailer card draws its own card.** `appleWideTrailer` reads only
  `showsBadge` and `showsStatus`.
- **sUP is tolerant.** A poster it can't read (no `key`, an unknown `look`, a
  repeated key, past the 25th) is skipped; any other value it doesn't know is
  drawn as the default. `sup-check` is strict about both, so your pack draws
  the way you meant on every device.
- **Your posters, the viewer's choice.** A pack's posters are the viewer's
  saved posters from then on: they can change them, and Save as New makes
  one their own. Adding the pack again puts your version back on the posters
  that came from it.
- **sUP Plus.** As with any poster a viewer saves, a pack's posters draw on
  devices with sUP Plus. Without it, a device draws the look's sUP poster in
  their place, and a pack added there draws until sUP closes. Nothing the
  viewer added is lost.

## Sharing a pack

Host the file anywhere that serves it over https; a GitHub file works, and a
GitHub page link opens the raw file. Packs are limited to 1 MB.
