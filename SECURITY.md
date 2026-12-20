# Security

## Reporting a problem

Please report security problems privately through GitHub:
**Security → Report a vulnerability** on this repository. Do not open a public
issue. You should hear back within a week.

## Supported versions

Only the latest published version gets fixes.

## What this package does and does not do

- It runs entirely in the browser. It makes no network requests and collects
  no data.
- The bot itself stores nothing. The optional UI features save a few settings
  in `localStorage` under `feeling-bot:` keys (theme, favourites, feelings you
  designed, sound settings; the README lists them all). They never leave the
  browser.
- The microphone is used only after the user turns it on (the Sound group or
  the M key), or when your own code calls `listenToMicrophone`. The sound
  level is worked out in the browser and thrown away. Nothing is recorded.
- A share link keeps the config in the URL fragment (`#fb=…`), which browsers
  do not send to servers. A link is untrusted input: it is size-limited and
  goes through the same checks as a config file.
- Configs and feeling definitions are treated as untrusted input: unknown keys
  are dropped, numbers must be finite and are clamped, colours must be hex,
  names are short plain text, and JSON is size-limited. An invalid config
  throws without changing the bot.
- Text from configs is only ever written with `textContent`, never as HTML.
- Code shown in the Export dialog escapes `<`, `>` and `&` in its JSON, so a
  config cannot close the `<script>` tag it is pasted into.
- Every limit is enforced: parameters are clamped to their slider ranges,
  feeling numbers to per-field ranges (so a config cannot flood the GPU),
  `timeScale`, `advance()`, `record()` and `sheet()` sizes are bounded.
- Releases are published from GitHub Actions with npm trusted publishing and
  provenance, so each version on npm can be traced to the commit and workflow
  that built it. No npm token is stored in this repository.

## Content Security Policy

The demo and the element work under a strict policy. The element puts its
styles in a shadow root `<style>`, sets inline `style` attributes for layout,
and uses `blob:` URLs only for downloads. Library users also need `font-src data:`, because the title font is inlined
in `dist/lib`. A policy that works:

```
default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline';
font-src 'self' data:; img-src 'self' blob: data:; media-src 'self' blob:;
connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';
frame-ancestors 'self'
```

Recommended companion headers: `X-Content-Type-Options: nosniff`,
`Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
(use `microphone=(self)` if you want the bot to react to the microphone).
