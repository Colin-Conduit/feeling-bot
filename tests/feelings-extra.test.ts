import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEELINGS, resolveFeeling, sanitizeFeeling } from '../src/feelings.js';
import { EXTRA_FEELINGS } from '../src/feelings-extra.js';

const ORDER = [
  'Sleepy', 'Sad', 'Excited', 'Loving', 'Proud', 'Shy', 'Confused', 'Bored',
  'Anxious', 'Focused', 'Playful', 'Sick', 'Grateful', 'Mischievous', 'Embarrassed', 'Determined',
];

test('the extra pack has 16 feelings in the stated order', () => {
  assert.deepEqual(EXTRA_FEELINGS.map((f) => f.name), ORDER);
});

test('extra ids are unique and do not reuse the original ten', () => {
  const core = new Set(FEELINGS.slice(0, 10).map((f) => f.id));
  const ids = EXTRA_FEELINGS.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.ok(!core.has(id), id);
    assert.match(id, /^[a-z0-9_-]+$/);
  }
});

test('every extra feeling passes the sanitiser unchanged and resolves', () => {
  for (const f of EXTRA_FEELINGS) {
    assert.deepEqual(sanitizeFeeling(f), f, f.name);
    assert.doesNotThrow(() => resolveFeeling(f), f.name);
  }
});

test('no two extra feelings share a base colour', () => {
  const bases = EXTRA_FEELINGS.map((f) => f.colors.base.toLowerCase());
  assert.equal(new Set(bases).size, bases.length);
});

test('FEELINGS holds the original ten then the extras', () => {
  assert.equal(FEELINGS.length, 26);
  assert.deepEqual(FEELINGS.slice(10), EXTRA_FEELINGS);
});
