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
  throw new Error(`feeling-bot: unknown embed format "${cleanText(format)}"`);
}
