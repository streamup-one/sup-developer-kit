# Badge packs

A badge pack draws your art beside streams and in the player: a **4K** seal
for a 2160p release, an **HDR** mark, a language flag. Each badge is a
regular expression over the release's name and description, and an image.

Viewers add a pack by its link (or by pasting the file) in sUP's Customize
settings or on streamup.one. Check yours with
`sup-check badges <file or link>`. Schema:
[badge-pack.schema.json](../schemas/badge-pack.schema.json). A complete
example with art: [samples/badge-pack](../samples/badge-pack).

```json
{
  "name": "My Badges",
  "groups": [{ "id": "resolution", "name": "Resolution" }],
  "filters": [
    {
      "id": "4k",
      "groupId": "resolution",
      "name": "4K",
      "pattern": "(?i)\\b(2160p|4k|uhd)\\b",
      "imageURL": "https://raw.githubusercontent.com/you/badges/main/art/4k.png",
      "isEnabled": true
    }
  ]
}
```

## Fields

| Field | Rule |
|---|---|
| `name` | The pack's name (up to 120 characters). Without one, sUP names it after its link. |
| `groups` | Optional; up to 60. Viewers turn badges on and off by group. |
| `filters` | The badges; up to 500. `badges`, `items`, `entries` and `pack` are read too, or a bare list. |
| `id` | Optional, but needed for art kept inside the file (below). |
| `groupId` | Which group the badge is in. |
| `name` | Shown in settings. |
| `pattern` | Required; up to 512 characters. |
| `imageURL` | Required. `imageUrl`, `image`, `icon`, `url` and `src` are read too. |
| `isEnabled` | `false` adds the badge switched off. |

A badge sUP can't use (no pattern, a bad link) is skipped; the rest of the pack
still works.

## Patterns

Patterns are ICU regular expressions, the syntax of Apple's
`NSRegularExpression` and Java's `Pattern`, and are matched ignoring case.
Start with `(?i)` anyway so the same pattern also works in other apps.

- sUP matches against the stream's name, description and file name. In the
  player, a badge must cover a whole chip, such as `4K`, `HDR10`, `HEVC`,
  `5.1`, or the audio language's name.
- Badges are tried in the order you list them, and the first to claim a piece
  of text keeps it. List specific badges (`HDR10+`) before general ones
  (`HDR`).
- streamup.one previews packs with JavaScript's regular expressions. Most ICU
  patterns read the same; `sup-check` warns about the ones that don't
  (`\p{…}`, possessive quantifiers, `(?x)`).

## Art

- **Use https PNG** (JPEG and WebP work too). Android TV draws only https art,
  and the apps don't draw SVG from a link.
- Make art **320 × 128 pixels** (32 points tall at 4×), or any size with that
  height in mind; sUP scales the long side to 320.
- **White marks on a clear ground** are drawn in each group's tint, so one set
  of files suits every look. Art with its own colors or a solid plate is drawn
  as it is.
- Group ids decide the tint: ids containing `resolution` or `video` are gold,
  `codec` green, `audio` or `channel` white, `source` blue, `bit` silver.
- **Changing art means a new link.** sUP keeps art it has downloaded, so put
  new art at a new file name or folder (`art/v2/4k.png`).
- Host art where streamup.one can preview it: `raw.githubusercontent.com` or
  `cdn.jsdelivr.net` work well.

### Art inside the file

An `imageURL` may be a `data:` link (SVG, PNG, JPEG, GIF or WebP, up to 512 KB
each) when viewers add the pack **by its link**; pasted packs can't carry it.
Give such badges an `id`, which sUP uses to find their art in the file again.
Inline SVG may use paths, basic shapes, groups, transforms, fills, strokes and
opacity: no text, gradients, masks or embedded images.

Don't ship logos you don't have the rights to (format and studio marks are
trademarks).
