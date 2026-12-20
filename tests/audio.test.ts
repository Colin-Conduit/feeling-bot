import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rms, createLevelMeter, chimeFor, listenToMicrophone, createSounds } from '../src/audio.js';

const sine = (n: number, amp = 1) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * i) / 64));
const square = (n: number, amp = 1) => Float32Array.from({ length: n }, (_, i) => (i % 64 < 32 ? amp : -amp));

test('rms: silence, sine and square', () => {
  assert.equal(rms(new Float32Array(256)), 0);
  assert.equal(rms([]), 0);
  assert.ok(Math.abs(rms(sine(1024)) - Math.SQRT1_2) < 0.01);
  assert.ok(Math.abs(rms(square(1024)) - 1) < 1e-9);
  assert.ok(Math.abs(rms(square(1024, 0.5)) - 0.5) < 1e-9);
});

test('level meter: silence is 0, loud is near 1, always within 0..1', () => {
  const quiet = createLevelMeter();
  for (let i = 0; i < 10; i++) assert.equal(quiet.push(new Float32Array(256)), 0);
  const loud = createLevelMeter();
  let v = 0;
  for (let i = 0; i < 20; i++) {
    v = loud.push(sine(512));
    assert.ok(v >= 0 && v <= 1);
  }
  assert.ok(v > 0.95);
  const huge = createLevelMeter({ gain: 50 });
  for (let i = 0; i < 20; i++) assert.ok(huge.push(square(256)) <= 1);
});

test('level meter: the noise floor hides faint hiss', () => {
  const m = createLevelMeter({ floor: 0.05 });
  for (let i = 0; i < 20; i++) m.push(sine(512, 0.02));
  assert.equal(m.level, 0);
  const open = createLevelMeter({ floor: 0 });
  for (let i = 0; i < 20; i++) open.push(sine(512, 0.02));
  assert.ok(open.level > 0);
});

test('level meter: attack is faster than release, and reset() clears it', () => {
  const m = createLevelMeter();
  const rise = m.push(sine(512));
  const peak = rise;
  const fall = peak - m.push(new Float32Array(512));
  assert.ok(rise > fall, `rise ${rise} should beat fall ${fall}`);
  m.reset();
  assert.equal(m.level, 0);
});

test('level meter: gain makes quiet sound louder', () => {
  const a = createLevelMeter({ gain: 1 });
  const b = createLevelMeter({ gain: 4 });
  const frame = sine(512, 0.05);
  for (let i = 0; i < 10; i++) {
    a.push(frame);
    b.push(frame);
  }
  assert.ok(b.level > a.level);
});

const UPBEAT = ['delighted', 'excited', 'loving', 'proud', 'grateful', 'playful'];
const LOW = ['sad', 'deflated', 'sleepy', 'bored', 'sick'];
const OTHERS = ['calm', 'warm', 'listening', 'curious', 'thinking', 'unsure', 'startled', 'angry', 'custom-one'];

test('chimeFor: deterministic', () => {
  assert.deepEqual(chimeFor('calm', 3), chimeFor('calm', 3));
});

test('chimeFor: different ids give different notes', () => {
  const seen = new Set([...UPBEAT, ...LOW, ...OTHERS].map((id, i) => chimeFor(id, i).notes.join()));
  assert.ok(seen.size >= 12, `only ${seen.size} distinct chimes`);
  assert.notDeepEqual(chimeFor('calm', 0).notes, chimeFor('warm', 1).notes);
});

test('chimeFor: frequencies and durations are in range', () => {
  for (const id of [...UPBEAT, ...LOW, ...OTHERS, 'x', '']) {
    for (let i = 0; i < 30; i++) {
      const { notes, duration } = chimeFor(id, i);
      assert.ok(notes.length >= 2);
      for (const f of notes) assert.ok(f >= 100 && f <= 2000, `${id}/${i}: ${f}`);
      assert.ok(duration > 0 && duration + 0.07 * (notes.length - 1) < 0.4, `${id} lasts too long`);
    }
  }
});

test('chimeFor: upbeat ids rise, low ids fall', () => {
  for (const id of UPBEAT) for (let i = 0; i < 10; i++) {
    const n = chimeFor(id, i).notes;
    assert.ok(n[n.length - 1] > n[0], `${id} should rise`);
  }
  for (const id of LOW) for (let i = 0; i < 10; i++) {
    const n = chimeFor(id, i).notes;
    assert.ok(n[n.length - 1] < n[0], `${id} should fall`);
  }
});

test('importing in Node works, and there is a plain error without mediaDevices', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  try {
    await assert.rejects(() => listenToMicrophone({ setEnergy() {} }), /feeling-bot: the microphone is not available/);
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had);
    else delete (globalThis as any).navigator;
  }
});

test('microphone errors are plain English', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const fail = (name: string) =>
    Object.defineProperty(globalThis, 'navigator', {
      value: { mediaDevices: { getUserMedia: () => Promise.reject(Object.assign(new Error('x'), { name })) } },
      configurable: true,
    });
  try {
    fail('NotAllowedError');
    await assert.rejects(() => listenToMicrophone({ setEnergy() {} }), /the microphone is blocked/);
    fail('NotFoundError');
    await assert.rejects(() => listenToMicrophone({ setEnergy() {} }), /no microphone was found/);
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had);
    else delete (globalThis as any).navigator;
  }
});

test('createSounds says clearly when there is no Web Audio', () => {
  assert.throws(() => createSounds({ on: () => () => {} }), /no Web Audio/);
});
