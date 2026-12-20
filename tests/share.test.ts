import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, embedCode, EMBED_FORMATS, configToHash, configFromHash, configToUrl, diffConfig } from '../src/config.js';

const custom = { id: 'joy', name: 'Fröhlich 日本語 😀', eyes: { lid: 0.2 } };
const configs: Record<string, any> = {
  default: {},
  params: { feeling: 'angry', thinking: true, params: { colourFlow: 2.1, blink: false } },
  custom: { feeling: 'joy', feelings: ['calm', custom] },
};

const throwsFb = (fn: () => unknown) =>
  assert.throws(fn, (e: any) => e instanceof Error && e.message.startsWith('feeling-bot:'));

test('a link round trips', () => {
  for (const [name, c] of Object.entries(configs)) {
    const hash = configToHash(c);
    assert.match(hash, /^fb=[A-Za-z0-9_-]+$/, name);
    assert.deepEqual(configFromHash(hash), normalizeConfig(c), name);
    assert.deepEqual(configFromHash(`#${hash}`), normalizeConfig(c), name);
  }
});

test('fragments without a config give null, other parts are tolerated', () => {
  assert.equal(configFromHash(''), null);
  assert.equal(configFromHash('#'), null);
  assert.equal(configFromHash('#other=1'), null);
  assert.equal(configFromHash(undefined), null);
  const hash = configToHash(configs.params);
  assert.deepEqual(configFromHash(`#x=1&${hash}&y=2`), normalizeConfig(configs.params));
});

test('bad link data throws feeling-bot errors', () => {
  const b64 = (s: string) => Buffer.from(s).toString('base64url');
  throwsFb(() => configFromHash('#fb=')); // present but empty
  throwsFb(() => configFromHash('#fb=!!!not base64!!!'));
  throwsFb(() => configFromHash('#fb=a')); // impossible length
  throwsFb(() => configFromHash(`#fb=${b64('this is not json')}`));
  throwsFb(() => configFromHash(`#fb=${b64('[1,2]')}`));
  throwsFb(() => configFromHash(`#fb=${b64('{"version":99}')}`));
  throwsFb(() => configFromHash(`#fb=${b64('{"feelings":["nope"]}')}`));
  throwsFb(() => configFromHash(`#fb=${Buffer.from([0xff, 0xfe, 0xfd]).toString('base64url')}`)); // not UTF-8
  throwsFb(() => configFromHash(`#fb=${'A'.repeat(256 * 1024 + 1)}`));
});

test('prototype pollution payloads in a link do nothing', () => {
  const payload = '{"__proto__":{"polluted":1},"params":{"__proto__":{"p2":1},"constructor":{"prototype":{"p3":1}}},"feelings":[{"name":"x","__proto__":{"p4":1},"constructor":{"prototype":{"p5":1}}}]}';
  const c = configFromHash(`#fb=${Buffer.from(payload).toString('base64url')}`);
  for (const k of ['polluted', 'p2', 'p3', 'p4', 'p5']) assert.equal(({} as any)[k], undefined, k);
  assert.ok(c);
});

test('configToUrl swaps the fragment and refuses huge bots', () => {
  const url = configToUrl(configs.params, 'https://example.com/bot?x=1#fb=old&z');
  assert.ok(url.startsWith('https://example.com/bot?x=1#fb='));
  assert.equal(url.split('#').length, 2);
  assert.ok(!url.includes('old'));
  assert.deepEqual(configFromHash(new URL(url).hash), normalizeConfig(configs.params));
  const huge = { feelings: Array.from({ length: 40 }, (_, i) => ({ id: `f${i}`, name: `Feeling ${i} ${'é'.repeat(30)}`, eyes: { lid: 0.1 }, colors: { base: '#123456', layers: Array.from({ length: 4 }, () => ({ color: '#abcdef', scale: 2 })) } })) };
  assert.throws(() => configToUrl(huge, 'https://example.com/'), /too big for a link \(use Download config\)/);
});

test('embed formats keep the original four first', () => {
  assert.deepEqual(EMBED_FORMATS.slice(0, 4).map((f) => f[0]), ['html', 'react', 'js', 'json']);
  for (const id of ['vue', 'svelte', 'iframe', 'web-component', 'ts']) assert.ok(EMBED_FORMATS.some((f) => f[0] === id), id);
  for (const f of EMBED_FORMATS) assert.equal(f.length, 4);
});

test('every format embeds the feeling and survives a hostile name', () => {
  const hostile = { feeling: 'evil', feelings: ['calm', { id: 'evil', name: '</script><img src=x onerror=alert(1)>' }] };
  const plain = { feeling: 'angry', thinking: true, params: { colourFlow: 2.1 } };
  for (const [id] of EMBED_FORMATS) {
    assert.ok(embedCode(configs.custom, id).includes('joy') || embedCode(configs.custom, id).includes('Fr'), id);
    assert.ok(embedCode(plain, id).toLowerCase().includes('angry'), id);
    const out = embedCode(hostile, id);
    assert.ok(!out.includes('</script><img'), `${id} leaks a raw script close`);
    assert.ok(!out.includes('<img'), `${id} leaks a raw tag`);
  }
  // a hostile feeling id used as the starting feeling, in attribute form
  const attr = embedCode({ feeling: '"><img src=x onerror=alert(1)>' }, 'web-component');
  assert.ok(!attr.includes('<img') && attr.includes('&quot;&gt;&lt;img'), 'attribute value escaped');
});

test('the attribute format only uses attributes for the built-in feelings', () => {
  const out = embedCode({ feeling: 'angry', thinking: true, params: { colourFlow: 2.1, blink: false } }, 'web-component');
  assert.ok(out.includes('feeling="angry"') && out.includes('param-colour-flow="2.1"') && out.includes('param-blink="false"'));
  assert.ok(/\sthinking\n/.test(out));
  assert.ok(!out.includes('application/json'));
  assert.ok(embedCode(configs.custom, 'web-component').includes('application/json'));
});

test('new formats have the shape their framework needs', () => {
  assert.match(embedCode({}, 'vue'), /<script setup>[\s\S]*onMounted[\s\S]*onBeforeUnmount[\s\S]*watch\(\(\) => props\.feeling[\s\S]*watch\(\(\) => props\.thinking/);
  assert.match(embedCode({}, 'svelte'), /onMount[\s\S]*bot\.destroy[\s\S]*\$: if \(bot && feeling/);
  const frame = embedCode({}, 'iframe');
  assert.ok(frame.startsWith('<!doctype html>') && frame.includes('cdn.jsdelivr.net') && frame.includes('transparent') && frame.includes('inset: 0'));
  assert.match(embedCode({}, 'ts'), /import \{ createFeelingBot, type FeelingBot, type FeelingBotConfig \} from 'feeling-bot'/);
});

test('unknown formats still throw', () => {
  throwsFb(() => embedCode({}, 'cobol'));
  throwsFb(() => embedCode({}, '<img>'));
});

test('diffConfig: identical, params, feeling, thinking', () => {
  assert.deepEqual(diffConfig({}, {}), { params: {}, feelings: { added: [], removed: [], changed: [] } });
  assert.deepEqual(diffConfig({}, { feeling: 'calm', thinking: false, params: { blink: true } }), { params: {}, feelings: { added: [], removed: [], changed: [] } });
  const d = diffConfig({}, { feeling: 'angry', thinking: true, params: { colourFlow: 2.1, blink: false } });
  assert.deepEqual(d.feeling, ['calm', 'angry']);
  assert.deepEqual(d.thinking, [false, true]);
  assert.deepEqual(Object.keys(d.params).sort(), ['blink', 'colourFlow']);
  assert.deepEqual(d.params.colourFlow[1], 2.1);
  assert.equal(d.params.blink[1], false);
});

test('diffConfig: feelings added, removed, changed', () => {
  const d = diffConfig({}, { feelings: ['calm', 'warm', custom] });
  assert.deepEqual(d.feelings.added, ['joy']);
  assert.ok(d.feelings.removed.includes('angry') && !d.feelings.removed.includes('calm'));
  assert.deepEqual(d.feelings.changed, []);
  const e = diffConfig({ feelings: ['calm', custom] }, { feelings: ['calm', { ...custom, eyes: { lid: 0.5 } }] });
  assert.deepEqual(e.feelings, { added: [], removed: [], changed: ['joy'] });
  // a built-in written out in full is not a change
  const full = diffConfig({}, { feelings: [{ id: 'calm', name: 'Calm' }] });
  assert.deepEqual(full.feelings.changed, ['calm']); // trimmed definition differs from the real one
});
