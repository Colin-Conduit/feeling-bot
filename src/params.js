// The tunable parameters, in Controls-panel order. Ranges are estimated from
// where the slider thumbs sit in the reference recording.

export const SECTIONS = [
  { id: 'feeling', label: 'Feeling' },
  { id: 'ball', label: 'Ball and spikes' },
  { id: 'shape', label: 'Shape' },
  { id: 'extras', label: 'Motion and accents' },
];

export const PARAMS = [
  { key: 'bodySpikes', label: 'Body spikes', section: 'feeling', type: 'range', min: 0, max: 2, step: 0.05, value: 0.85, unit: '×' },
  { key: 'colourFlow', label: 'Colour flow', section: 'feeling', type: 'range', min: 0, max: 3, step: 0.1, value: 0.2, unit: '×' },
  { key: 'followPointer', label: 'Follow pointer', section: 'feeling', type: 'toggle', value: true },
  { key: 'blink', label: 'Blink', section: 'feeling', type: 'toggle', value: true },
  { key: 'ballSize', label: 'Ball size', section: 'ball', type: 'range', min: 0.4, max: 3, step: 0.05, value: 0.7, unit: '×' },
  { key: 'spikeSize', label: 'Spike size', section: 'ball', type: 'range', min: 0, max: 6, step: 0.05, value: 1.3, unit: '×' },
  { key: 'spikeHeight', label: 'Spike height', section: 'ball', type: 'range', min: 0, max: 2.5, step: 0.05, value: 1, unit: '×' },
  { key: 'waveLength', label: 'Wave length', section: 'ball', type: 'range', min: 0, max: 1.5, step: 0.05, value: 0.6, unit: '' },
  { key: 'spins', label: 'Spins', section: 'ball', type: 'range', min: 0, max: 4, step: 0.1, value: 1, unit: '' },
  { key: 'headWidth', label: 'Head width', section: 'shape', type: 'range', min: 0.5, max: 1.6, step: 0.01, value: 1.09, unit: '×' },
  { key: 'headHeight', label: 'Head height', section: 'shape', type: 'range', min: 0.5, max: 1.5, step: 0.01, value: 1, unit: '×' },
  { key: 'neckWidth', label: 'Neck width', section: 'shape', type: 'range', min: 0.5, max: 1.8, step: 0.01, value: 1, unit: '×' },
  { key: 'shoulderWidth', label: 'Shoulder width', section: 'shape', type: 'range', min: 0.5, max: 1.5, step: 0.01, value: 1, unit: '×' },
  { key: 'spikeMotion', label: 'Spike motion', section: 'extras', type: 'range', min: 0, max: 2, step: 0.05, value: 1, unit: '×' },
  { key: 'accents', label: 'Accents', section: 'extras', type: 'range', min: 0, max: 2, step: 0.05, value: 1, unit: '×' },
];

// Null prototype: "constructor", "__proto__" or "toString" are not parameters.
export const PARAM_BY_KEY = Object.assign(Object.create(null), Object.fromEntries(PARAMS.map((p) => [p.key, p])));

/** True for a real parameter key. */
export const isParam = (key) => typeof key === 'string' && Object.hasOwn(PARAM_BY_KEY, key);

export function defaultParams() {
  return Object.fromEntries(PARAMS.map((p) => [p.key, p.value]));
}

function decimals(step) {
  const s = String(step);
  return s.includes('.') ? s.split('.')[1].length : 0;
}

/** Clamp and snap a value to a parameter's range and step. */
export function coerceParam(key, value) {
  if (!isParam(key)) throw new Error(`feeling-bot: unknown parameter "${String(key).slice(0, 40)}"`);
  const p = PARAM_BY_KEY[key];
  if (p.type === 'toggle') return value === true || value === 'true' || value === 1 || value === '1' || value === '';
  let v = Number(value);
  if (!Number.isFinite(v)) return p.value;
  v = Math.min(p.max, Math.max(p.min, v));
  const d = decimals(p.step);
  return Number((Math.round((v - p.min) / p.step) * p.step + p.min).toFixed(d));
}

/** "0.85×", "1×", "0.6", "1": trailing zeros trimmed, like the panel. */
export function formatParam(key, value) {
  const p = isParam(key) ? PARAM_BY_KEY[key] : null;
  if (!p || p.type === 'toggle') return value ? 'on' : 'off';
  const n = Number(Number(value).toFixed(decimals(p.step)));
  return `${n}${p.unit}`;
}
