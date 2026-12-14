# Open Movies: a sample add-on

A complete add-on with one catalog and playback for three of the Blender
Foundation's open movies: *Sintel*, *Tears of Steel* (with subtitles) and
*Elephants Dream*. Copy it as the start of your own.

| File | What it is |
|---|---|
| `films.mjs` | The films. |
| `addon.mjs` | The manifest and every answer, by path. |
| `server.mjs` | Serves the answers live: `npm start`, then open `http://localhost:7000/manifest.json`. |
| `build.mjs` | Writes the answers as files in `public/`: `npm run build`. |

## Put it online

sUP reads add-ons from the public internet over https, so a link on your own
computer won't work in sUP. The add-on has no logic, so plain files are
enough:

1. `npm run build`
2. Publish the `public/` folder on any static host: GitHub Pages, Netlify,
   Cloudflare Pages… (GitHub Pages already lets other sites read it.)
3. Check it: `node ../../checker/bin/sup-check.mjs https://you.github.io/your-repo/manifest.json`
4. In sUP, add that link on streamup.one under **sUP One → Your add-ons**.

An add-on that looks things up as it answers needs a server: start from
`server.mjs` and host it anywhere that gives you an https address.

## Credits

The films are © the Blender Foundation (blender.org), shared under Creative
Commons Attribution licenses: *Elephants Dream* (2006) CC BY 2.5, *Sintel*
(2010) and *Tears of Steel* (2012) CC BY 3.0. Posters and backgrounds come
from [TMDB](https://www.themoviedb.org); this sample uses the TMDB API but is
not endorsed or certified by TMDB.
