# Player skins

A skin pack restyles sUP's player on Apple TV and Android TV. sUP's player
comes in three layouts:

- **Filmstrip**: glass controls under the title's logo.
- **Headliner**: named buttons, a flat bar, and choices that rise from below.
- **Matinee**: framed like a cinema screen, with the controls in the middle.

A skin picks one of them and sets its colour, the typeface its title is set
in, and how deep the shade behind the controls runs.

Viewers add a pack by its link (or by pasting the file) under Player Style,
in Settings on Apple TV and Android TV, or on streamup.one → Player. Its skins
join the three built-in ones there, and the viewer picks one like any other.
Check yours with `sup-check skins <file or link>`. Schema:
[skin-pack.schema.json](../schemas/skin-pack.schema.json). Two complete
examples: [sUP's default player](../samples/skin-pack/default.json), to start
from, and [Marquee](../samples/skin-pack/marquee.json), a skin for each layout.

```json
{
  "format": "sup.skins",
  "version": 1,
  "id": "com.example.marquee",
  "name": "Marquee",
  "author": "Your name",
  "homepage": "https://example.com/marquee",
  "skins": [
    {
      "key": "cinema",
      "name": "Marquee Cinema",
      "layout": "matinee",
      "accent": "#F2B33D",
      "titleFont": "serif",
      "shade": "deep"
    }
  ]
}
```

## The pack

| Field | Rule |
|---|---|
| `format` | Required: `"sup.skins"`. |
| `version` | `1`. sUP refuses a pack for a version it doesn't know. |
| `id` | Keep it stable, such as `com.example.marquee` (up to 100 characters). Each skin's id comes from the pack's `id` and the skin's `key`, so adding the pack again changes its skins in place instead of adding copies. Without an `id`, the `name` stands in. |
| `name` | Required, up to 40 characters. Shown beside each of the pack's skins. |
| `author` | Optional, up to 60 characters. |
| `homepage` | Optional https link. sUP credits it; without one, the link the pack was added from. |
| `skins` | Required: 1 to 12 skins. |

## A skin

Only `key` and `layout` are required.

| Field | Values | Default |
|---|---|---|
| `key` | 1 to 40 letters, digits, `.`, `-` or `_`; unique in the pack. It names the skin for good: change it and sUP adds it again as a new skin. | |
| `name` | Up to 40 characters. | the pack's `name` |
| `layout` | `filmstrip`, `headliner`, `matinee` | |
| `accent` | A colour as `#RRGGBB`. The progress bar, the playhead and anything switched on use it. It has to read on black: a contrast of at least 4.5 to 1. | the viewer's accent |
| `titleFont` | `system`, `serif`, `rounded`, `condensed`: the title of what's playing, wherever the layout sets it in type | `system` |
| `shade` | `light`, `standard`, `deep`: the shade behind the controls | `standard` |

## How sUP draws them

- **Focus stays white.** Whatever the accent, what's focused fills or rings
  in white, so it reads from the couch with any remote.
- **Filmstrip shows its title's logo** when the title has one; `titleFont`
  sets the title there only when it falls back to type. Headliner and
  Matinee always set it in type.
- **Matinee's masking is black** in every skin; `shade` sets the shades
  behind its controls and its paused screen.
- **sUP is tolerant.** A skin it can't read (no `key`, an unknown `layout`, a
  repeated key, past the 12th) is skipped. An accent that doesn't read on
  black is left out, and the skin uses the viewer's accent. Any other value
  it doesn't know is drawn as the default. `sup-check` is strict about all
  of them, so your skin looks the way you meant on every TV.
- **Older sUP draws the layout.** A TV without skin packs shows the skin's
  layout with sUP's own colour and type.
- **The viewer's choice.** Adding a pack puts on its first skin; the viewer
  can pick any other in Player Style, or remove one. A viewer can hold 24
  added skins. Adding the pack again puts your version back on the skins
  that came from it.

## Sharing a pack

Host the file anywhere that serves it over https; a GitHub file works, and a
GitHub page link opens the raw file. Packs are limited to 1 MB.
