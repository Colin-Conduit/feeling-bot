import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, embedCode, toSafeJson, parseConfigText } from '../src/config.js';
import { sanitizeFeeling, resolveFeeling, FEELINGS, mergeDeep, blendFeelings } from '../src/feelings.js';
import { coerceParam, formatParam } from '../src/params.js';
import { changedParams } from '../src/config.js';

test('built-in feelings pass the sanitiser unchanged', () => {
  for (const f of FEELINGS) assert.deepEqual(sanitizeFeeling(f), f, f.name);
});

test('a config keeps only known keys and clamps parameters', () => {
  const c = normalizeConfig({ feeling: 'angry', thinking: true, params: { colourFlow: 99, bogus: 1, blink: 'false' }, extra: 1 });
  assert.deepEqual(c, { version: 1, feeling: 'angry', thinking: true, params: { colourFlow: 3, blink: false } });
});

test('feelings can be built-in ids or definitions', () => {
  const c = normalizeConfig({ feelings: ['calm', { id: 'sleepy', name: 'Sleepy', eyes: { lid: 0.2 } }] });
  assert.equal(c.feelings[0], 'calm');
  assert.deepEqual(c.feelings[1], { id: 'sleepy', name: 'Sleepy', eyes: { lid: 0.2 } });
  assert.throws(() => normalizeConfig({ feelings: ['nope'] }), /no built-in feeling/);
  assert.throws(() => normalizeConfig({ feelings: [] }), /non-empty/);
});

test('hostile input is rejected or neutralised', () => {
  const evil = parseConfigText('{"feelings":[{"name":"x","__proto__":{"polluted":1},"constructor":{"prototype":{"p":1}}}]}');
  const c = normalizeConfig(evil);
  assert.equal(({} as any).polluted, undefined);
  assert.equal(({} as any).p, undefined);
  assert.deepEqual(Object.keys(c.feelings[0]), ['id', 'name']);
  assert.throws(() => sanitizeFeeling({ name: 'x', eyes: { width: Infinity } }), /finite/);
  assert.throws(() => sanitizeFeeling({ name: 'x', eyes: { width: '1' } }), /finite/);
  assert.throws(() => sanitizeFeeling({ name: 'x', colors: { base: 'red;background:url(x)' } }), /hex colour/);
  assert.throws(() => sanitizeFeeling({ name: 'x', colors: { layers: [{ bias: [1, 2] }] } }), /3 numbers/);
  assert.equal(sanitizeFeeling({ name: 'x', pose: { roll: 1e9 } }).pose.roll, 1.6);
  assert.equal(sanitizeFeeling({ name: 'x', spikes: { crown: { length: 100 } } }).spikes.crown.length, 1.5);
  assert.equal(sanitizeFeeling({ name: 'x', colors: { band: { width: 0 } } }).colors.band.width, 0.01);
  assert.equal(sanitizeFeeling({ name: '<img src=x onerror=alert(1)>' }).id, 'img-srcx-onerroralert1');
  assert.throws(() => parseConfigText('x'.repeat(300 * 1024)), /too large/);
  assert.throws(() => parseConfigText('{nope'), /valid JSON/);
  assert.throws(() => normalizeConfig(Array(3)), /must be an object/);
  assert.throws(() => normalizeConfig({ feelings: Array(65).fill('calm') }), /at most 64/);
});

test('a sanitised custom feeling resolves to the full shape', () => {
  const r = resolveFeeling({ id: 'sleepy', name: 'Sleepy', colors: { base: '#9fb6d8' } });
  assert.equal(r.id, 'sleepy');
  assert.equal(r.colors.layers.length, 4);
  assert.deepEqual(r.colors.base.map((x: number) => Math.round(x * 255)), [0x9f, 0xb6, 0xd8]);
});

test('JSON for <script> cannot close the tag', () => {
  const s = toSafeJson({ feelings: [{ name: '</script><script>alert(1)</script>' }] });
  assert.ok(!s.includes('</script'));
  assert.deepEqual(JSON.parse(s), { feelings: [{ name: '</script><script>alert(1)</script>' }] });
});

test('embed code for every format carries the config', () => {
  const cfg = { feeling: 'warm', params: { colourFlow: 1.2 }, feelings: ['calm', 'warm', { id: 'odd', name: '</script>' }] };
  for (const f of ['html', 'react', 'js', 'json'] as const) {
    const code = embedCode(cfg, f, { version: '1.2.3' });
    assert.match(code, /"feeling": "warm"/, f);
    assert.match(code, /"colourFlow": 1.2/, f);
    assert.ok(!code.includes('</script>"'), f);
  }
  assert.match(embedCode(cfg, 'html', { version: '1.2.3' }), /feeling-bot@1\.2\.3\/\+esm/);
  assert.match(embedCode(cfg, 'react'), /createFeelingBot\(stage\.current, CONFIG\)/);
  assert.deepEqual(JSON.parse(embedCode(cfg, 'json')).feelings[2], { id: 'odd', name: '</script>' });
  assert.throws(() => embedCode(cfg, 'php' as any), /unknown embed format/);
});

test('prototype names are never parameters or merged keys', () => {
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.throws(() => coerceParam(k, 1), /unknown parameter/, k);
    assert.equal(formatParam(k, 1), 'on');
  }
  const leaked = changedParams(JSON.parse('{"constructor":1,"toString":2,"colourFlow":1}'));
  assert.deepEqual(leaked, { colourFlow: 1 });
  const merged: any = mergeDeep({ a: 1 }, JSON.parse('{"__proto__":{"polluted":true},"b":2}'));
  assert.equal(merged.polluted, undefined);
  assert.equal(Object.getPrototypeOf(merged), Object.prototype);
  const blended: any = blendFeelings({ x: 1 }, JSON.parse('{"x":3,"__proto__":{"p":1}}'), 0.5);
  assert.deepEqual(blended, { x: 2 });
});

test('configs are strict about version, duplicates and types', () => {
  assert.throws(() => normalizeConfig({ version: 2 }), /unsupported config version/);
  assert.throws(() => normalizeConfig({ feelings: ['calm', 'calm'] }), /listed twice/);
  assert.throws(() => normalizeConfig({ feelings: ['calm', { id: 'calm', name: 'Other' }] }), /listed twice/);
  assert.throws(() => normalizeConfig({ feeling: {} }), /"feeling" must be/);
  assert.throws(() => normalizeConfig({ feeling: -1 }), /"feeling" must be/);
  assert.throws(() => normalizeConfig({ thinking: 'yes' }), /"thinking" must be/);
  assert.deepEqual(normalizeConfig({ version: 1, feeling: 2 }), { version: 1, feeling: 2 });
});

test('embed code options cannot inject markup', () => {
  assert.throws(() => embedCode({}, 'html', { version: '1.0.0"></script><script>alert(1)//' }), /must look like/);
  assert.throws(() => embedCode({}, 'html', { version: '../../evil' }), /must look like/);
  const html = embedCode({}, 'html', { size: '1" onload="alert(1)' as any });
  assert.match(html, /width:480px; height:480px/);
  assert.match(embedCode({}, 'react', { size: 99999 }), /width: 4096/);
});

test('spike motion and accents are clamped and colours checked', () => {
  const f = sanitizeFeeling({
    name: 'Loud',
    spikes: { motion: { wave: 99, pulse: -1, bristle: 0.5, speed: 1e9 } },
    accents: { color2: '#00ff00', orbit: 5, size: 0, extra: 1 },
  });
  assert.deepEqual(f.spikes.motion, { wave: 1.5, pulse: 0, bristle: 0.5, speed: 4 });
  assert.equal(f.accents.orbit, 1);
  assert.equal(f.accents.size, 0.3);
  assert.equal(f.accents.color2, '#00ff00');
  assert.ok(!('extra' in f.accents));
  assert.throws(() => sanitizeFeeling({ name: 'x', accents: { color: 'red' } }), /hex colour/);
  assert.throws(() => sanitizeFeeling({ name: 'x', accents: { halo: Number.NaN } }), /finite/);
  assert.equal(coerceParam('spikeMotion', 9), 2);
  assert.equal(coerceParam('accents', -3), 0);
});
