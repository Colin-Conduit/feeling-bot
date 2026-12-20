import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEELINGS, BASE_FEELING, resolveFeeling, blendFeelings, findFeeling, hexToRgb } from '../src/feelings.js';
import { PARAMS, defaultParams, coerceParam, formatParam } from '../src/params.js';

const ORDER = ['Calm', 'Warm', 'Listening', 'Curious', 'Thinking', 'Unsure', 'Delighted', 'Startled', 'Angry', 'Deflated'];

test('the first ten feelings keep their order (keys 1-0)', () => {
  assert.deepEqual(FEELINGS.slice(0, 10).map((f) => f.name), ORDER);
  assert.equal(new Set(FEELINGS.map((f) => f.id)).size, FEELINGS.length);
});

test('every feeling resolves to the full base shape', () => {
  const keys = (o: any, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  const want = keys(resolveFeeling(BASE_FEELING)).sort();
  for (const f of FEELINGS) {
    const r = resolveFeeling(f);
    assert.deepEqual(keys(r).sort(), want, f.name);
    assert.equal(r.colors.layers.length, 4, f.name);
    for (const l of r.colors.layers) assert.equal(l.color.length, 3);
  }
});

test('blending is numeric and lands exactly on the target', () => {
  const a = resolveFeeling(FEELINGS[0]);
  const b = resolveFeeling(FEELINGS[8]);
  assert.deepEqual(blendFeelings(a, b, 1), b);
  assert.deepEqual(blendFeelings(a, b, 0).colors, a.colors);
  const mid = blendFeelings(a, b, 0.5);
  assert.equal(mid.spikes.crown.length, (a.spikes.crown.length + b.spikes.crown.length) / 2);
  assert.equal(mid.name, 'Angry');
});

test('findFeeling by name, id, index', () => {
  const list = FEELINGS.map(resolveFeeling);
  assert.equal(findFeeling(list, 'angry'), 8);
  assert.equal(findFeeling(list, 'Deflated'), 9);
  assert.equal(findFeeling(list, 3), 3);
  assert.equal(findFeeling(list, 'nope'), -1);
  assert.equal(findFeeling(list, 'sleepy'), 10);
  assert.equal(findFeeling(list, list.length), -1);
});

test('custom feelings only need what they change', () => {
  const f = resolveFeeling({ name: 'Sleepy', eyes: { lid: 0.1 } });
  assert.equal(f.id, 'sleepy');
  assert.equal(f.eyes.lid, 0.1);
  assert.equal(f.eyes.width, BASE_FEELING.eyes.width);
  assert.throws(() => resolveFeeling({ colors: { base: 'green' } }));
  assert.deepEqual(hexToRgb('#fff'), [1, 1, 1]);
});

test('panel defaults and formats match the reference', () => {
  const d = defaultParams();
  const shown = PARAMS.filter((p) => !['neckWidth', 'shoulderWidth'].includes(p.key)).map((p) => `${p.label} ${formatParam(p.key, d[p.key])}`);
  assert.deepEqual(shown, [
    'Body spikes 0.85×', 'Colour flow 0.2×', 'Follow pointer on', 'Blink on',
    'Ball size 0.7×', 'Spike size 1.3×', 'Spike height 1×', 'Wave length 0.6', 'Spins 1',
    'Head width 1.09×', 'Head height 1×', 'Spike motion 1×', 'Accents 1×',
  ]);
  assert.equal(formatParam('colourFlow', 2.1), '2.1×');
  assert.equal(formatParam('spikeHeight', 2.45), '2.45×');
});

test('coerceParam clamps and snaps', () => {
  assert.equal(coerceParam('colourFlow', 99), 3);
  assert.equal(coerceParam('colourFlow', '2.13'), 2.1);
  assert.equal(coerceParam('blink', 'false'), false);
  assert.equal(coerceParam('blink', ''), true);
  assert.throws(() => coerceParam('nope', 1));
});
