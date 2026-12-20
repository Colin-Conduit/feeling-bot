// A bot config is everything needed to rebuild a bot somewhere else: the
// starting feeling, head or ball, the Controls values and (when they differ
// from the built-in ten) the feelings themselves. It is plain JSON, so it can
// be saved, imported, put in a <script type="application/json"> or pasted
// into code. Configs can come from strangers, so everything is checked here.

import { FEELINGS, sanitizeFeeling, cleanText } from './feelings.js';
import { PARAMS, isParam, coerceParam, defaultParams } from './params.js';

export const CONFIG_VERSION = 1;
const MAX_JSON = 256 * 1024; // characters
const MAX_FEELINGS = 64;
const BUILT_IN = new Map(FEELINGS.map((f) => [f.id, f]));
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Parse JSON text with a size limit. */
export function parseConfigText(text) {
  const s = String(text ?? '');
  if (s.length > MAX_JSON) throw new Error('feeling-bot: config is too large');
  try {
    return JSON.parse(s);
  } catch {
    throw new Error('feeling-bot: config is not valid JSON');
  }
}

/** One entry of `feelings`: a built-in id ("calm") or a full definition. */
export function feelingFromConfig(entry) {
  if (typeof entry === 'string') {
    const f = BUILT_IN.get(entry.trim().toLowerCase());
    if (!f) throw new Error(`feeling-bot: no built-in feeling "${cleanText(entry)}"`);
    return f;
  }
  return sanitizeFeeling(entry);
}

/**
 * Check a config (an object or JSON text) and return a clean copy:
 * { version, feeling, thinking, params, feelings? }. Unknown keys are dropped,
 * parameters are clamped to their ranges, feelings are validated.
 */
export function normalizeConfig(input) {
  const raw = typeof input === 'string' ? parseConfigText(input) : input;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('feeling-bot: a config must be an object');
  if (hasOwn(raw, 'version') && raw.version !== CONFIG_VERSION) {
    throw new Error(`feeling-bot: unsupported config version "${cleanText(raw.version)}" (this build reads version ${CONFIG_VERSION})`);
  }
  const out = { version: CONFIG_VERSION };

  if (hasOwn(raw, 'feelings') && raw.feelings != null) {
    if (!Array.isArray(raw.feelings) || raw.feelings.length === 0) throw new Error('feeling-bot: "feelings" must be a non-empty list');
    if (raw.feelings.length > MAX_FEELINGS) throw new Error(`feeling-bot: at most ${MAX_FEELINGS} feelings`);
    out.feelings = raw.feelings.map((f) => (typeof f === 'string' ? f.trim().toLowerCase() : sanitizeFeeling(f)));
    const seen = new Set();
    for (const f of out.feelings) {
      const id = typeof f === 'string' ? feelingFromConfig(f).id : f.id;
      if (seen.has(id)) throw new Error(`feeling-bot: the feeling "${id}" is listed twice`);
      seen.add(id);
    }
  }
  if (hasOwn(raw, 'feeling') && raw.feeling != null) {
    if (Number.isInteger(raw.feeling) && raw.feeling >= 0) out.feeling = raw.feeling;
    else if (typeof raw.feeling === 'string' && cleanText(raw.feeling)) out.feeling = cleanText(raw.feeling);
    else throw new Error('feeling-bot: "feeling" must be a feeling id, name or index');
  }
  if (hasOwn(raw, 'thinking') && raw.thinking != null) {
    if (typeof raw.thinking !== 'boolean') throw new Error('feeling-bot: "thinking" must be true or false');
    out.thinking = raw.thinking;
  }
  if (hasOwn(raw, 'params') && raw.params != null) {
    if (typeof raw.params !== 'object' || Array.isArray(raw.params)) throw new Error('feeling-bot: "params" must be an object');
    out.params = {};
    for (const p of PARAMS) if (hasOwn(raw.params, p.key)) out.params[p.key] = coerceParam(p.key, raw.params[p.key]);
  }
  return out;
}

/** Only the parameters that differ from the defaults. */
export function changedParams(params) {
  const d = defaultParams();
  const out = {};
  for (const [k, v] of Object.entries(params || {})) if (isParam(k) && d[k] !== v) out[k] = v;
  return out;
}

/** JSON that is safe inside a <script> element and an HTML attribute-free context. */
export function toSafeJson(value, space = 2) {
  return JSON.stringify(value, null, space)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Embed formats, as [id, label, file name, MIME type]. */
export const EMBED_FORMATS = [
  ['html', 'HTML', 'feeling-bot.html', 'text/html'],
  ['react', 'React', 'FeelingBot.jsx', 'text/javascript'],
  ['js', 'JavaScript', 'feeling-bot.js', 'text/javascript'],
  ['json', 'JSON config', 'feeling-bot.json', 'application/json'],
  ['vue', 'Vue', 'FeelingBot.vue', 'text/plain'],
  ['svelte', 'Svelte', 'FeelingBot.svelte', 'text/plain'],
  ['iframe', 'iframe', 'feeling-bot-frame.html', 'text/html'],
  ['web-component', 'Attributes', 'feeling-bot-element.html', 'text/html'],
  ['ts', 'TypeScript', 'feeling-bot.ts', 'text/plain'],
];

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const escapeAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const indent = (text, pad) => text.split('\n').map((l, i) => (i ? pad + l : l)).join('\n');

/**
 * Ready-to-paste code for a config.
 * @param {object} config a config (normalised here)
 * @param {'html'|'react'|'js'|'json'} format
 * @param {{ version?: string, size?: number }} [opts]
 */
export function embedCode(config, format = 'html', { version = 'latest', size = 480 } = {}) {
  if (!/^(?:latest|\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.test(String(version))) throw new Error('feeling-bot: "version" must look like 1.2.3');
  size = Math.round(Math.min(4096, Math.max(64, Number(size) || 480)));
  const c = normalizeConfig(config);
  const json = toSafeJson(c);
  const pkg = `feeling-bot@${version}`;
  if (format === 'json') return `${json}\n`;
  if (format === 'html') {
    return `<!-- Feeling Bot: https://www.npmjs.com/package/feeling-bot -->
<script type="module" src="https://cdn.jsdelivr.net/npm/${pkg}/+esm"></script>

<feeling-bot style="display:block; width:${size}px; height:${size}px">
  <script type="application/json">
  ${indent(json, '  ')}
  </script>
</feeling-bot>
`;
  }
  if (format === 'react') {
    return `// npm install feeling-bot three
import { useEffect, useRef } from 'react';
import { createFeelingBot } from 'feeling-bot';

const CONFIG = ${indent(json, '')};

export function FeelingBot({ feeling, thinking, style }) {
  const stage = useRef(null);
  const bot = useRef(null);
  useEffect(() => {
    bot.current = createFeelingBot(stage.current, CONFIG);
    return () => bot.current.destroy();
  }, []);
  useEffect(() => {
    if (feeling != null) bot.current?.setFeeling(feeling);
  }, [feeling]);
  useEffect(() => {
    if (thinking != null) bot.current?.setThinking(thinking);
  }, [thinking]);
  return <div ref={stage} style={{ width: ${size}, height: ${size}, ...style }} />;
}
`;
  }
  if (format === 'js') {
    return `// npm install feeling-bot three
import { createFeelingBot } from 'feeling-bot';

const CONFIG = ${indent(json, '')};

const bot = createFeelingBot(document.querySelector('#bot'), CONFIG);
// bot.setFeeling('delighted'); bot.setThinking(true);
`;
  }
  if (format === 'vue') {
    return `<!-- npm install feeling-bot three -->
<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { createFeelingBot } from 'feeling-bot';

const CONFIG = ${indent(json, '')};

const props = defineProps({
  feeling: { type: [String, Number], default: undefined },
  thinking: { type: Boolean, default: undefined },
});
const stage = ref(null);
let bot = null;

onMounted(() => {
  bot = createFeelingBot(stage.value, CONFIG);
});
onBeforeUnmount(() => {
  bot?.destroy();
  bot = null;
});
watch(() => props.feeling, (v) => {
  if (v != null) bot?.setFeeling(v);
});
watch(() => props.thinking, (v) => {
  if (v != null) bot?.setThinking(v);
});
</script>

<template>
  <div ref="stage" style="width: ${size}px; height: ${size}px"></div>
</template>
`;
  }
  if (format === 'svelte') {
    return `<!-- npm install feeling-bot three -->
<script>
  import { onMount } from 'svelte';
  import { createFeelingBot } from 'feeling-bot';

  const CONFIG = ${indent(json, '  ')};

  export let feeling = undefined;
  export let thinking = undefined;

  let stage;
  let bot = null;

  onMount(() => {
    bot = createFeelingBot(stage, CONFIG);
    return () => {
      bot.destroy();
      bot = null;
    };
  });

  $: if (bot && feeling != null) bot.setFeeling(feeling);
  $: if (bot && thinking != null) bot.setThinking(thinking);
</script>

<div bind:this={stage} style="width: ${size}px; height: ${size}px"></div>
`;
  }
  if (format === 'iframe') {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Feeling Bot</title>
  <style>
    html, body { margin: 0; height: 100%; background: transparent; }
    feeling-bot { position: fixed; inset: 0; display: block; }
  </style>
  <script type="module" src="https://cdn.jsdelivr.net/npm/${pkg}/+esm"></script>
</head>
<body>
  <feeling-bot>
    <script type="application/json">
    ${indent(json, '    ')}
    </script>
  </feeling-bot>
</body>
</html>
`;
  }
  if (format === 'web-component') {
    // Attributes can only say "the built-in ten": anything else needs the JSON.
    if (c.feelings) return embedCode(c, 'html', { version, size });
    const attrs = [];
    if (c.feeling != null) attrs.push(`feeling="${escapeAttr(c.feeling)}"`);
    if (c.thinking) attrs.push('thinking');
    for (const [k, v] of Object.entries(changedParams(c.params))) attrs.push(`param-${kebab(k)}="${escapeAttr(v)}"`);
    return `<!-- Feeling Bot: https://www.npmjs.com/package/feeling-bot -->
<script type="module" src="https://cdn.jsdelivr.net/npm/${pkg}/+esm"></script>

<feeling-bot${attrs.length ? `\n  ${attrs.join('\n  ')}\n  ` : ' '}style="display:block; width:${size}px; height:${size}px"></feeling-bot>
`;
  }
  if (format === 'ts') {
    return `// npm install feeling-bot three
import { createFeelingBot, type FeelingBot, type FeelingBotConfig } from 'feeling-bot';

const CONFIG: FeelingBotConfig = ${indent(json, '')};

/** Put the bot in a container. Call .destroy() on the result when you are done. */
export function mountFeelingBot(container: HTMLElement, overrides: FeelingBotConfig = {}): FeelingBot {
  return createFeelingBot(container, { ...CONFIG, ...overrides });
}
`;
  }
  throw new Error(`feeling-bot: unknown embed format "${cleanText(format)}"`);
}

// --- links --------------------------------------------------------------------

const MAX_URL = 8000;

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(data) {
  if (!/^[A-Za-z0-9_-]*$/.test(data) || data.length % 4 === 1) throw new Error('feeling-bot: the link is damaged');
  try {
    const bin = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('feeling-bot: the link is damaged');
  }
}

/** A URL fragment ("fb=...", no "#") that carries a whole config. */
export function configToHash(config) {
  return `fb=${toBase64Url(JSON.stringify(normalizeConfig(config)))}`;
}

/** The config inside a URL fragment, or null when there is none. Throws when it is there but bad. */
export function configFromHash(hash) {
  const part = String(hash ?? '').replace(/^#/, '').split('&').find((p) => p.startsWith('fb='));
  if (part === undefined) return null;
  const data = part.slice(3);
  if (data.length > MAX_JSON) throw new Error('feeling-bot: the link is too large');
  return normalizeConfig(fromBase64Url(data));
}

/** baseUrl with its fragment replaced by the config. */
export function configToUrl(config, baseUrl) {
  const url = `${String(baseUrl ?? '').split('#')[0]}#${configToHash(config)}`;
  if (url.length > MAX_URL) throw new Error('feeling-bot: this bot is too big for a link (use Download config)');
  return url;
}

// --- what changed -------------------------------------------------------------

// Key order does not matter when asking "is this feeling the same?".
const stable = (v) => {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
};

function feelingMap(c) {
  const list = c.feelings || FEELINGS.map((f) => f.id);
  const map = new Map();
  for (const f of list) {
    const def = typeof f === 'string' ? BUILT_IN.get(f) : f;
    map.set(def.id, stable(def));
  }
  return map;
}

// The starting feeling as an id where possible (a missing one is the first).
function feelingKey(c) {
  const ids = [...feelingMap(c).keys()];
  const f = c.feeling ?? 0;
  return typeof f === 'number' ? ids[f] ?? String(f) : f.toLowerCase();
}

/** How config b differs from config a (both are normalised first). */
export function diffConfig(a, b) {
  const x = normalizeConfig(a || {});
  const y = normalizeConfig(b || {});
  const out = { params: {}, feelings: { added: [], removed: [], changed: [] } };
  const fa = feelingKey(x);
  const fb = feelingKey(y);
  if (fa !== fb) out.feeling = [fa, fb];
  const ta = x.thinking ?? false;
  const tb = y.thinking ?? false;
  if (ta !== tb) out.thinking = [ta, tb];
  const d = defaultParams();
  for (const p of PARAMS) {
    const va = x.params && hasOwn(x.params, p.key) ? x.params[p.key] : d[p.key];
    const vb = y.params && hasOwn(y.params, p.key) ? y.params[p.key] : d[p.key];
    if (va !== vb) out.params[p.key] = [va, vb];
  }
  const ma = feelingMap(x);
  const mb = feelingMap(y);
  for (const [id, s] of mb) {
    if (!ma.has(id)) out.feelings.added.push(id);
    else if (ma.get(id) !== s) out.feelings.changed.push(id);
  }
  for (const id of ma.keys()) if (!mb.has(id)) out.feelings.removed.push(id);
  return out;
}
