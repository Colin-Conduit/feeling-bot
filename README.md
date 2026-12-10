# Feeling Bot

An animated WebGL bot with ten feelings. Drop it into any web page or app,
pick a feeling, and it changes colour, face, pose and spikes to match. Press
space and its head shrinks into a spiky jelly ball while it "thinks".

![Feeling Bot cycling through its ten feelings, turning into the ball and back, and changing sliders in the Controls panel](https://raw.githubusercontent.com/Colin-Conduit/feeling-bot/main/docs/demo.gif)

**[Live demo](https://colin-conduit.github.io/feeling-bot/)** ·
[Demo video (MP4, 26 s)](https://raw.githubusercontent.com/Colin-Conduit/feeling-bot/main/docs/demo.mp4) ·
`npm install feeling-bot three`

The feelings: **Calm, Warm, Listening, Curious, Thinking, Unsure, Delighted,
Startled, Angry, Deflated.** Each one has its own colours, eyes, pose, moving
spikes and particles (a halo, rising embers, sound rings, orbiting sparks and
more). Every feeling is plain data, so you can add your own.

## Quick start

Paste this into any HTML page. Nothing to install:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/feeling-bot@latest/+esm"></script>

<feeling-bot feeling="calm" style="display:block; width:480px; height:480px"></feeling-bot>
```

Change the feeling from your code:

```js
const el = document.querySelector('feeling-bot');
el.bot.setFeeling('delighted');   // or 'angry', 3, ...
el.bot.setThinking(true);         // head -> ball
```

With npm (React, Vue, Svelte, plain JS):

```sh
npm install feeling-bot three
```

```js
import { createFeelingBot } from 'feeling-bot';

const bot = createFeelingBot(document.querySelector('#stage'), { feeling: 'curious' });
```

To run the demo page yourself:

```sh
git clone https://github.com/Colin-Conduit/feeling-bot.git && cd feeling-bot
npm install
npm run dev      # opens the demo at http://localhost:5178
```

## Controls

On the demo page (or any `<feeling-bot keyboard>`):

| Do this | What happens |
| --- | --- |
| Press **1** to **9**, **0** | jump to Calm … Deflated |
| Press **←** / **→**, or click the arrows under the name | previous / next feeling |
| Press **Space** | think it over: the head turns into the ball, press again to come back |
| Press **C**, or click **Controls** (top right) | open or close the Controls panel |
| Press **E** | export this bot as code or a config file |
| Press **S** | save a PNG |
| Press **R** | record a 6 second clip (MP4 or WebM) |
| Move the mouse | the bot looks at your pointer |

The **Controls panel** has four groups of sliders. Changes show live:

- **Feeling**: pick a feeling, think it over, how spiky the body is, how fast
  the colours flow, pointer follow and blinking.
- **Ball and spikes**: ball size, spike size and height, wave length and spin
  speed of the ball's spike band.
- **Shape**: head width and height, neck width, shoulder width.
- **Motion and accents**: how much the spikes move (0 = still) and how many
  particles float around the bot (0 = none).
- **Export** (with the `export` attribute): embed code, download or import a
  config, and a sprite sheet of every feeling.

Preset the demo with a link, for example
`?feeling=angry&controls=open&param-colour-flow=2.1` or `?feeling=delighted&thinking`.

## What you get

- `three` is the only runtime dependency. No UI framework.
- Use it as an element (`<feeling-bot>`) or a function (`createFeelingBot`).
- Title, ← → arrows and the Controls panel are optional parts of the element.
- Save a PNG or record an MP4/WebM clip straight from the page, ready for X.
- Export any bot you design as ready-to-paste HTML, React or JavaScript, a
  JSON config, or a sprite sheet of every feeling.
- TypeScript types included. Configs from strangers are validated before use.

![All ten feelings](https://raw.githubusercontent.com/Colin-Conduit/feeling-bot/main/docs/feelings.png)

## Export a bot for your app

Design a bot on the demo page (pick feelings, move the sliders), then open
**Controls → Export** (or press **E**):

- **Embed code**: copy-paste code for this exact bot, in HTML, React,
  JavaScript or as a JSON config. It carries the feeling, every changed slider
  and any custom feelings.
- **Download config**: `feeling-bot.json`, a small file you can keep with
  your app, check into git or share.
- **Import config**: load a config back to keep editing it.
- **Sprite sheet**: one transparent PNG with every feeling, for docs, design
  tools or games.

A config is plain JSON:

```json
{
  "version": 1,
  "feeling": "warm",
  "thinking": false,
  "params": { "colourFlow": 1.2, "headWidth": 1.2 },
  "feelings": ["calm", "warm", { "id": "sleepy", "name": "Sleepy", "colors": { "base": "#9fb6d8" } }]
}
```

Every field is optional. Leave `feelings` out to keep the built-in ten. Use it
in any of three ways:

```html
<!-- 1. inside the element: no JavaScript needed -->
<feeling-bot style="display:block; width:480px; height:480px">
  <script type="application/json">{ "feeling": "warm", "params": { "colourFlow": 1.2 } }</script>
</feeling-bot>
```

```js
// 2. as options (a config is a valid options object)
import config from './feeling-bot.json';
const bot = createFeelingBot(el, config);

// 3. at any time
bot.applyConfig(config);
const saved = bot.toConfig();
```

Configs are checked before use, so it is safe to load one someone sent you:
unknown keys are dropped, numbers must be finite and are clamped, colours must
be hex, names are plain short text, and an invalid config throws without
changing the bot.

## Embed

As an element (title, arrows and panel are opt-in):

```html
<script type="module">
  import 'feeling-bot';
</script>

<!-- just the bot -->
<feeling-bot feeling="listening" style="width: 480px; height: 480px"></feeling-bot>

<!-- the full demo page -->
<feeling-bot feeling="calm" heading arrows controls="closed" keyboard share
             style="position: fixed; inset: 0"></feeling-bot>
```

| Attribute | Meaning |
| --- | --- |
| `feeling` | feeling id or name |
| `thinking` | show the ball |
| `heading` | show the feeling name as a title (switches to page framing) |
| `arrows` | ← → buttons under the title |
| `controls` | add the Controls panel; `controls="closed"` starts it hidden with a small opener |
| `keyboard` | page-wide shortcuts (see Controls) |
| `share` | Save PNG / Record clip in the panel, and the S and R keys |
| `export` | Embed code, Download/Import config and Sprite sheet in the panel, and the E key |
| `framing` | `page` (head right of centre, room for a title) or `portrait` (centred) |
| `param-*` | any parameter in kebab case, e.g. `param-colour-flow="2.1"` |

The element fires `feelingchange`, `thinkingchange` and `paramchange`, and
exposes the API below as `element.bot`. It also has `toConfig()`,
`importConfig(objectOrTextOrFile)`, `downloadConfig()`, `saveSheet()`,
`openExport(format)`, `savePng()` and `recordClip(seconds)`.

TypeScript types ship with the package.

As a function:

```js
import { createFeelingBot } from 'feeling-bot';

const bot = createFeelingBot(document.querySelector('#stage'), {
  feeling: 'curious',
  params: { colourFlow: 0.6 },
});
bot.on('feeling', (f) => console.log(f.name));
bot.setFeeling('delighted');
bot.setThinking(true);
```

## API

`createFeelingBot(container, options)` puts a canvas in `container` (it fills
the element and follows its size) and returns:

| Member | |
| --- | --- |
| `setFeeling(name \| id \| index)` | blend to a feeling (about 0.75 s) |
| `next()`, `prev()` | step through the list, wrapping |
| `setThinking(bool)`, `toggleThinking()` | morph head ↔ ball (about 1.3 s: the body slides away, then the head spins into the ball; reversible mid-way) |
| `set(param, value)`, `get(param)` | parameters below; also `'feeling'` and `'thinking'` |
| `on(event, fn)` → `off()` | `feeling`, `thinking`, `param`, `layout`, `feelings`, `recording` |
| `addFeeling(def, at?)` | add or replace a feeling (a definition or a built-in id) |
| `toConfig()` | this bot as a config (see Export) |
| `applyConfig(config)` | load a config (object or JSON text); throws without changing anything if it is invalid |
| `sheet({ size, columns, background, ids })` | `Promise<Blob>` PNG sprite sheet, one cell per feeling |
| `snapshot({ background, overlay })` | `Promise<Blob>` PNG of the next frame |
| `record({ seconds, background, overlay })` | `Promise<Blob>` MP4 or WebM clip |
| `setInset(px)` | keep space free on the right (the panel uses this) |
| `timeScale` | slow motion (`0.25`) or fast forward (`2`); settable |
| `paused`, `advance(seconds)` | stop the clock and step it in 1/60 s steps, for frame-exact captures |
| `feeling`, `feelings`, `thinking`, `params`, `layout`, `canvas` | read-only state |
| `destroy()` | stop, free GPU memory, remove the canvas |

Options: `feeling`, `thinking`, `params`, `feelings` (replace the built-in
list), `framing` (`'portrait'` default, or `'page'`), `background` (canvas
colour; transparent by default), `trackWindowPointer` (default `true`),
`reducedMotion` (default: follows `prefers-reduced-motion`; turns off pointer
follow, idle sway, jelly and the morph spin), `timeScale` (default `1`).

Parameters (the Controls panel):

| Key | Label | Default | Range |
| --- | --- | --- | --- |
| `bodySpikes` | Body spikes | 0.85× | 0–2 |
| `colourFlow` | Colour flow | 0.2× | 0–3 |
| `followPointer` | Follow pointer | on | |
| `blink` | Blink | on | |
| `ballSize` | Ball size | 0.7× | 0.4–3 |
| `spikeSize` | Spike size | 1.3× | 0–6 |
| `spikeHeight` | Spike height | 1× | 0–2.5 |
| `waveLength` | Wave length | 0.6 | 0–1.5 |
| `spins` | Spins | 1 | 0–4 |
| `headWidth` | Head width | 1.09× | 0.5–1.6 |
| `headHeight` | Head height | 1× | 0.5–1.5 |
| `neckWidth` | Neck width | 1× | 0.5–1.8 |
| `shoulderWidth` | Shoulder width | 1× | 0.5–1.5 |
| `spikeMotion` | Spike motion | 1× | 0–2 |
| `accents` | Accents | 1× | 0–2 |

## Add a feeling

A feeling only lists what differs from `BASE_FEELING` in `src/feelings.js`.
Units are head units: the head is 2 tall.

```js
bot.addFeeling({
  id: 'sleepy',
  name: 'Sleepy',
  colors: {
    base: '#9fb6d8',
    layers: [
      { color: '#c8b6e8', threshold: 0.4 },
      { color: '#e8d9b0', threshold: 0.6, bias: [0, -0.4, 0] },
      { color: '#7f95c4', threshold: 0.5 },
      { color: '#dfe6f5', threshold: 0.8, bias: [0, 1.2, 0] }, // crown
    ],
    dots: 0.2,
  },
  eyes: { width: 0.14, height: 0.08, lid: 0.1 },
  spikes: { fuzz: 0.015, motion: { wave: 0.2, pulse: 0.05, speed: 0.4 } },
  accents: { color: '#9fb6d8', fall: 0.4 },
  pose: { pitch: 0.2, lift: -0.1, sway: 0.05, swaySpeed: 0.2 },
});
bot.setFeeling('sleepy');
```

- `colors`: a base colour, four noise fields painted in order (a field shows
  where `noise + dot(bias, position) > threshold`; put a crown last), one wavy
  `band`, plus `saturation`, `wash`, `dots` (bump brightness) and `shade`.
- `eyes`: size, spacing, `tilt`, top `lid` and `lidSlope` (negative = angry),
  bottom `lower` and `lowerSlope`, `smile` (crescent), `left`/`right` size, gaze
  and `glow`.
- `spikes`: `fuzz` on the whole outline, plus `crown`, `jaw`, `neck` and
  `shoulders` regions (`length`, `density`, `thickness`), and `ball` for the
  ball form, and `beads` (0–1) for the round lobes under the chin (Deflated).
- `spikes.motion`: `wave` (spikes sway like grass), `pulse` (they breathe
  longer and shorter), `bristle` (quick twitches) and `speed`.
- `pose`: `roll`, `pitch`, `yaw`, `lift`, `sway`, `wobble`, `bounce`, `tremble`.
- `accents`: particles around the bot. Two colours (`color`, `color2`), a
  0–1 amount for each kind (`orbit`, `sparkle`, `rings`, `rise`, `fall`,
  `burst`, `halo`), plus `size` and `speed`.

## Security and CSP

Configs are validated before use (see Export). The library makes no network
requests. Under a Content-Security-Policy it needs `style-src 'unsafe-inline'`
(the element styles its shadow root) and `font-src data:` (the title font is
inlined in `dist/lib`). See [SECURITY.md](SECURITY.md).

If the browser takes the GPU away (background tab, too many WebGL contexts),
the bot stops drawing, fires `contextlost` with `true`, and carries on when
the GPU comes back.

## How it is drawn

One shared set of uniforms drives the meshes. The head is a sphere whose
vertices are moved on the GPU from an egg shape to a ball (with a jelly wobble
in between). About 4,000 head and 13,000 body bumps are instanced cones that sit
on the same surface: seen head-on they read as the dot grid, at the silhouette
they are the fuzz, and some grow into crowns, jaw spikes or the ball's spinning
band. Colour is smooth gradient noise in object space, so it flows over the body
without sliding when the head turns. The eyes are signed-distance shapes
painted onto the face, with a soft glow.

## Credits

The look is inspired by a bot UI seen in a demo clip shared on X. This is an
independent implementation written from scratch; no code or assets were copied.

## Licence

MIT. The bundled title font is Bagel Fat One (SIL Open Font License 1.1).
