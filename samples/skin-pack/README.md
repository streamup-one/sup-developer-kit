# Sample skin packs

- [default.json](default.json): the player sUP comes with, written as a skin. Start from this one.
- [marquee.json](marquee.json): Marquee, a skin for each layout.

## Default

sUP's default player on Apple TV and Android TV is the Filmstrip layout, with
the system typeface and the standard shade. It has no `accent`, so it wears the
accent the viewer chose. That's Ice, `#57C7F2`, until they pick another. To give
your copy a colour of its own, add a line such as `"accent": "#57C7F2"`.

To make it yours, copy the file, change `id`, `name`, `author` and `homepage`,
then try another `layout`, `accent`, `titleFont` or `shade`.

A skin sets those four things. The buttons, their places and their sizes belong
to the layout, so they aren't in the file.

## Marquee

A skin for each of the player's layouts:

- **Marquee Cinema**: Matinee in a warm gold, its title in serif capitals, with a deep shade.
- **Marquee Headliner**: Headliner with a coral bar and a condensed title.
- **Marquee Filmstrip**: Filmstrip in pale blue, with a light shade so more of the picture shows.

## Try one

Add a pack under Player Style by its link:

```
https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/samples/skin-pack/default.json
https://raw.githubusercontent.com/streamup-one/sup-developer-kit/main/samples/skin-pack/marquee.json
```

Check one, or your own copy:

```bash
node ../../checker/bin/sup-check.mjs skins default.json
```

How each field reads: [docs/player-skins.md](../../docs/player-skins.md).
