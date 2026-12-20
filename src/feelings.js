// Feelings are plain data. Each one is merged over BASE_FEELING, so a new
// feeling only needs the values it changes. Units are "head units": the
// head is 2 tall (y from -1 to 1) and about 1.6 wide.

import { EXTRA_FEELINGS } from './feelings-extra.js';

/** Every number a feeling can set, with its neutral value. */
export const BASE_FEELING = {
  id: 'base',
  name: 'Base',
  colors: {
    base: '#8ef04a',
    // Four noise fields painted over the base, in order. A field shows where
    // noise(p * scale + flow) + dot(bias, p) > threshold.
    layers: [
      { color: '#cdb59b', scale: 0.9, threshold: 0.6, softness: 0.22, speed: 1, bias: [0, 0, 0] },
      { color: '#a8c030', scale: 1.1, threshold: 0.6, softness: 0.22, speed: 1, bias: [0, 0, 0] },
      { color: '#b98ad6', scale: 1.0, threshold: 0.6, softness: 0.22, speed: 1, bias: [0, 0, 0] },
      { color: '#8fdcb5', scale: 1.0, threshold: 0.6, softness: 0.22, speed: 1, bias: [0, 0, 0] },
    ],
    // A thin wavy stripe: where |noise * wave + dot(direction, p) - level| < width.
    band: { color: '#df9a35', amount: 0, level: 0, width: 0.07, wave: 0.5, scale: 0.9, direction: [0, 1, 0] },
    saturation: 1,
    wash: 0, // mix toward white
    dots: 0.22, // how bright the tip of each bump is (the dot grid)
    shade: 0.22, // how much soft lighting darkens the far side
  },
  eyes: {
    width: 0.13, // radius, head units
    height: 0.14,
    x: 0.32, // distance of each eye from the middle
    y: 0.06,
    tilt: 0, // radians, + lifts the outer corners
    lid: 2, // top lid line in eye units (1 = top of the eye, 2 = no lid)
    lidSlope: 0, // - lowers the lid toward the nose (angry), + lowers it outward (sad)
    lower: -2, // bottom lid line (-1 = bottom of the eye, -2 = none)
    lowerSlope: 0,
    smile: 0, // 0..1 bites a circle out of the bottom: upward crescents
    left: 1, // size of the viewer's left eye
    right: 1,
    gazeX: 0, // shift both eyes on the face
    gazeY: 0,
    glow: 0.85,
  },
  spikes: {
    fuzz: 0.025, // fine hair on the whole outline
    jitter: 0.45, // random variation of the fuzz
    ball: 0, // extra all-over spikiness in the ball form
    crown: { length: 0, density: 0.2, spread: 0.45, thickness: 1, lean: 0.3 },
    jaw: { length: 0, density: 0.3, thickness: 1, lean: 0 },
    neck: { length: 0, density: 0.3, thickness: 1 },
    shoulders: { length: 0, density: 0.5, thickness: 1 },
    flicker: 0.05,
    beads: 0, // 0..1 round lobes hanging under the chin (Deflated)
    // How the spikes move: wave bends them like hair in a breeze, pulse
    // breathes their length, bristle makes them twitch, speed sets the tempo.
    motion: { wave: 0.3, pulse: 0.08, bristle: 0, speed: 1 },
  },
  // Little pieces around the bot, each 0..1. They fade in and out as the
  // feeling changes, and follow the head into the ball.
  accents: {
    color: '#ffffff',
    color2: '#ffffff',
    orbit: 0, // dots circling the head
    sparkle: 0, // twinkling stars
    rings: 0, // sound waves flowing in at the sides
    rise: 0, // motes or embers floating up
    fall: 0, // drops falling
    burst: 0, // dashes shooting out
    halo: 0, // a dotted ring behind the head
    size: 1,
    speed: 1,
  },
  pose: {
    roll: 0, // head tilt, radians (+ is counter-clockwise)
    pitch: 0, // + bows the head
    yaw: 0,
    lift: 0, // move the head up or down
    sway: 0.025, // slow idle drift
    swaySpeed: 0.5,
    wobble: 0, // quick, hesitant wobble
    bounce: 0,
    tremble: 0,
  },
};

/** @param {string} c */
function layer(color, threshold, bias = [0, 0, 0], scale = 1, softness = 0.22, speed = 1) {
  return { color, threshold, bias, scale, softness, speed };
}

/** The ten original feelings, in keyboard order (1-9, then 0). */
const CORE_FEELINGS = [
  {
    id: 'calm',
    name: 'Calm',
    colors: {
      base: '#8ef04a',
      layers: [
        layer('#a9be35', 0.3, [0, 0, 0], 1.15, 0.25),
        layer('#b98ad6', 1.35, [-0.15, -0.55, 0], 0.9, 0.3),
        layer('#8fdcb5', 1.05, [0.25, -0.38, 0], 1.2, 0.22),
        layer('#cbb69e', 0.8, [0.2, 1.4, 0], 0.85, 0.42),
      ],
      band: { color: '#dc9636', amount: 0.55, level: -0.26, width: 0.2, wave: 0.7, scale: 0.85, direction: [0, 1, 0] },
      dots: 0.12,
    },
    eyes: { width: 0.13, height: 0.142, x: 0.32, y: 0.07 },
    accents: { color: '#6fcf3c', color2: '#e3a23f', halo: 0.6, sparkle: 0.12, speed: 0.6 },
    spikes: { motion: { wave: 0.3, pulse: 0.1, speed: 0.6 }, fuzz: 0.022 },
  },
  {
    id: 'warm',
    name: 'Warm',
    colors: {
      base: '#f2a33a',
      layers: [
        layer('#f06a4a', 0.4, [-0.1, 0.1, 0], 1.0, 0.22),
        layer('#a9c65e', 0.62, [0.1, -0.55, 0], 1.1, 0.25),
        layer('#9a92e6', 1.25, [-0.1, -0.5, 0], 1.0, 0.3),
        layer('#c3a7ea', 1.0, [0.75, 1.2, 0], 0.8, 0.1),
      ],
      band: { color: '#b45ccc', amount: 0.8, level: 0.95, width: 0.07, wave: 0.25, scale: 0.8, direction: [0.65, 0.75, 0] },
      dots: 0.14,
    },
    eyes: { width: 0.165, height: 0.12, x: 0.31, y: 0.03, tilt: -0.06, lower: -0.55, lowerSlope: -0.25, glow: 0.8 },
    accents: { color: '#ffae4f', color2: '#ff7f8f', rise: 0.6, sparkle: 0.2, speed: 0.8 },
    spikes: { motion: { wave: 0.35, pulse: 0.15, speed: 0.8 }, fuzz: 0.04 },
    pose: { roll: -0.04 },
  },
  {
    id: 'listening',
    name: 'Listening',
    colors: {
      base: '#64c6f2',
      layers: [
        layer('#6fdcea', 0.3, [0, 0, 0], 1.1, 0.25),
        layer('#a6ecb0', 1.15, [0, -0.9, 0], 1.0, 0.25),
        layer('#5ea0dc', 1.05, [0.25, -0.5, 0], 1.0, 0.3),
        layer('#7399f0', 0.75, [0.15, 0.9, 0], 1.0, 0.25),
      ],
      band: { color: '#a8a4f4', amount: 0.3, level: 0.6, width: 0.12, wave: 0.6, scale: 1.0, direction: [0, 1, 0] },
      dots: 0.22,
    },
    eyes: { width: 0.142, height: 0.195, x: 0.3, y: 0.02 },
    accents: { color: '#2aa3ef', color2: '#7b6cff', rings: 0.95, speed: 1 },
    spikes: { motion: { wave: 0.4, pulse: 0.22, speed: 1.2 }, fuzz: 0.07, jitter: 0.35 },
    pose: { pitch: -0.03 },
  },
  {
    id: 'curious',
    name: 'Curious',
    colors: {
      base: '#68cff6',
      layers: [
        layer('#9cef6a', 0.4, [-0.35, -0.45, 0], 1.0, 0.25),
        layer('#6f8ef0', 0.45, [0, 0, 0], 1.45, 0.2),
        layer('#62dcc8', 1.05, [-0.2, -0.4, 0], 1.0, 0.3),
        layer('#a98cf6', 0.7, [0.35, 1.0, 0], 1.0, 0.25),
      ],
      band: { color: '#cfa3f8', amount: 0.3, level: 0.2, width: 0.14, wave: 0.8, scale: 1.3, direction: [0.8, 0.6, 0] },
      dots: 0.16,
    },
    eyes: { width: 0.145, height: 0.18, x: 0.31, y: 0.06, left: 0.78, right: 1.22 },
    accents: { color: '#4fc236', color2: '#4f73ea', orbit: 0.5, sparkle: 0.3, speed: 1.2 },
    spikes: { motion: { wave: 0.45, pulse: 0.1, speed: 1.1 }, fuzz: 0.04, neck: { length: 0.04, density: 0.6 }, shoulders: { length: 0.03, density: 0.6 } },
    pose: { roll: -0.16, yaw: 0.08, pitch: -0.03 },
  },
  {
    id: 'thinking',
    name: 'Thinking',
    colors: {
      base: '#7a70e2',
      layers: [
        layer('#5257c8', 0.42, [0, 0, 0], 1.1, 0.25, 0.6),
        layer('#9fb3ff', 0.5, [0.2, 0, 0], 1.35, 0.2, 0.6),
        layer('#c6a5f0', 1.0, [0, -0.45, 0], 1.0, 0.3, 0.6),
        layer('#a68cf2', 0.75, [0.1, 1.0, 0], 1.0, 0.25, 0.6),
      ],
      band: { color: '#d6c8ff', amount: 0.3, level: 0.35, width: 0.16, wave: 0.5, scale: 0.8, direction: [0.3, 1, 0] },
      dots: 0.15,
    },
    eyes: { width: 0.12, height: 0.14, x: 0.3, y: 0.08, gazeX: 0.1, gazeY: 0.1, lid: 0.62, lidSlope: 0.15 },
    accents: { color: '#6d62ff', color2: '#b0a6ff', orbit: 1, speed: 0.9 },
    spikes: { motion: { wave: 0.3, pulse: 0.25, speed: 0.7 }, fuzz: 0.03 },
    pose: { roll: 0.07, yaw: 0.12, pitch: -0.08, sway: 0.06, swaySpeed: 0.28 },
  },
  {
    id: 'unsure',
    name: 'Unsure',
    colors: {
      base: '#c2acd6',
      layers: [
        layer('#a893bd', 0.42, [0, 0, 0], 1.15, 0.25),
        layer('#aab4cc', 0.8, [0, -0.4, 0], 1.0, 0.25),
        layer('#e3d5c2', 0.6, [-0.2, 0, 0], 1.5, 0.2),
        layer('#dccaa6', 0.75, [0.5, 0.85, 0], 1.0, 0.25),
      ],
      band: { color: '#9d86b8', amount: 0.25, level: -0.3, width: 0.16, wave: 0.5, scale: 0.9, direction: [0, 1, 0] },
      saturation: 0.85,
      dots: 0.15,
    },
    eyes: { width: 0.125, height: 0.135, x: 0.31, y: 0.05, left: 0.86, right: 1.06, lid: 0.55, lidSlope: 0.35, tilt: -0.1, gazeX: -0.05 },
    accents: { color: '#6f97e6', color2: '#a98ed6', fall: 0.3, orbit: 0.25, speed: 0.7, size: 0.9 },
    spikes: { motion: { wave: 0.35, pulse: 0.06, bristle: 0.15, speed: 1.3 }, fuzz: 0.028 },
    pose: { roll: 0.13, yaw: -0.06, wobble: 0.05, sway: 0.03 },
  },
  {
    id: 'delighted',
    name: 'Delighted',
    colors: {
      base: '#f7aa62',
      layers: [
        layer('#f7799c', 0.42, [0.15, -0.1, 0], 0.9, 0.22),
        layer('#e9ec48', 0.62, [0, -0.35, 0], 1.0, 0.22),
        layer('#f58cc0', 1.1, [-0.3, -0.45, 0], 1.0, 0.3),
        layer('#e79cf0', 1.0, [-0.95, 1.1, 0], 0.9, 0.1),
      ],
      band: { color: '#f49a46', amount: 0.4, level: 0.4, width: 0.08, wave: 0.6, scale: 1.0, direction: [0.5, 0.85, 0] },
      dots: 0.12,
    },
    eyes: { width: 0.18, height: 0.165, x: 0.31, y: 0.07, lower: 0.02, lowerSlope: -0.35, smile: 0.35, tilt: 0.1, glow: 0.8 },
    accents: { color: '#ffbf00', color2: '#ff5c9c', sparkle: 1, rise: 0.3, speed: 1.3, size: 1.1 },
    spikes: { motion: { wave: 0.6, pulse: 0.3, speed: 1.8 }, fuzz: 0.035, ball: 0.1 },
    pose: { roll: 0.03, bounce: 0.025 },
  },
  {
    id: 'startled',
    name: 'Startled',
    colors: {
      base: '#eef4f7',
      layers: [
        layer('#bfe7f2', 0.25, [0, 0.2, 0], 1.0, 0.3),
        layer('#f0f38c', 0.5, [0, 0, 0.35], 1.1, 0.25),
        layer('#d4eef2', 0.9, [0, -0.35, 0], 1.0, 0.3),
        layer('#e1e6fb', 0.75, [0, 1.1, 0], 1.0, 0.25),
      ],
      band: { color: '#c9eef8', amount: 0, level: 0, width: 0.05, wave: 0.5, scale: 1, direction: [0, 1, 0] },
      wash: 0.08,
      dots: 0.08,
      shade: 0.12,
    },
    eyes: { width: 0.2, height: 0.25, x: 0.3, y: 0.03, glow: 0.7 },
    accents: { color: '#1f95f0', color2: '#5ccbff', burst: 1, sparkle: 0.15, speed: 1.4 },
    spikes: {
      motion: { wave: 0.3, pulse: 0.2, bristle: 0.6, speed: 2.5 },
      fuzz: 0.075,
      jitter: 0.6,
      crown: { length: 0.85, density: 0.07, spread: 0.5, thickness: 1.8, lean: 0.35 },
      jaw: { length: 0.12, density: 0.35, thickness: 1, lean: 0 },
      neck: { length: 0.16, density: 0.35, thickness: 1 },
      shoulders: { length: 0.04, density: 0.5, thickness: 1 },
      flicker: 0.12,
    },
    pose: { pitch: -0.06, tremble: 0.012 },
  },
  {
    id: 'angry',
    name: 'Angry',
    colors: {
      base: '#de2f30',
      layers: [
        layer('#ef641e', 0.3, [-0.35, -0.05, 0], 0.8, 0.22),
        layer('#f5436f', 0.55, [0.45, -0.2, 0], 0.9, 0.22),
        layer('#e231c6', 0.68, [0, 0, 0], 1.7, 0.08),
        layer('#f9cd46', 1.0, [0, 1.85, 0], 0.9, 0.2),
      ],
      band: { color: '#f8488a', amount: 0.9, level: 0.36, width: 0.3, wave: 0.4, scale: 0.9, direction: [0, 1, 0] },
      dots: 0.42,
      shade: 0.25,
    },
    eyes: { width: 0.2, height: 0.165, x: 0.34, y: 0.0, lid: 0.1, lidSlope: -0.75, lower: -0.85, glow: 0.9 },
    accents: { color: '#ff4a1c', color2: '#ffbf2e', rise: 0.95, burst: 0.25, speed: 1.6 },
    spikes: {
      motion: { wave: 0.5, pulse: 0.25, bristle: 0.45, speed: 2.2 },
      fuzz: 0.03,
      crown: { length: 0.5, density: 0.13, spread: 0.55, thickness: 3.6, lean: 0.6 },
      jaw: { length: 0.32, density: 0.16, thickness: 2.4, lean: -0.3 },
      neck: { length: 0.22, density: 0.35, thickness: 1.3 },
      shoulders: { length: 0.035, density: 0.7, thickness: 1.2 },
      flicker: 0.14,
    },
    pose: { pitch: 0.1, roll: 0.05, tremble: 0.006 },
  },
  {
    id: 'deflated',
    name: 'Deflated',
    colors: {
      base: '#8393ab',
      layers: [
        layer('#7b8ba5', 0.3, [0, 0, 0], 1.0, 0.25, 0.6),
        layer('#a59bd0', 0.5, [0.1, -0.1, 0], 1.3, 0.25, 0.6),
        layer('#8e9db3', 0.6, [0, -0.6, 0], 1.0, 0.18, 0.6),
        layer('#9a92c8', 1.3, [0, -0.5, 0], 1.0, 0.3, 0.6),
      ],
      band: { color: '#a8a0d4', amount: 0.25, level: -0.4, width: 0.08, wave: 0.4, scale: 0.9, direction: [0, 1, 0] },
      saturation: 0.72,
      dots: 0.38,
      shade: 0.3,
    },
    eyes: { width: 0.16, height: 0.15, x: 0.31, y: -0.07, lid: 0.18, lidSlope: 0.3, tilt: -0.12, glow: 0.75 },
    accents: { color: '#5579ba', color2: '#8a9fc2', fall: 0.75, speed: 0.7 },
    spikes: { motion: { wave: 0.2, pulse: 0.05, speed: 0.35 }, fuzz: 0.012, jitter: 0.3, beads: 1 },
    pose: { pitch: 0.36, lift: -0.24, roll: 0.06, sway: 0.02, swaySpeed: 0.25 },
  },
];

/**
 * Every built-in feeling: the original ten first (their order and the 1-0
 * keys never change), then the extra pack from feelings-extra.js.
 */
export const FEELINGS = [...CORE_FEELINGS, ...EXTRA_FEELINGS];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
const ownKeys = (o) => Object.keys(o).filter((k) => !BLOCKED.has(k));

/** Deep-merge `over` onto `base`. Arrays of objects merge item by item. */
export function mergeDeep(base, over) {
  if (over === undefined) return structuredClone(base);
  if (Array.isArray(base) && Array.isArray(over)) {
    if (base.length && isObj(base[0])) return base.map((b, i) => mergeDeep(b, over[i]));
    return over.slice();
  }
  if (isObj(base) && isObj(over)) {
    const out = {};
    for (const k of ownKeys(base)) out[k] = mergeDeep(base[k], Object.hasOwn(over, k) ? over[k] : undefined);
    for (const k of ownKeys(over)) if (!Object.hasOwn(base, k)) out[k] = structuredClone(over[k]);
    return out;
  }
  return over;
}

/** "#rrggbb" or "#rgb" → [r, g, b] in 0..1. */
export function hexToRgb(hex) {
  let h = String(hex).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`feeling-bot: bad colour "${String(hex).slice(0, 20)}"`);
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function colorsToRgb(v, key) {
  if (typeof v === 'string' && (key === 'color' || key === 'color2' || key === 'base')) return hexToRgb(v);
  if (Array.isArray(v)) return v.map((x) => colorsToRgb(x));
  if (isObj(v)) {
    const out = {};
    for (const k of ownKeys(v)) out[k] = colorsToRgb(v[k], k);
    return out;
  }
  return v;
}

// Feelings may come from untrusted JSON (an imported config), so they are
// checked against BASE_FEELING: unknown keys are dropped, numbers must be
// finite and are clamped, colours must be hex, text is short and plain.
// [min, max] per field (array indices dropped from the path). Roomy compared
// with the built-in feelings, but small enough that an imported feeling cannot
// cover the screen in spikes, strobe, or divide by zero in a shader.
const LIMITS = {
  'colors.layers.scale': [0.05, 5], 'colors.layers.threshold': [-3, 3], 'colors.layers.softness': [0.01, 2],
  'colors.layers.speed': [0, 5], 'colors.layers.bias': [-5, 5],
  'colors.band.amount': [0, 1], 'colors.band.level': [-3, 3], 'colors.band.width': [0.01, 2], 'colors.band.wave': [0, 3],
  'colors.band.scale': [0.05, 5], 'colors.band.direction': [-1, 1],
  'colors.saturation': [0, 3], 'colors.wash': [0, 1], 'colors.dots': [0, 1], 'colors.shade': [0, 1],
  'eyes.width': [0.01, 0.5], 'eyes.height': [0.01, 0.5], 'eyes.x': [0, 0.8], 'eyes.y': [-0.8, 0.8], 'eyes.tilt': [-1.6, 1.6],
  'eyes.lid': [-3, 3], 'eyes.lidSlope': [-3, 3], 'eyes.lower': [-3, 3], 'eyes.lowerSlope': [-3, 3], 'eyes.smile': [0, 1],
  'eyes.left': [0, 2], 'eyes.right': [0, 2], 'eyes.gazeX': [-0.5, 0.5], 'eyes.gazeY': [-0.5, 0.5], 'eyes.glow': [0, 2],
  'spikes.fuzz': [0, 0.3], 'spikes.jitter': [0, 1], 'spikes.ball': [0, 2], 'spikes.flicker': [0, 1], 'spikes.beads': [0, 1],
  'spikes.crown.length': [0, 1.5], 'spikes.crown.density': [0, 1], 'spikes.crown.spread': [0, 1.5], 'spikes.crown.thickness': [0, 6], 'spikes.crown.lean': [-2, 2],
  'spikes.jaw.length': [0, 1.5], 'spikes.jaw.density': [0, 1], 'spikes.jaw.thickness': [0, 6], 'spikes.jaw.lean': [-2, 2],
  'spikes.neck.length': [0, 1.5], 'spikes.neck.density': [0, 1], 'spikes.neck.thickness': [0, 6],
  'spikes.shoulders.length': [0, 1.5], 'spikes.shoulders.density': [0, 1], 'spikes.shoulders.thickness': [0, 6],
  'pose.roll': [-1.6, 1.6], 'pose.pitch': [-1.6, 1.6], 'pose.yaw': [-1.6, 1.6], 'pose.lift': [-1, 1], 'pose.sway': [0, 0.5],
  'pose.swaySpeed': [0, 5], 'pose.wobble': [0, 0.5], 'pose.bounce': [0, 0.5], 'pose.tremble': [0, 0.05],
  'spikes.motion.wave': [0, 1.5], 'spikes.motion.pulse': [0, 0.6], 'spikes.motion.bristle': [0, 1], 'spikes.motion.speed': [0, 4],
  'accents.orbit': [0, 1], 'accents.sparkle': [0, 1], 'accents.rings': [0, 1], 'accents.rise': [0, 1], 'accents.fall': [0, 1],
  'accents.burst': [0, 1], 'accents.halo': [0, 1], 'accents.size': [0.3, 3], 'accents.speed': [0, 4],
};
const MAX_TEXT = 48;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Plain text: no control characters, trimmed, at most 48 characters. */
export function cleanText(v) {
  return String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_TEXT);
}

/** An id: lower case letters, digits, - and _ only. */
export function cleanId(v) {
  return cleanText(v).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
}

function sanitizeLike(base, v, path) {
  if (v === undefined) return undefined;
  if (typeof base === 'number') {
    const n = typeof v === 'number' ? v : Number.NaN;
    if (!Number.isFinite(n)) throw new Error(`feeling-bot: ${path} must be a finite number`);
    const [lo, hi] = LIMITS[path.replace(/\[\d+\]/g, '')] || [-10, 10];
    return Math.min(hi, Math.max(lo, n));
  }
  if (typeof base === 'string') {
    if (typeof v !== 'string' || !HEX.test(v.trim())) throw new Error(`feeling-bot: ${path} must be a hex colour like "#8ef04a"`);
    return v.trim();
  }
  if (Array.isArray(base)) {
    if (!Array.isArray(v)) throw new Error(`feeling-bot: ${path} must be a list`);
    if (isObj(base[0])) return v.slice(0, base.length).map((x, i) => sanitizeLike(base[i], x, `${path}[${i}]`));
    if (v.length !== base.length) throw new Error(`feeling-bot: ${path} must have ${base.length} numbers`);
    return v.map((x, i) => sanitizeLike(base[i], x, `${path}[${i}]`));
  }
  if (isObj(base)) {
    if (!isObj(v)) throw new Error(`feeling-bot: ${path} must be an object`);
    const out = {};
    for (const k of Object.keys(base)) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
      const x = sanitizeLike(base[k], v[k], `${path}.${k}`);
      if (x !== undefined) out[k] = x;
    }
    return out;
  }
  return undefined;
}

/**
 * Check a feeling definition and return a clean copy with only known keys.
 * Throws a readable error for anything that is not allowed.
 */
export function sanitizeFeeling(def) {
  if (!isObj(def)) throw new Error('feeling-bot: a feeling must be an object');
  const name = cleanText(def.name ?? def.id);
  const id = cleanId(def.id ?? name);
  if (!name || !id) throw new Error('feeling-bot: a feeling needs a name');
  const out = { id, name };
  for (const k of ['colors', 'eyes', 'spikes', 'pose', 'accents']) {
    const v = sanitizeLike(BASE_FEELING[k], def[k], k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Fill in every missing value from BASE_FEELING and turn colours into
 * [r, g, b], so two resolved feelings can be blended number by number.
 */
export function resolveFeeling(def) {
  const clean = sanitizeFeeling(def);
  const merged = mergeDeep(BASE_FEELING, clean);
  merged.name = clean.name;
  merged.id = clean.id;
  return colorsToRgb(merged);
}

/** Blend two resolved feelings. Strings (id, name) come from `b`. */
export function blendFeelings(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a * (1 - t) + b * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => blendFeelings(x, b[i], t));
  if (isObj(a) && isObj(b)) {
    const out = {};
    for (const k of ownKeys(b)) out[k] = Object.hasOwn(a, k) ? blendFeelings(a[k], b[k], t) : b[k];
    return out;
  }
  return b;
}

/** Find a feeling by id, name (any case) or index. Returns -1 if missing. */
export function findFeeling(list, key) {
  if (typeof key === 'number') return Number.isInteger(key) && key >= 0 && key < list.length ? key : -1;
  const k = String(key).trim().toLowerCase();
  return list.findIndex((f) => f.id === k || String(f.name).toLowerCase() === k);
}
