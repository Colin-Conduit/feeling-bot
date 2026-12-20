// The feeling designer: tune the current feeling, or make a new one, with live
// sliders inside the Controls panel. Every edit goes through bot.addFeeling()
// (same id replaces the feeling in place), so the bot validates and clamps it.
import { BASE_FEELING, FEELINGS, cleanId, cleanText, mergeDeep } from '../../feelings.js';
import { h } from '../dom.js';

export const name = 'editor';

// Slider ranges. These mirror the LIMITS table in feelings.js (which is not
// exported), so a slider can never ask for something addFeeling would clamp.
// [label, path, min, max, step]
const EYES = [
  ['Eye width', 'eyes.width', 0.01, 0.5, 0.005],
  ['Eye height', 'eyes.height', 0.01, 0.5, 0.005],
  ['Eye spacing', 'eyes.x', 0, 0.8, 0.005],
  ['Eye level', 'eyes.y', -0.8, 0.8, 0.005],
  ['Eye tilt', 'eyes.tilt', -1.6, 1.6, 0.01],
  ['Top lid', 'eyes.lid', -3, 3, 0.01],
  ['Lid slant', 'eyes.lidSlope', -3, 3, 0.01],
  ['Bottom lid', 'eyes.lower', -3, 3, 0.01],
  ['Bottom lid slant', 'eyes.lowerSlope', -3, 3, 0.01],
  ['Smile crescent', 'eyes.smile', 0, 1, 0.01],
  ['Left eye size', 'eyes.left', 0, 2, 0.01],
  ['Right eye size', 'eyes.right', 0, 2, 0.01],
  ['Look left / right', 'eyes.gazeX', -0.5, 0.5, 0.005],
  ['Look up / down', 'eyes.gazeY', -0.5, 0.5, 0.005],
  ['Glow', 'eyes.glow', 0, 2, 0.01],
];
const SPIKES = [
  ['Fine fuzz', 'spikes.fuzz', 0, 0.3, 0.001],
  ['Fuzz variation', 'spikes.jitter', 0, 1, 0.01],
  ['Ball spikiness', 'spikes.ball', 0, 2, 0.01],
  ['Chin beads', 'spikes.beads', 0, 1, 0.01],
  ['Crown', null],
  ['Length', 'spikes.crown.length', 0, 1.5, 0.01],
  ['Density', 'spikes.crown.density', 0, 1, 0.01],
  ['Thickness', 'spikes.crown.thickness', 0, 6, 0.05],
  ['Spread', 'spikes.crown.spread', 0, 1.5, 0.01],
  ['Lean', 'spikes.crown.lean', -2, 2, 0.01],
  ['Jaw', null],
  ['Length', 'spikes.jaw.length', 0, 1.5, 0.01],
  ['Density', 'spikes.jaw.density', 0, 1, 0.01],
  ['Thickness', 'spikes.jaw.thickness', 0, 6, 0.05],
  ['Lean', 'spikes.jaw.lean', -2, 2, 0.01],
  ['Neck', null],
  ['Length', 'spikes.neck.length', 0, 1.5, 0.01],
  ['Density', 'spikes.neck.density', 0, 1, 0.01],
  ['Thickness', 'spikes.neck.thickness', 0, 6, 0.05],
  ['Shoulders', null],
  ['Length', 'spikes.shoulders.length', 0, 1.5, 0.01],
  ['Density', 'spikes.shoulders.density', 0, 1, 0.01],
  ['Thickness', 'spikes.shoulders.thickness', 0, 6, 0.05],
];
const MOTION = [
  ['Wave (like a breeze)', 'spikes.motion.wave', 0, 1.5, 0.01],
  ['Pulse (breathing)', 'spikes.motion.pulse', 0, 0.6, 0.005],
  ['Bristle (twitch)', 'spikes.motion.bristle', 0, 1, 0.01],
  ['Tempo', 'spikes.motion.speed', 0, 4, 0.05],
  ['Flicker', 'spikes.flicker', 0, 1, 0.01],
];
const ACCENTS = [
  ['Orbiting dots', 'accents.orbit', 0, 1, 0.01],
  ['Sparkles', 'accents.sparkle', 0, 1, 0.01],
  ['Sound rings', 'accents.rings', 0, 1, 0.01],
  ['Rising motes', 'accents.rise', 0, 1, 0.01],
  ['Falling drops', 'accents.fall', 0, 1, 0.01],
  ['Bursts', 'accents.burst', 0, 1, 0.01],
  ['Halo', 'accents.halo', 0, 1, 0.01],
  ['Size', 'accents.size', 0.3, 3, 0.01],
  ['Speed', 'accents.speed', 0, 4, 0.05],
];
const POSE = [
  ['Head tilt', 'pose.roll', -1.6, 1.6, 0.01],
  ['Nod', 'pose.pitch', -1.6, 1.6, 0.01],
  ['Turn', 'pose.yaw', -1.6, 1.6, 0.01],
  ['Height', 'pose.lift', -1, 1, 0.01],
  ['Idle drift', 'pose.sway', 0, 0.5, 0.005],
  ['Drift speed', 'pose.swaySpeed', 0, 5, 0.05],
  ['Wobble', 'pose.wobble', 0, 0.5, 0.005],
  ['Bounce', 'pose.bounce', 0, 0.5, 0.005],
  ['Tremble', 'pose.tremble', 0, 0.05, 0.001],
];
const COLOUR_SLIDERS = [
  ['Saturation', 'colors.saturation', 0, 3, 0.01],
  ['Wash (towards white)', 'colors.wash', 0, 1, 0.01],
  ['Bump shine', 'colors.dots', 0, 1, 0.01],
  ['Shade', 'colors.shade', 0, 1, 0.01],
];
const BAND_SLIDERS = [
  ['Amount', 'colors.band.amount', 0, 1, 0.01],
  ['Height', 'colors.band.level', -3, 3, 0.01],
  ['Width', 'colors.band.width', 0.01, 2, 0.01],
];
// Layer "Amount" is the threshold turned upside down: a lower threshold shows
// more of the colour. 2.5 .. -0.5 covers every built-in feeling.
const T_HI = 2.5;
const T_SPAN = 3;
const amountOf = (t) => Math.min(1, Math.max(0, (T_HI - t) / T_SPAN));
const thresholdOf = (a) => T_HI - a * T_SPAN;

// Eye presets set these fields together, so one never inherits the last one.
const EYE_NEUTRAL = { tilt: 0, lid: 2, lidSlope: 0, lower: -2, lowerSlope: 0, smile: 0, left: 1, right: 1, gazeX: 0, gazeY: 0 };
const EYE_PRESETS = [
  ['Round', { width: 0.14, height: 0.14 }],
  ['Wide', { width: 0.2, height: 0.25 }],
  ['Sleepy', { width: 0.14, height: 0.12, lid: 0.15 }],
  ['Happy', { width: 0.18, height: 0.165, lower: 0.02, lowerSlope: -0.35, smile: 0.4, tilt: 0.08 }],
  ['Angry', { width: 0.2, height: 0.165, lid: 0.1, lidSlope: -0.75, lower: -0.85 }],
  ['Sad', { width: 0.16, height: 0.15, lid: 0.3, lidSlope: 0.5, tilt: -0.12 }],
  ['Wink', { width: 0.15, height: 0.15, left: 1.1, right: 0.12 }],
  ['Suspicious', { width: 0.14, height: 0.12, lid: 0.35, lidSlope: 0.1, left: 0.9, right: 1.1, gazeX: 0.1 }],
];

const TABS = [
  ['colours', 'Colours'],
  ['eyes', 'Eyes'],
  ['spikes', 'Spikes'],
  ['motion', 'Motion'],
  ['accents', 'Accents'],
  ['pose', 'Pose'],
];
const HISTORY = 50;
const BUILT_IN = new Set(FEELINGS.map((f) => f.id));

// --- small helpers (pure) -------------------------------------------------------
const clone = (v) => JSON.parse(JSON.stringify(v));
const getAt = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setAt(o, path, v) {
  const ks = path.split('.');
  const last = ks.pop();
  const parent = ks.reduce((a, k) => a[k], o);
  parent[last] = v;
}
const decimals = (step) => (step < 0.01 ? 3 : step < 0.1 ? 2 : 1);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** <input type=color> only accepts #rrggbb. */
function hex7(v) {
  let s = String(v || '').trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return /^#[0-9a-f]{6}$/.test(s) ? s : '#888888';
}

function hexToHsl(hex) {
  const n = parseInt(hex7(hex).slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  let hue = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (mx === r) hue = ((g - b) / d + 6) % 6;
    else if (mx === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
  }
  return [hue, s * 100, l * 100];
}

function hslToHex(hue, s, l) {
  const k = (n) => (n + (((hue % 360) + 360) % 360) / 30) % 12;
  const a = (Math.min(100, Math.max(0, s)) / 100) * Math.min(Math.max(l, 0), 100 - Math.max(l, 0)) / 100;
  const f = (n) => Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((x) => Math.min(255, Math.max(0, x)).toString(16).padStart(2, '0')).join('')}`;
}

/** A harmonious palette from one colour: analogous layers, a complementary band. */
function paletteFrom(base) {
  const [hue, s0, l0] = hexToHsl(base);
  const s = Math.max(35, Math.min(85, s0 || 60));
  const l = Math.max(48, Math.min(72, l0));
  return {
    base: hex7(base),
    layers: [hslToHex(hue + 32, s, l + 4), hslToHex(hue - 34, s, l - 4), hslToHex(hue + 150, s - 8, l + 6), hslToHex(hue + 68, s - 12, l + 8)],
    band: hslToHex(hue + 180, s + 8, l - 2),
    accent: hslToHex(hue + 18, Math.min(95, s + 15), Math.max(45, l - 8)),
    accent2: hslToHex(hue + 170, s, l),
  };
}

function randomPalette(rand = Math.random) {
  const hue = rand() * 360;
  return paletteFrom(hslToHex(hue, 55 + rand() * 25, 55 + rand() * 12));
}

function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (isObj(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]));
  return typeof v === 'string' && v[0] === '#' ? v.toLowerCase() : v;
}
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** Only the fields that differ from BASE_FEELING (plus id and name). */
function minimal(def) {
  const diff = (base, v) => {
    if (Array.isArray(base) && Array.isArray(v)) {
      if (isObj(base[0])) {
        const items = base.map((b, i) => diff(b, v[i]) ?? {});
        return items.every((x) => !Object.keys(x).length) ? undefined : items;
      }
      return same(base, v) ? undefined : v;
    }
    if (isObj(base) && isObj(v)) {
      const out = {};
      for (const k of Object.keys(base)) {
        const d = diff(base[k], v[k]);
        if (d !== undefined) out[k] = d;
      }
      return Object.keys(out).length ? out : undefined;
    }
    return same(base, v) ? undefined : v;
  };
  const out = { id: def.id, name: def.name };
  for (const k of ['colors', 'eyes', 'spikes', 'accents', 'pose']) {
    const d = diff(BASE_FEELING[k], def[k]);
    if (d !== undefined) out[k] = d;
  }
  return out;
}

function uniqueId(list, want) {
  const root = cleanId(want).replace(/-\d+$/, '') || 'feeling';
  const taken = new Set(list.map((f) => f.id));
  if (!taken.has(root) && !/-\d+$/.test(cleanId(want))) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

function applyPalette(def, p) {
  def.colors.base = p.base;
  p.layers.forEach((c, i) => {
    def.colors.layers[i].color = c;
  });
  def.colors.band.color = p.band;
  def.accents.color = p.accent;
  def.accents.color2 = p.accent2;
}

// --- styles ---------------------------------------------------------------------
export const css = `
.editor { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.editor-name { width: 100%; box-sizing: border-box; border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface);
  color: var(--fb-text); font: inherit; font-size: 15px; padding: 8px 10px; }
.editor-meta { font-size: 12px; color: var(--fb-muted); margin: -2px 0 0; }
.editor-btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.editor-btns button, .editor-mini button, .editor-chips button, .editor-form button { border: 1px solid var(--fb-border); border-radius: 8px;
  background: var(--fb-surface); color: var(--fb-text); font: inherit; font-size: 12px; padding: 7px 2px; cursor: pointer; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.editor-btns button:hover, .editor-mini button:hover, .editor-chips button:hover, .editor-form button:hover { background: var(--fb-surface-2); }
.editor-btns button:disabled, .editor-mini button:disabled { opacity: .45; cursor: default; }
.editor-mini { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.editor-mini button[hidden] { display: none; }
.editor-mini .editor-danger[data-armed] { background: var(--fb-strong); color: var(--fb-on-strong); border-color: var(--fb-strong); }
.editor-form { display: flex; flex-direction: column; gap: 6px; }
.editor-form[hidden] { display: none; }
.editor-form .editor-form-row { display: flex; gap: 6px; }
.editor-form input, .editor-form textarea { flex: 1; min-width: 0; box-sizing: border-box; border: 1px solid var(--fb-border); border-radius: 8px;
  background: var(--fb-surface); color: var(--fb-text); font: inherit; font-size: 13px; padding: 7px 9px; }
.editor-form textarea { min-height: 96px; resize: vertical; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.editor-form .editor-form-row button { flex: none; padding: 7px 12px; }
.editor-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; background: var(--fb-surface-2); border-radius: 10px; padding: 3px; }
.editor-tabs button { border: 0; background: none; color: var(--fb-muted); border-radius: 8px; padding: 6px 2px; font: inherit; font-size: 12.5px; cursor: pointer; }
.editor-tabs button[aria-selected="true"] { background: var(--fb-surface); color: var(--fb-text); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.editor button:focus-visible, .editor input:focus-visible, .editor textarea:focus-visible, .editor-tabs button:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 1px; }
.editor-pane[hidden] { display: none; }
.editor-pane .slider { padding: 5px 0 1px; }
.editor-pane .slider label { font-size: 13.5px; color: var(--fb-text); }
.editor-pane .slider .val { color: var(--fb-muted); font-size: 12.5px; }
.editor-pane input[type=range] { margin-top: 6px; }
.editor-h { font-size: 12px; text-transform: uppercase; letter-spacing: .03em; color: var(--fb-muted); margin: 14px 0 2px; padding-top: 10px; border-top: 1px solid var(--fb-border); }
.editor-h:first-child { margin-top: 2px; border-top: 0; padding-top: 0; }
.editor-crow { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 5px 0; }
.editor-crow label { font-size: 13.5px; color: var(--fb-text); }
.editor-crow input[type=color], .editor-form input[type=color] { flex: none; width: 36px; height: 26px; padding: 0; border: 1px solid var(--fb-border); border-radius: 7px; background: none; cursor: pointer; }
.editor-crow input[type=color]::-webkit-color-swatch-wrapper { padding: 0; }
.editor-crow input[type=color]::-webkit-color-swatch { border: 0; border-radius: 6px; }
.editor-crow input[type=color]::-moz-color-swatch { border: 0; border-radius: 6px; }
.editor-chips { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-bottom: 6px; }
.editor-chips.wide { grid-template-columns: 1fr 1fr; }
.editor-hint { font-size: 12px; color: var(--fb-muted); line-height: 1.45; margin: 2px 0 0; }
`;

let uid = 0;

export function mount(ctx) {
  const { bot } = ctx;
  if (!ctx.controls) return () => {};
  const id = `fbed${++uid}`;
  const offs = [];
  const rows = []; // everything that must redraw when `cur` changes: { sync() }

  /** The working copy of the feeling being designed. */
  let cur = clone(bot.feelingDef());
  let past = [];
  let future = [];
  let lastKey = null;
  let lastAt = 0;
  let applying = false;
  let rafId = 0;
  let dirty = false;
  let saveTimer = 0;
  let armTimer = 0;
  const baseline = new Map(); // id -> definition as the editor first saw it (Reset target for custom feelings)
  const owned = new Set(); // ids the editor made or changed; only these are saved
  baseline.set(cur.id, clone(cur));

  // --- applying an edit to the bot ---------------------------------------------
  function flush() {
    dirty = false;
    applying = true;
    try {
      bot.addFeeling(cur);
    } catch (err) {
      ctx.toast(String(err.message || err).replace('feeling-bot: ', ''));
    } finally {
      applying = false;
    }
  }
  // One bot update per animation frame while a slider is dragged: the first
  // change goes straight through, the rest of that frame is folded into one.
  function schedule() {
    if (rafId) {
      dirty = true;
      return;
    }
    flush();
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (dirty) flush();
    });
  }
  function applyNow() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    flush();
  }

  // --- saving ------------------------------------------------------------------
  function save() {
    const list = [];
    for (const f of bot.feelings) {
      if (!owned.has(f.id)) continue;
      const def = bot.feelingDef(f.id);
      const orig = FEELINGS.find((x) => x.id === f.id);
      if (orig && same(def, mergeDeep(BASE_FEELING, orig))) continue; // back to the original: nothing to keep
      list.push(minimal(def));
    }
    ctx.store.set('custom-feelings', list);
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }

  // --- history -----------------------------------------------------------------
  const undoBtn = h('button', { type: 'button', 'aria-label': 'Undo', title: 'Undo (Ctrl+Z)' }, 'Undo');
  const redoBtn = h('button', { type: 'button', 'aria-label': 'Redo', title: 'Redo (Ctrl+Shift+Z)' }, 'Redo');
  function buttons() {
    undoBtn.disabled = !past.length;
    redoBtn.disabled = !future.length;
  }
  function push() {
    past.push(JSON.stringify(cur));
    if (past.length > HISTORY) past.shift();
    future = [];
    buttons();
  }
  /** Run one edit. Edits with the same key close together (one slider drag) share one undo step. */
  function edit(key, fn) {
    const now = performance.now();
    if (key !== lastKey || now - lastAt > 700) push();
    lastKey = key;
    lastAt = now;
    fn(cur);
    owned.add(cur.id);
    schedule();
    saveSoon();
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(cur));
    cur = JSON.parse(from.pop());
    lastKey = null;
    owned.add(cur.id);
    applyNow();
    saveSoon();
    refresh();
    buttons();
  }
  const undo = () => step(past, future);
  const redo = () => step(future, past);

  // --- UI building blocks --------------------------------------------------------
  let n = 0;
  function slider([label, path, min, max, step], opts = {}) {
    const key = `${id}-s${++n}`;
    const get = opts.get || ((d) => getAt(d, path));
    const set = opts.set || ((d, v) => setAt(d, path, v));
    const def = opts.def ?? getAt(BASE_FEELING, path);
    const input = h('input', { type: 'range', min, max, step, id: key });
    const val = h('span', { class: 'val' });
    const paint = (v) => {
      input.style.setProperty('--p', `${((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100}%`);
      val.textContent = Number(v).toFixed(decimals(step));
    };
    const put = (v) => {
      paint(v);
      edit(key, (d) => set(d, v));
    };
    input.addEventListener('input', () => put(Number(input.value)));
    const el = h('div', { class: 'slider', title: 'Double-click to reset' }, h('div', { class: 'top' }, h('label', { for: key }, label), val), input);
    el.addEventListener('dblclick', () => {
      input.value = def;
      put(def);
    });
    rows.push({
      sync() {
        const v = Number(get(cur));
        input.value = v;
        paint(v);
      },
    });
    return el;
  }

  function colour(label, get, set) {
    const key = `${id}-c${++n}`;
    const input = h('input', { type: 'color', id: key });
    input.addEventListener('input', () => edit(key, (d) => set(d, input.value)));
    rows.push({
      sync() {
        input.value = hex7(get(cur));
      },
    });
    return h('div', { class: 'editor-crow' }, h('label', { for: key }, label), input);
  }

  const heading = (text) => h('div', { class: 'editor-h' }, text);
  const sliders = (specs) => specs.map((s) => (s[1] === null ? heading(s[0]) : slider(s)));
  function chip(label, fn, title) {
    const b = h('button', { type: 'button', title: title || label }, label);
    b.addEventListener('click', fn);
    return b;
  }

  // --- tab panes -----------------------------------------------------------------
  const panes = {};

  const shuffle = chip('Shuffle palette', () => {
    const p = randomPalette();
    edit(`${id}-pal${++n}`, (d) => applyPalette(d, p));
    refresh();
  });
  const fromColour = h('input', { type: 'color', value: '#8ef04a', 'aria-label': 'Pick a colour to build a palette from' });
  fromColour.addEventListener('input', () => {
    edit(`${id}-from`, (d) => applyPalette(d, paletteFrom(fromColour.value)));
    refresh();
  });
  const layerBlocks = BASE_FEELING.colors.layers.map((_, i) => [
    colour(`Layer ${i + 1}`, (d) => d.colors.layers[i].color, (d, v) => (d.colors.layers[i].color = v)),
    slider(['Amount', null, 0, 1, 0.01], {
      get: (d) => amountOf(d.colors.layers[i].threshold),
      set: (d, v) => (d.colors.layers[i].threshold = Number(thresholdOf(v).toFixed(3))),
      def: amountOf(BASE_FEELING.colors.layers[i].threshold),
    }),
  ]);
  panes.colours = [
    h('div', { class: 'editor-chips wide' }, shuffle, h('div', { class: 'editor-crow' }, h('label', {}, 'From one colour'), fromColour)),
    heading('Base'),
    colour('Base colour', (d) => d.colors.base, (d, v) => (d.colors.base = v)),
    ...sliders(COLOUR_SLIDERS),
    heading('Layers'),
    ...layerBlocks.flat(),
    heading('Stripe'),
    colour('Stripe colour', (d) => d.colors.band.color, (d, v) => (d.colors.band.color = v)),
    ...sliders(BAND_SLIDERS),
  ];

  panes.eyes = [
    h(
      'div',
      { class: 'editor-chips' },
      ...EYE_PRESETS.map(([label, vals]) =>
        chip(label, () => {
          edit(`${id}-eye${++n}`, (d) => Object.assign(d.eyes, EYE_NEUTRAL, vals));
          refresh();
        }, `${label} eyes`),
      ),
    ),
    ...sliders(EYES),
  ];
  panes.spikes = sliders(SPIKES);
  panes.motion = sliders(MOTION);
  panes.accents = [
    colour('Colour', (d) => d.accents.color, (d, v) => (d.accents.color = v)),
    colour('Second colour', (d) => d.accents.color2, (d, v) => (d.accents.color2 = v)),
    ...sliders(ACCENTS),
  ];
  panes.pose = sliders(POSE);

  // --- header ----------------------------------------------------------------------
  const nameInput = h('input', { type: 'text', class: 'editor-name', maxlength: '48', 'aria-label': 'Feeling name', autocomplete: 'off', spellcheck: 'false' });
  nameInput.addEventListener('input', () => {
    const v = cleanText(nameInput.value);
    if (!v) return; // an empty name is not allowed; wait for the user to type one
    edit(`${id}-name`, (d) => (d.name = v));
  });
  nameInput.addEventListener('change', () => {
    nameInput.value = cur.name;
  });
  const meta = h('div', { class: 'editor-meta' });

  const dupBtn = chip('Duplicate', duplicate, 'Make a copy and switch to it');
  const resetBtn = chip('Reset', reset, 'Put this feeling back how it was');
  const copyBtn = chip('Copy JSON', copyJson, 'Copy the definition');
  const pasteBtn = chip('Paste JSON', () => toggleForm(pasteForm, pasteArea), 'Apply a pasted definition');
  const newBtn = chip('New feeling', () => toggleForm(newForm, newName), 'Start a new feeling');
  const delBtn = chip('Delete', onDelete, 'Delete this feeling');
  delBtn.classList.add('editor-danger');
  delBtn.hidden = true;

  const newName = h('input', { type: 'text', maxlength: '48', placeholder: 'Name', 'aria-label': 'Name of the new feeling', autocomplete: 'off' });
  const newForm = h(
    'div',
    { class: 'editor-form', hidden: true },
    h('div', { class: 'editor-form-row' }, newName, chip('Create', createNew), chip('Cancel', () => toggleForm(newForm))),
  );
  newName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') createNew();
    else if (e.key === 'Escape') toggleForm(newForm);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  const pasteArea = h('textarea', { 'aria-label': 'Feeling JSON', spellcheck: 'false', placeholder: '{ "id": "my-feeling", "name": "My feeling", "eyes": { "smile": 0.4 } }' });
  const pasteForm = h(
    'div',
    { class: 'editor-form', hidden: true },
    pasteArea,
    h('div', { class: 'editor-form-row' }, chip('Apply', applyPaste), chip('Close', () => toggleForm(pasteForm))),
  );
  pasteArea.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    toggleForm(pasteForm);
    e.preventDefault();
    e.stopPropagation();
  });
  function toggleForm(form, focusEl) {
    const open = form.hidden;
    newForm.hidden = true;
    pasteForm.hidden = true;
    form.hidden = !open;
    if (open && focusEl) focusEl.focus({ preventScroll: true });
  }

  const tabBar = h('div', { class: 'editor-tabs', role: 'tablist', 'aria-label': 'Feeling settings' });
  const tabBtns = {};
  const paneEls = {};
  function showTab(key) {
    for (const [k] of TABS) {
      tabBtns[k].setAttribute('aria-selected', String(k === key));
      tabBtns[k].tabIndex = k === key ? 0 : -1;
      paneEls[k].hidden = k !== key;
    }
  }
  for (const [k, label] of TABS) {
    const b = h('button', { type: 'button', role: 'tab', id: `${id}-t-${k}`, 'aria-controls': `${id}-p-${k}` }, label);
    b.addEventListener('click', () => showTab(k));
    tabBtns[k] = b;
    tabBar.append(b);
    paneEls[k] = h('div', { class: 'editor-pane', role: 'tabpanel', id: `${id}-p-${k}`, 'aria-labelledby': b.id, hidden: true }, ...panes[k]);
  }
  tabBar.addEventListener('keydown', (e) => {
    const i = TABS.findIndex(([k]) => tabBtns[k] === document.activeElement || tabBtns[k] === e.target);
    if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    const k = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0];
    showTab(k);
    tabBtns[k].focus();
    e.preventDefault();
    e.stopPropagation();
  });
  showTab('colours');

  const hint = h(
    'p',
    { class: 'editor-hint' },
    'Custom and edited feelings are kept in this browser and saved inside "Download config" and "Embed code". Double-click a slider to reset it.',
  );

  const el = h(
    'div',
    { class: 'editor' },
    nameInput,
    meta,
    h('div', { class: 'editor-btns' }, dupBtn, resetBtn, copyBtn, pasteBtn),
    pasteForm,
    h('div', { class: 'editor-mini' }, undoBtn, redoBtn, newBtn, delBtn),
    newForm,
    tabBar,
    ...TABS.map(([k]) => paneEls[k]),
    hint,
  );

  // --- actions ---------------------------------------------------------------------
  function isBuiltIn() {
    return BUILT_IN.has(cur.id);
  }
  function describe() {
    meta.textContent = isBuiltIn() ? 'Built-in feeling' : `Custom feeling (${cur.id})`;
    delBtn.hidden = isBuiltIn();
    delBtn.textContent = 'Delete';
    delBtn.removeAttribute('data-armed');
    clearTimeout(armTimer);
  }
  function refresh() {
    if (document.activeElement !== nameInput && el.getRootNode().activeElement !== nameInput) nameInput.value = cur.name;
    rows.forEach((r) => r.sync());
    describe();
  }

  /** Load a feeling into the editor, dropping undo history when it is a different one. */
  function load(key) {
    const def = bot.feelingDef(key);
    if (!def) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
    dirty = false;
    if (def.id !== cur.id) {
      past = [];
      future = [];
      lastKey = null;
    }
    cur = clone(def);
    if (!baseline.has(cur.id)) baseline.set(cur.id, clone(cur));
    nameInput.value = cur.name;
    refresh();
    buttons();
  }

  function addAndSwitch(def) {
    applyNow();
    try {
      bot.addFeeling(def);
      owned.add(cleanId(def.id));
      baseline.set(cleanId(def.id), clone(bot.feelingDef(def.id)));
      bot.setFeeling(def.id);
      load(def.id);
      saveSoon();
      return true;
    } catch (err) {
      ctx.toast(String(err.message || err).replace('feeling-bot: ', ''));
      return false;
    }
  }

  function duplicate() {
    applyNow();
    const copy = clone(cur);
    copy.id = uniqueId(bot.feelings, cur.id);
    copy.name = cleanText(`${cur.name} copy`);
    if (addAndSwitch(copy)) ctx.toast(`Made "${copy.name}"`);
  }

  function reset() {
    const orig = FEELINGS.find((f) => f.id === cur.id);
    const target = orig ? Object.assign(mergeDeep(BASE_FEELING, orig), { id: orig.id, name: orig.name }) : baseline.get(cur.id);
    if (!target) return;
    push();
    cur = clone(target);
    lastKey = null;
    if (orig) owned.delete(cur.id);
    else owned.add(cur.id);
    applyNow();
    refresh();
    saveSoon();
    ctx.toast('Reset');
  }

  async function copyJson() {
    const text = JSON.stringify(minimal(cur), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      ctx.toast('Copied the feeling JSON');
    } catch {
      // No clipboard permission: show the text so it can be copied by hand.
      pasteArea.value = text;
      toggleForm(pasteForm, pasteArea);
      pasteArea.select();
      ctx.toast('Select the text and copy it');
    }
  }

  function applyPaste() {
    let def;
    try {
      def = JSON.parse(pasteArea.value);
    } catch {
      ctx.toast('That is not valid JSON');
      return;
    }
    if (!isObj(def)) {
      ctx.toast('A feeling must be a JSON object');
      return;
    }
    def = { ...def, id: def.id ?? cur.id, name: def.name ?? cur.name };
    if (cleanId(def.id) === cur.id) {
      applyNow();
      try {
        bot.addFeeling(def);
      } catch (err) {
        ctx.toast(String(err.message || err).replace('feeling-bot: ', ''));
        return;
      }
      push();
      owned.add(cur.id);
      load(cur.id);
      saveSoon();
    } else if (!addAndSwitch(def)) return;
    toggleForm(pasteForm);
    ctx.toast('Applied');
  }

  function createNew() {
    const nm = cleanText(newName.value) || 'New feeling';
    const def = clone(BASE_FEELING);
    def.id = uniqueId(bot.feelings, nm);
    def.name = nm;
    applyPalette(def, randomPalette());
    if (addAndSwitch(def)) {
      newName.value = '';
      toggleForm(newForm);
      ctx.toast(`Made "${nm}"`);
    }
  }

  function onDelete() {
    if (isBuiltIn()) return;
    if (!delBtn.hasAttribute('data-armed')) {
      delBtn.setAttribute('data-armed', '');
      delBtn.textContent = 'Sure?';
      clearTimeout(armTimer);
      armTimer = setTimeout(describe, 3000);
      return;
    }
    clearTimeout(armTimer);
    const gone = cur.id;
    cancelAnimationFrame(rafId);
    rafId = 0;
    dirty = false;
    owned.delete(gone);
    baseline.delete(gone);
    bot.removeFeeling(gone);
    saveSoon();
    ctx.toast('Deleted');
  }

  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);

  // Ctrl+Z / Ctrl+Shift+Z only while focus is in this section. A text box
  // keeps its own native undo.
  el.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const t = e.composedPath()[0];
    if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'text'))) return;
    const k = e.key.toLowerCase();
    if (k === 'z') (e.shiftKey ? redo : undo)();
    else if (k === 'y') redo();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

  // --- stay in sync ------------------------------------------------------------------
  offs.push(
    bot.on('feeling', (f) => {
      if (!applying) load(f.id);
    }),
    bot.on('feelings', () => {
      if (applying) return;
      const now = bot.feelingDef();
      if (now && (now.id !== cur.id || !same(now, cur))) load(now.id);
      else describe();
    }),
  );

  // --- mount ---------------------------------------------------------------------------
  // Bring back saved feelings. Entries that fail validation are skipped.
  const saved = ctx.store.get('custom-feelings', []);
  if (Array.isArray(saved)) {
    for (const def of saved.slice(0, 64)) {
      try {
        bot.addFeeling(def);
        owned.add(cleanId(def.id ?? def.name));
      } catch {
        /* ignore a bad entry */
      }
    }
  }
  load(bot.feeling.id);
  for (const id2 of owned) if (!baseline.has(id2)) baseline.set(id2, clone(bot.feelingDef(id2)));

  const section = ctx.addSection('Design this feeling', el, { open: false });
  if (!section) return () => {};

  function visible() {
    if (!ctx.controls.isOpen() || !section.open) return false;
    const r = section.getBoundingClientRect();
    const p = ctx.controls.el.getBoundingClientRect();
    return r.bottom > p.top && r.top < p.bottom;
  }
  function open() {
    if (visible()) {
      section.open = false;
      return;
    }
    ctx.controls.open();
    section.open = true;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }
  offs.push(ctx.commands.register({ id: 'editor.open', title: 'Design this feeling', group: 'Feelings', key: 'd', run: open }));

  return () => {
    offs.forEach((f) => f());
    cancelAnimationFrame(rafId);
    clearTimeout(saveTimer);
    clearTimeout(armTimer);
    section.remove();
  };
}
