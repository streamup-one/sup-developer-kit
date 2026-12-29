# sUP Developer Kit

Everything you need to make things for [sUP](https://streamup.one), the media
hub for Apple TV, Android TV, iPhone and iPad: the formats sUP reads, a checker
that reads them the same way, and working samples.

| | |
|---|---|
| [**docs/**](docs) | How sUP reads [add-ons](docs/addons.md), [extensions](docs/extensions.md), [badge packs](docs/badge-packs.md), [rating icon packs](docs/rating-icon-packs.md), [poster packs](docs/poster-packs.md), [player skins](docs/player-skins.md), [sidebar icon sets](docs/sidebar-icon-sets.md) and [live TV playlists and guides](docs/live-tv.md). |
| [**schemas/**](schemas) | JSON Schemas for each file format, for your editor or your tests. |
| [**checker/**](checker) | `sup-check`, which tells you whether something works with sUP and why not. A command line and a web page. |
| [**samples/**](samples) | A working [add-on](samples/addon), [extension](samples/extension), [badge pack](samples/badge-pack), [poster pack](samples/poster-pack) and [skin pack](samples/skin-pack). |

## Try it

You need [Node.js](https://nodejs.org) 22 or later. Nothing to install.

```bash
node checker/bin/sup-check.mjs https://your-addon.example.com/manifest.json
node checker/bin/sup-check.mjs badges samples/badge-pack/badges.json
node checker/bin/sup-check.mjs posters samples/poster-pack/noir.json
node checker/bin/sup-check.mjs skins samples/skin-pack/marquee.json
```

Or serve the sample add-on and look at its answers:

```bash
cd samples/addon && npm start
```

## Share what you make

There's nothing to submit and no approval to wait for. Host your add-on or
pack at a public https link and share that link. Viewers add it themselves:

- **Add-ons and extensions:** on [streamup.one](https://streamup.one), under
  **sUP One → Your add-ons**. More in
  [docs/addons.md](docs/addons.md#share-it).
- **Packs:** each format's page in [docs/](docs) says where viewers add it.

## License

The kit is MIT licensed: see [LICENSE](LICENSE). Use it in your own projects,
free or paid.

The name **sUP**, the gold S logo and the mascot are not part of that license.
Saying your add-on or pack "works with sUP" is fine; see
[TRADEMARKS.md](TRADEMARKS.md) for the rest.

## Contributing

Fixes and new checks are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
Found a security problem? Please don't open an issue: see
[SECURITY.md](SECURITY.md).
