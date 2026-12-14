# Outline: a sample badge pack

Nine badges (4K, 1080p, 720p, HDR, HEVC, AV1, 5.1, Remux, Web) drawn as white
outlines on a clear ground, so sUP tints them by group.

| File | What it is |
|---|---|
| `badges.json` | The pack. |
| `art/` | The art: 320 × 128 PNG. |
| `make-pack.mjs` | Writes `badges.json` for where you host the art: `node make-pack.mjs https://…/art/` |
| `draw-badges.swift` | Draws the art on a Mac: `swift draw-badges.swift art`. Any tool that writes PNG will do. |

To make your own: change the art and the list in `make-pack.mjs`, put the
`art/` folder online (a GitHub repository works), run `make-pack.mjs` with its
link, check the result with `node ../../checker/bin/sup-check.mjs badges badges.json`,
and share `badges.json`'s link. Read [docs/badge-packs.md](../../docs/badge-packs.md)
for the details.

The art in this folder is part of the kit and MIT licensed like the rest.
