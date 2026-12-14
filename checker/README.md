# sup-check

Reads an add-on, extension repository, badge pack, rating icon pack, poster
pack, skin pack, add-on submission, playlist or guide the way sUP does, and tells you what works, what
doesn't and why.

```bash
node bin/sup-check.mjs <add-on or extension link>
node bin/sup-check.mjs badges <file or link>
node bin/sup-check.mjs icons <file or link>
node bin/sup-check.mjs posters <file or link>
node bin/sup-check.mjs skins <file or link>
node bin/sup-check.mjs submission <file or link>
node bin/sup-check.mjs playlist <file or link>
node bin/sup-check.mjs guide <file or link>
```

Add `--json` for the full report. The exit status is `0` when it works, `1`
when it can't, and `2` when some of it didn't check out.

## What it checks for an add-on

1. The link and the manifest, with the same limits sUP uses.
2. **Catalogs:** opens the first catalog viewers can browse and looks at what
   it lists.
3. **Playback:** asks for streams for a few well-known films and an episode,
   and for titles from your own catalogs, then keeps only the streams sUP would
   offer, and says why it left the others out.
4. **Subtitles:** asks for a well-known film's subtitles.

It also warns about things that work but could be better.

The checker runs on your computer, so it can't see everything sUP's server
sees: an add-on that answers your computer but blocks servers (or the
reverse) will check differently.

## In a browser

[`web/index.html`](web/index.html) runs the same checks in a page. Serve the
kit's folder with any static server and open `checker/web/`. Browsers can only
read sites that allow other pages to read them, so some links work only from
the command line.

## In your own code

```js
import { checkAddon, checkBadgePack } from "./src/index.mjs";
const report = await checkAddon("https://your-addon.example.com/manifest.json");
```

Everything in `src/` runs in Node and in browsers. In Node, pass
`{ isPublicHost }` from `src/node-network.mjs` to also check that stream hosts
resolve to public addresses.

## Tests

```bash
node --test test/*.test.mjs
```
