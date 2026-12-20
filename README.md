# Feeling Bot

An animated WebGL bot with 26 feelings. Drop it into any web page or app,
pick a feeling, and it changes colour, face, pose and spikes to match. Press
space and its head shrinks into a spiky jelly ball while it "thinks".

![Feeling Bot changing feelings from the keyboard, the gallery and the command palette, turning into the ball and back, switching themes, having a feeling redesigned, and reacting to a typed message](docs/demo.gif)

**[Live demo](https://colin-conduit.github.io/feeling-bot/)** ·
[Launch video (MP4, 33 s)](docs/launch.mp4) ·
[Demo video (MP4, 34 s)](docs/demo.mp4) ·
`npm install feeling-bot three`

The feelings: **Calm, Warm, Listening, Curious, Thinking, Unsure, Delighted,
Startled, Angry, Deflated**, then sixteen more: **Sleepy, Sad, Excited, Loving,
Proud, Shy, Confused, Bored, Anxious, Focused, Playful, Sick, Grateful,
Mischievous, Embarrassed, Determined.** Each one has its own colours, eyes, pose,
moving spikes and particles (a halo, rising embers, sound rings, orbiting sparks and
more). Every feeling is plain data, so you can add your own.

Keys 1 to 0 pick the first ten. Reach the rest with the arrow keys, the
gallery (G) or the command palette (K).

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

On the demo page (or any `<feeling-bot keyboard>`). The keys need the
`keyboard` attribute. A key with a name in brackets also needs that attribute
(`export`, `share`) or that feature (see The all-in-one UI).

| Do this | What happens |
| --- | --- |
| Press **1** to **9**, **0** | jump to Calm … Deflated (the first ten) |
| Press **←** / **→**, or click the arrows under the name | previous / next feeling |
| Press **Space** | think it over: the head turns into the ball, press again to come back |
| Press **C**, or click **Controls** (top right) | open or close the Controls panel |
| Press **E** (`export`) | export this bot as code or a config file |
| Press **S** (`share`) | save a PNG |
| Press **R** (`share`) | record a 6 second clip (MP4 or WebM) |
| Press **G** (`gallery`) | open the feeling gallery |
| Press **X** (`gallery`) | surprise me: a random feeling |
| Press **D** (`editor`) | design this feeling |
| Press **A** (`assistant`) | type a message for the bot to react to |
| Press **P** (`assistant`) | play or stop the feeling tour |
| Press **M** (`audio`) | microphone on or off |
| Press **T** (`theme`) | switch theme |
| Press **L** (`share` feature) | copy a link to this exact bot |
| Press **K** or **/** (`palette`) | search every action |
| Press **?** (`palette`) | keyboard shortcuts |
| Press **F** (`dock`) | full screen |
| Press **H** (`dock`) | hide or show all the UI (zen mode) |
| Press **Esc** | close the open dialog, palette, gallery or menu, and leave zen mode |
| Move the mouse | the bot looks at your pointer |

The **Controls panel** is a list of collapsible groups. Changes show live:

- **Feeling**: pick a feeling, think it over, how spiky the body is, how fast
  the colours flow, pointer follow and blinking.
- **Ball and spikes**: ball size, spike size and height, wave length and spin
  speed of the ball's spike band.
- **Shape**: head width and height, neck width, shoulder width.
- **Motion and accents**: how much the spikes move (0 = still) and how many
  particles float around the bot (0 = none).
- **Export** (with the `export` attribute): embed code, download or import a
  config, and a sprite sheet of every feeling.

The features add their own sections at the end of the panel (Appearance,
Sound, Share this bot, Assistant, Design this feeling). Each one folds away.

Preset the demo with a link, for example
`?feeling=angry&controls=open&param-colour-flow=2.1` or `?feeling=delighted&thinking`.
The demo also takes `?zen` (hide the UI), `?theme=dark` and `?fresh` (ignore the
saved session). A `#fb=` link always wins over the saved session.

## The all-in-one UI

`<feeling-bot aio>` switches on every optional feature below. Or pick some
with a list, for example `<feeling-bot features="gallery dock palette">`.
With neither attribute the bot looks and behaves as it always did. Each feature adds its
own part of the Controls panel, its keys and its commands. The palette (K)
lists them all.

| Name | What it adds | Keys |
| --- | --- | --- |
| `theme` | Appearance group: Auto, Light, Dark, Midnight, Paper and a tint switch. Saves your choice. | **T** |
| `gallery` | A grid of every feeling with search, filters, favourites and recents. Hover or arrow keys preview. | **G**, **X** (random) |
| `editor` | Design this feeling: live sliders for eyes, spikes and colours. Your own feelings are saved in the browser. | **D** |
| `assistant` | Assistant group: states, a message box the bot reacts to, a feeling tour, a sample chat turn and idle life. Also sets `el.behaviors`. | **A**, **P** |
| `audio` | Sound group: the microphone drives the bot, an audio file player and sound effects. Also sets `el.audio`. | **M** |
| `share` | Share this bot: copy link, copy image, PNG sizes, clip length, a "what changed" summary and a reset. | **L**, **S**, **R** |
| `dock` | A floating toolbar at the bottom that lists the commands, and zen mode that hides the UI. | **F**, **H** |
| `palette` | The command palette of every action, and the keyboard shortcut list. | **K** or **/**, **?** |

`aio` also turns on the `share` and `export` attributes, so **S**, **R** and
**E** work too. It does not turn on `keyboard`: add that for any key to work.

## Themes

`theme="light|dark|auto|midnight|paper"` picks the colours of the page and its panels:

| Value | Look |
| --- | --- |
| `auto` | dark when the system prefers dark, light otherwise |
| `light` | white page, dark ink |
| `dark` | near-black page, light ink |
| `midnight` | deep navy with a soft blue glow |
| `paper` | warm off-white with brown ink |

The attribute works on its own, with CSS only. The `theme` feature
(`features="theme"` or `aio`) adds the Appearance group, a command per theme
and the **T** key, makes the accent colour follow the feeling, and saves your
choice in the browser. The attribute still wins over the saved choice.

The colours are CSS custom properties (tokens). Override them in your page
CSS, on the element:

```css
feeling-bot {
  --fb-page: #fdf6ec;   /* background */
  --fb-ink: #2b2218;    /* title and main text */
  --fb-radius: 6px;
}
```

With the `theme` feature on, it sets `--fb-accent`, `--fb-accent-2` and
`--fb-tint` inline, so those three win over your page CSS.

| Token | What it colours |
| --- | --- |
| `--fb-page` | the page behind the bot, and the background of PNGs and clips (keep it a plain colour) |
| `--fb-ink` | the title and main text (keep it a plain colour) |
| `--fb-text` | text in panels and menus |
| `--fb-muted` | labels, hints and values |
| `--fb-surface` | panels, menus and dialogs |
| `--fb-surface-2` | hover, wells and tab strips |
| `--fb-border` | edges of panels, controls and dialogs |
| `--fb-strong` | filled controls: a switch that is on, the slider fill, the toast |
| `--fb-on-strong` | text on `--fb-strong` |
| `--fb-accent` | the feeling's colour: it follows the feeling (`theme` feature) |
| `--fb-accent-2` | the feeling's second colour (`theme` feature) |
| `--fb-tint` | 0 to 1: how much the feeling tints the page (the Tint switch) |
| `--fb-focus` | keyboard focus ring |
| `--fb-glow` | soft light behind the bot (Midnight uses it) |
| `--fb-backdrop` | the dimmed layer behind dialogs and the gallery |
| `--fb-radius` | corner radius of panels |
| `--fb-shadow`, `--fb-shadow-sm`, `--fb-shadow-lg` | shadows of panels, controls and dialogs |
| `--fb-hover`, `--fb-track`, `--fb-knob`, `--fb-thumb-border` | menu hover, empty slider track and switch off, switch knob, slider outline |

## As an assistant's face

`attachBehaviors` gives any bot states, speech and scripts. The `assistant`
feature does this for you and puts the controller on `el.behaviors`.

```js
import { attachBehaviors, feelingFromText } from 'feeling-bot';

const face = attachBehaviors(bot);                  // or el.behaviors with the assistant feature
face.setState('thinking');                          // idle, listening, thinking, speaking, success, error, confused, alert
await face.react('delighted', { seconds: 1.5 });    // show a feeling briefly, then go back
await face.say('Here is what I found. I hope it helps!'); // picks a feeling from the words, pulses energy like speech
await face.play([
  { state: 'listening', seconds: 2 },
  { feeling: 'thinking', seconds: 1 },
  { say: 'Sure, one moment.' },
  { state: 'success' },
]);
face.tour({ seconds: 2 });                          // every feeling in turn, until face.stop()
face.idle({ after: 20, every: 8 });                 // drift to another feeling when quiet; idle(false) turns it off
```

Timed states (`success`, `error`, `alert`) go back to idle by themselves.

`feelingFromText` reads a feeling out of text with a small word list. It works
offline, and it looks at words, phrases, emoji and punctuation, with simple
negation ("not happy" is not delighted):

```js
const read = feelingFromText("I'm so happy, thanks!", { ids: bot.feelings });
read.id;       // 'delighted'
read.matches;  // the words that counted
```

`bot.setEnergy(level)` sets a 0 to 1 level from outside: a microphone, speech
or typing. The bot eases towards the level you set, so set it back to 0 when
you are done. `bot.energy` reads it back.

```js
bot.setEnergy(0.6);
bot.energy;     // 0.6
bot.setEnergy(0);
```

## Sound

All sound is opt-in. Nothing listens, plays or makes a noise until your code or
a user turns it on.

- `listenToMicrophone(bot, options)` asks for the microphone and drives
  `bot.setEnergy()` from its level. It needs a secure page (https or localhost).
  Call `stop()` on the result to stop it and release the microphone.
- `listen(bot, source, options)` drives the energy from a `MediaStream`, an
  `<audio>` or `<video>` element, or an `AudioNode`. With a media element the
  sound still plays through the speakers. `stop()` ends it.
- `createSounds(bot, { volume })` makes small synthesised sound effects with no
  files: `chime`, `whoosh`, `whoosh-off`, `pop`, `tick`, `success` and `error`.
  Set `enabled = true` to hear a chime on each feeling change and a whoosh when
  the bot thinks. `chimeFor(id)` gives the notes of a feeling's chime.
- `rms` and `createLevelMeter` turn samples into a calm 0 to 1 level, if you
  want your own source.

```js
import { listenToMicrophone, createSounds } from 'feeling-bot';

const mic = await listenToMicrophone(bot);   // only after a user action
// ... later
mic.stop();                                  // stops and releases the microphone

const sounds = createSounds(bot, { volume: 0.2 });
sounds.enabled = true;
```

The `audio` feature does the same with buttons: a microphone switch (**M**), a
sound effects switch, a player for an audio file you choose, and a sensitivity slider.

Nothing is recorded or sent. The level is worked out in the browser and then
thrown away, and the sounds are made with the Web Audio API.

## Share links

The Share this bot group (the `share` feature, or **L**) copies a link to this
exact bot. The link holds the whole config in the URL fragment, for example
`https://your-site.example/page#fb=…`. Anyone who opens it gets the same
feeling, Controls values and custom feelings. The share feature loads a `#fb=`
link when the page opens, and the link is checked the same way as a config file.
The fragment is never sent to a server. A bot too big for a link gets a message
that suggests **Download config** instead.

The same links from code:

```js
import { configToUrl, configFromHash } from 'feeling-bot';

const link = configToUrl(bot.toConfig(), location.href);   // throws when too big for a link
const config = configFromHash(location.hash);              // null when there is no #fb=
if (config) bot.applyConfig(config);
```

`diffConfig(a, b)` lists what differs between two configs (feeling, thinking,
params, and feelings added, removed or changed).

The export dialog (**E**, or the Export group) makes ready-to-paste code in nine
formats. You can also ask for one in code:

| Format | Output |
| --- | --- |
| `html` | a `<script>` and a `<feeling-bot>` with the config inside |
| `react` | a React component |
| `js` | JavaScript for `createFeelingBot` |
| `json` | the config file |
| `vue` | a Vue single-file component |
| `svelte` | a Svelte component |
| `iframe` | a full HTML page, for an iframe |
| `web-component` | attributes only (it falls back to `html` when there are custom feelings) |
| `ts` | TypeScript with a `mountFeelingBot(container, overrides)` function |

```js
import { embedCode, EMBED_FORMATS } from 'feeling-bot';

const vue = embedCode({ feeling: 'warm' }, 'vue', { size: 320 });
```

## What you get

- `three` is the only runtime dependency. No UI framework.
- Use it as an element (`<feeling-bot>`) or a function (`createFeelingBot`).
- Title, ← → arrows and the Controls panel are optional parts of the element.
- Save a PNG or record an MP4/WebM clip straight from the page, ready for X.
- Export any bot you design as ready-to-paste code (nine formats), a JSON
  config, or a sprite sheet of every feeling.
- An optional all-in-one UI (`aio`): a gallery, a feeling editor, assistant
  tools, sound, share links, themes and a command palette. Each one is optional.
- TypeScript types included. Configs from strangers are validated before use.

![All 26 feelings, each with its name: the original ten, then Sleepy to Determined](docs/feelings.png)

## Export a bot for your app

Design a bot on the demo page (pick feelings, move the sliders), then open
**Controls → Export** (or press **E**):

- **Embed code**: copy-paste code for this exact bot, in any of the formats
  above. It carries the feeling, every changed slider and any custom feelings.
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
  "feelings": ["calm", "warm", { "id": "dreamy", "name": "Dreamy", "colors": { "base": "#9fb6d8" } }]
}
```

Every field is optional. Leave `feelings` out to keep all 26 built-in feelings.
Use it in any of three ways:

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
<feeling-bot feeling="calm" heading arrows controls="closed" keyboard share export aio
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
| `share` | Save PNG and Record clip in the panel, and the S and R keys |
| `export` | Embed code, Download/Import config and Sprite sheet in the panel, and the E key |
| `zen` | hide all the UI (needs the `dock` feature); press H to toggle |
| `framing` | `page` (head right of centre, room for a title) or `portrait` (centred) |
| `param-*` | any parameter in kebab case, e.g. `param-colour-flow="2.1"` |
| `theme` | `light`, `dark`, `auto`, `midnight` or `paper` (see Themes) |
| `aio`, `features` | optional features (see The all-in-one UI) |

The element fires `feelingchange`, `thinkingchange` and `paramchange`, and
exposes the API below as `element.bot`. It also has `toConfig()`,
`importConfig(objectOrTextOrFile)`, `downloadConfig()`, `saveSheet()`,
`openExport(format)`, `savePng()` and `recordClip(seconds)`.

Three more properties come with features:

- `el.commands`: the command registry (`createCommands`). Null until connected.
- `el.behaviors`: the assistant controller. Present while `assistant` is on.
- `el.audio`: `listen`, `listenToMicrophone` and `sounds`. Present while `audio` is on.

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
| `on(event, fn)` → `off()` | `feeling`, `thinking`, `param`, `layout`, `feelings`, `recording`, `contextlost` |
| `addFeeling(def, at?)` | add or replace a feeling (a definition or a built-in id) |
| `removeFeeling(name \| id \| index)` | remove a feeling; the last one cannot be removed |
| `feelingDef(name \| id \| index?)` | the full definition of a feeling (every field, hex colours), as you would pass to `addFeeling`. Defaults to the current feeling. `null` if missing |
| `setEnergy(level)` | a 0 to 1 level from outside (a microphone, speech); the bot eases towards it. Set 0 to settle |
| `energy` | read: the level last set with `setEnergy` |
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

The quickest way needs no code: open the designer (**D**, the `editor` feature),
press **New feeling**, tune it, then **Copy JSON** or **Download config**. In code:

A feeling only lists what differs from `BASE_FEELING` in `src/feelings.js`.
Units are head units: the head is 2 tall.

```js
bot.addFeeling({
  id: 'dreamy',
  name: 'Dreamy',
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
bot.setFeeling('dreamy');
bot.removeFeeling('dreamy');   // takes it out again
```

`bot.feelingDef('calm')` gives you the full definition of any feeling, to copy from.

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

Configs, pasted JSON and `#fb=` links all go through the same checks (see
Export). The library makes no network requests.

The microphone is only used after the user turns it on: the **M** key, or the
Sound group. Your own code calls `listenToMicrophone` when you choose to.

Saved data stays in the browser's `localStorage`, under keys that start with
`feeling-bot:`. Nothing else is saved, and a storage failure only loses the
setting:

| Key | What it holds |
| --- | --- |
| `feeling-bot:theme`, `feeling-bot:tint` | the theme and the tint switch |
| `feeling-bot:favourites`, `feeling-bot:recent` | gallery favourites and recent feelings |
| `feeling-bot:custom-feelings` | feelings made in the editor |
| `feeling-bot:palette-recent` | the last commands run from the palette |
| `feeling-bot:clip-seconds` | the clip length |
| `feeling-bot:sounds`, `feeling-bot:volume`, `feeling-bot:gain` | sound effects on or off, their volume, and the microphone gain |
| `feeling-bot:session` | the demo page only: the last bot, restored on reload |

Under a Content-Security-Policy it needs `style-src 'unsafe-inline'`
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

The look is inspired by the bot UI [@alanomrv shared on X](https://x.com/alanomrv/status/2130294575193641092).
This is an independent implementation written from scratch from that clip; no
code or assets were copied.

## Licence

MIT. The bundled title font is Bagel Fat One (SIL Open Font License 1.1).
