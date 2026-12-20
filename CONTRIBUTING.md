# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

```sh
npm install
npm run dev     # demo at http://localhost:5178
npm run check   # tests, types and build: run before opening a PR
```

- New feelings are plain data. The original ten are in `src/feelings.js`; add
  new ones to the end of `src/feelings-extra.js`. A feeling only lists what
  differs from `BASE_FEELING`. Never reorder the list: the 1 to 0 keys and
  saved configs depend on it.
- An optional UI feature is one file in `src/ui/features/` that exports
  `name`, `css` and `mount(ctx)`. The contract is at the top of
  `src/ui/features/index.js`. Register every action as a command so the dock
  and palette can list it, and take colours from the `--fb-*` tokens in
  `src/ui/styles.js` so every theme works.
- Keep `three` the only runtime dependency. No network requests.
- Anything read from a config, a link or pasted text must go through
  `normalizeConfig` / `sanitizeFeeling`. Never put such text into `innerHTML`.
- Sound and the microphone stay opt-in.
- Add a test in `tests/` for behaviour you change.
