# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

```sh
npm install
npm run dev     # demo at http://localhost:5178
npm run check   # tests, types and build: run before opening a PR
```

- New feelings are plain data in `src/feelings.js`; they only list what
  differs from `BASE_FEELING`.
- Keep `three` the only runtime dependency.
- Anything read from a config must go through `normalizeConfig` /
  `sanitizeFeeling`. Never put config text into `innerHTML`.
- Add a test in `tests/` for behaviour you change.
