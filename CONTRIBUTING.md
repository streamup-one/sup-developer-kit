# Contributing

Thanks for helping. A few things make a change easy to take:

- **Say what sUP does, and show it.** The docs and the checker describe what
  the apps and streamup.one actually do. If you find a difference, open an
  issue with the file or link that shows it.
- **Keep the checker dependency-free.** It runs on Node 22+ and in browsers
  with nothing to install. Only `checker/src/node-network.mjs` may use Node
  modules.
- **Add a test** in `checker/test/` for any new rule, and run
  `node --test checker/test/*.test.mjs` before you send it.
- **Samples use only what anyone may share**: open films, your own art, public
  test files. No links to sites that host files without permission, and no
  logos you don't have the rights to.
- Be kind: see the [Code of Conduct](CODE_OF_CONDUCT.md).

By sending a contribution you agree that it's yours to give and that it's
licensed under the kit's [MIT license](LICENSE).
