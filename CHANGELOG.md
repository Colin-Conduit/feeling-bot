# Changelog

## Unreleased

- 16 more feelings, after the original ten: Sleepy, Sad, Excited, Loving,
  Proud, Shy, Confused, Bored, Anxious, Focused, Playful, Sick, Grateful,
  Mischievous, Embarrassed and Determined. Keys 1 to 0 still pick the first
  ten. A config without `feelings` now means all 26.
- An optional all-in-one UI: `<feeling-bot aio>`, or pick parts with
  `features="gallery dock"`. Without either, the element is unchanged.
  - Gallery (G): every feeling in a searchable grid, with live preview,
    favourites and recents.
  - Designer (D): edit or create a feeling with sliders, colour pickers, eye
    presets, palette shuffle and undo.
  - Assistant (A, P): states for a chat assistant, a message box the bot
    reacts to, a tour and idle life.
  - Sound (M): the bot moves with the microphone or an audio file, and
    optional synthesised sound effects. All opt-in.
  - Share (L): links that hold the whole bot (`#fb=`), copy as image, PNG
    size presets and clip lengths.
  - Dock, command palette (K or /), shortcut list (?), full screen (F) and
    zen mode (H).
- Themes: `theme="light|dark|auto|midnight|paper"`, built on `--fb-*` CSS
  tokens you can override.
- New API: `attachBehaviors`, `feelingFromText`, `listen`,
  `listenToMicrophone`, `createSounds`, `configToUrl`, `configFromHash`,
  `diffConfig`, `createCommands`, and on the bot `setEnergy`, `feelingDef`
  and `removeFeeling`.
- Five more embed formats: Vue, Svelte, iframe, attributes only and TypeScript.
- The Controls panel groups now fold; only the first starts open.
- Long feeling names shrink to fit the page.

## 0.1.0

First release.

- Ten feelings: Calm, Warm, Listening, Curious, Thinking, Unsure, Delighted,
  Startled, Angry and Deflated.
- Living spikes: every feeling's spikes sway, breathe or bristle in its own
  way (`spikes.motion`, and the Spike motion slider).
- Accents: particles around the bot for each feeling, such as Calm's halo,
  Listening's sound rings, Thinking's orbiting sparks and Angry's embers
  (`accents`, and the Accents slider).
- Head ↔ ball morph: the body slides away and the head spins into the ball;
  coming back, the body draws itself in from the chin down.
- `<feeling-bot>` element and `createFeelingBot()` function, with an optional
  title, arrows and Controls panel.
- Export: embed code (HTML, React, JavaScript), JSON configs (download, import,
  inline `<script type="application/json">`), sprite sheets, PNG snapshots and
  MP4/WebM clips.
- TypeScript types.
- README with a demo GIF and video, quick start and a controls guide.
