import { h } from '../dom.js';
import { configFromHash, configToUrl, diffConfig } from '../../config.js';

// Share this bot: a link to the exact bot, images (copied, transparent, sized
// for social posts), clips of a chosen length, and a live "what changed"
// summary with a reset. Everything sits in one Controls panel group.
export const name = 'share';

const CLIP_SECONDS = [3, 6, 10, 15];
// [id, label, width, height]; 0 means "as it is on screen".
const SIZES = [
  ['square', 'Square 1080', 1080, 1080],
  ['story', 'Story 1080x1920', 1080, 1920],
  ['wide', 'Wide 1920x1080', 1920, 1080],
  ['current', 'Current size', 0, 0],
];

export const css = /* css */ `
.share-body { display: flex; flex-direction: column; gap: 14px; }
.share-group { display: flex; flex-direction: column; gap: 6px; }
.share-label { font-size: 13px; color: var(--fb-muted); }
.share-body .share { margin-top: 0; }
.share-seg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; padding: 3px; background: var(--fb-surface-2); border-radius: 10px; }
.share-seg button { border: 0; background: transparent; color: var(--fb-muted); border-radius: 8px; padding: 6px 4px; font-size: 13px; cursor: pointer;
  transition: background-color .15s ease, color .15s ease; }
.share-seg button:hover { color: var(--fb-text); }
.share-seg button[aria-pressed="true"] { background: var(--fb-surface); color: var(--fb-text); box-shadow: var(--fb-shadow-sm); }
.share-sizes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.share-sizes button, .share-body .share button { min-height: 36px; }
.share-sizes button { border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface); color: var(--fb-text); padding: 8px 10px; font-size: 13px; cursor: pointer; }
.share-sizes button:hover { background: var(--fb-surface-2); }
.share-link { width: 100%; box-sizing: border-box; border: 1px solid var(--fb-border); border-radius: 8px; background: var(--fb-surface-2); color: var(--fb-text); padding: 6px 8px; font: inherit; font-size: 12px; }
.share-link[hidden] { display: none; }
.share-summary { font-size: 13px; color: var(--fb-text); line-height: 1.45; margin: 0; }
.share-body button:focus-visible, .share-link:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; }
.share-reset[data-armed="true"] { background: var(--fb-strong); color: var(--fb-on-strong); }
@media (prefers-reduced-motion: reduce) { .share-seg button { transition: none; } }
`;

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const errText = (err) => String((err && err.message) || err).replace(/^feeling-bot: /, '');

export function mount(ctx) {
  const { host, bot, store } = ctx;
  const cleanups = [];
  const urls = new Set();
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  let alive = true;

  /** Save a blob through a temporary link (element.js does the same, but importing it would be circular). */
  const save = (blob, file) => {
    const url = URL.createObjectURL(blob);
    urls.add(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    document.body.append(a);
    a.click();
    a.remove();
    later(() => {
      URL.revokeObjectURL(url);
      urls.delete(url);
    }, 30000);
  };
  const pageColour = () => getComputedStyle(host).getPropertyValue('--fb-page').trim() || '#ffffff';
  const fileName = (extra = '') => `feeling-bot-${bot.feeling.id}${extra}.png`;

  // --- link ----------------------------------------------------------------
  const linkBox = h('input', { class: 'share-link', type: 'text', readonly: true, hidden: true, 'aria-label': 'Link to this bot' });
  const makeLink = () => {
    try {
      return configToUrl(bot.toConfig(), location.href);
    } catch (err) {
      ctx.toast(errText(err));
      return null;
    }
  };
  const copyLink = async () => {
    const url = makeLink();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      linkBox.hidden = true;
      ctx.toast('Link copied');
    } catch {
      // The browser refused the clipboard: show the link to copy by hand.
      linkBox.value = url;
      linkBox.hidden = false;
      linkBox.focus();
      linkBox.select();
      ctx.toast('Copy the link from the box');
    }
  };

  // --- images --------------------------------------------------------------
  const copyImage = async () => {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      ctx.toast('This browser cannot copy images. Use Save PNG.');
      return;
    }
    try {
      const blob = await bot.snapshot({ background: pageColour() });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      ctx.toast('Image copied');
    } catch (err) {
      ctx.toast(err && err.name === 'NotAllowedError' ? 'This browser cannot copy images. Use Save PNG.' : errText(err));
    }
  };
  const savePlain = async () => {
    try {
      save(await bot.snapshot({ background: null }), fileName('-transparent'));
      ctx.toast('Saved PNG with no background');
    } catch (err) {
      ctx.toast(errText(err));
    }
  };
  /** The snapshot centred on a canvas of a fixed size, scaled to fit, on the page colour. */
  const fitTo = async (blob, w, h2, colour) => {
    const bmp = await createImageBitmap(blob);
    try {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h2;
      const g = c.getContext('2d');
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h2);
      const k = Math.min(w / bmp.width, h2 / bmp.height);
      const dw = Math.round(bmp.width * k);
      const dh = Math.round(bmp.height * k);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, Math.round((w - dw) / 2), Math.round((h2 - dh) / 2), dw, dh);
      return await new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('feeling-bot: snapshot failed'))), 'image/png'));
    } finally {
      bmp.close?.();
    }
  };
  const saveSized = async ([id, , w, h2]) => {
    try {
      const colour = pageColour();
      const blob = await bot.snapshot({ background: colour });
      if (!alive) return;
      save(w ? await fitTo(blob, w, h2, colour) : blob, fileName(w ? `-${id}` : ''));
      ctx.toast('Saved PNG');
    } catch (err) {
      ctx.toast(errText(err));
    }
  };

  // --- system share sheet --------------------------------------------------
  const shareNative = async () => {
    const url = makeLink();
    if (!url) return;
    const data = { title: 'Feeling Bot', text: `${bot.feeling.name} Feeling Bot`, url };
    try {
      const blob = await bot.snapshot({ background: pageColour() });
      const file = new File([blob], fileName(), { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) data.files = [file];
    } catch {
      /* share the link alone */
    }
    try {
      await navigator.share(data);
    } catch (err) {
      if (err && err.name !== 'AbortError') ctx.toast('Could not share');
    }
  };

  // --- clips ---------------------------------------------------------------
  let seconds = CLIP_SECONDS.includes(store.get('clip-seconds')) ? store.get('clip-seconds') : 6;
  const secBtns = new Map();
  const paintSeconds = () => {
    for (const [s, b] of secBtns) b.setAttribute('aria-pressed', String(s === seconds));
  };
  const recordBtn = h('button', { type: 'button' }, 'Record');
  const record = () => {
    if (recordBtn.disabled) return;
    ctx.actions.recordClip(seconds);
  };
  const paintRecord = (on) => {
    recordBtn.disabled = !!on;
    recordBtn.textContent = on ? 'Recording…' : 'Record';
  };
  recordBtn.addEventListener('click', record);
  const seg = h('div', { class: 'share-seg', role: 'group', 'aria-label': 'Clip length' });
  for (const s of CLIP_SECONDS) {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, `${s}s`);
    b.addEventListener('click', () => {
      seconds = s;
      store.set('clip-seconds', s);
      paintSeconds();
    });
    secBtns.set(s, b);
    seg.append(b);
  }
  paintSeconds();
  cleanups.push(bot.on('recording', paintRecord));

  // --- what changed ----------------------------------------------------------
  const summary = h('p', { class: 'share-summary', 'aria-live': 'polite' });
  const paintSummary = () => {
    let d;
    try {
      d = diffConfig({}, bot.toConfig());
    } catch {
      return;
    }
    const sliders = Object.keys(d.params).length;
    const custom = d.feelings.added.length + d.feelings.changed.length;
    const parts = [`Feeling: ${bot.feeling.name}`];
    if (d.thinking && d.thinking[1]) parts.push('Thinking ball');
    if (sliders) parts.push(`${plural(sliders, 'slider', 'sliders')} changed`);
    if (custom) parts.push(plural(custom, 'custom feeling', 'custom feelings'));
    summary.textContent = parts.join(' · ');
  };
  for (const ev of ['feeling', 'param', 'thinking', 'feelings']) cleanups.push(bot.on(ev, paintSummary));

  const resetBtn = h('button', { type: 'button', class: 'share-reset' }, 'Reset everything');
  let armed = false;
  const disarm = () => {
    armed = false;
    resetBtn.dataset.armed = 'false';
    resetBtn.textContent = 'Reset everything';
  };
  resetBtn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetBtn.dataset.armed = 'true';
      resetBtn.textContent = 'Click again to reset';
      later(disarm, 4000);
      return;
    }
    disarm();
    try {
      // applyConfig({}) alone keeps the current feeling and ball, so say them.
      bot.applyConfig({ feeling: 0, thinking: false });
      ctx.toast('Reset to the defaults');
    } catch (err) {
      ctx.toast(errText(err));
    }
  });

  // --- links opened on this page --------------------------------------------
  const loadHash = (quiet) => {
    try {
      const cfg = configFromHash(location.hash);
      if (!cfg) return;
      bot.applyConfig(cfg);
      ctx.toast('Loaded the bot from this link');
    } catch (err) {
      if (!quiet || location.hash.includes('fb=')) ctx.toast(errText(err));
    }
  };
  const onHash = () => loadHash(false);
  window.addEventListener('hashchange', onHash);
  cleanups.push(() => window.removeEventListener('hashchange', onHash));

  // --- commands ----------------------------------------------------------------
  const add = (def) => cleanups.push(ctx.commands.register({ group: 'Share', ...def }));
  add({ id: 'share.link', title: 'Copy a link to this exact bot', key: 'l', run: copyLink });
  add({ id: 'share.copy-image', title: 'Copy the bot as an image', run: copyImage });
  add({ id: 'share.png-transparent', title: 'Save a PNG with no background', run: savePlain });
  add({ id: 'share.clip-long', title: 'Record a clip (chosen length)', run: record });

  // --- panel group -------------------------------------------------------------
  const btn = (text, fn, attrs = {}) => h('button', { type: 'button', onclick: fn, ...attrs }, text);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const linkRow = h('div', { class: 'share' }, btn('Copy link', copyLink), btn('Copy image', copyImage));
  if (canShare) linkRow.append(btn('Share…', shareNative));
  const sizes = h('div', { class: 'share-sizes' });
  for (const s of SIZES) sizes.append(btn(s[1], () => saveSized(s)));

  const body = h(
    'div',
    { class: 'share-body' },
    h('div', { class: 'share-group' }, summary, h('div', { class: 'share' }, resetBtn)),
    h('div', { class: 'share-group' }, linkRow, linkBox),
    h(
      'div',
      { class: 'share-group' },
      h('span', { class: 'share-label' }, 'Save a PNG'),
      sizes,
      h('div', { class: 'share' }, btn('PNG with no background', savePlain)),
    ),
    h('div', { class: 'share-group' }, h('span', { class: 'share-label' }, 'Clip length'), seg, h('div', { class: 'share' }, recordBtn)),
  );
  paintSummary();
  const section = ctx.addSection('Share this bot', body);
  if (section) cleanups.push(() => section.remove());

  // A link in the address bar wins over whatever the bot started as.
  loadHash(true);

  return () => {
    alive = false;
    cleanups.splice(0).reverse().forEach((f) => f());
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const u of urls) URL.revokeObjectURL(u);
    urls.clear();
  };
}
