import { createFeelingBot } from './bot.js';
import { createControls } from './ui/controls.js';
import { CSS, TITLE_FONT, ensureFont } from './ui/styles.js';
import { ICONS } from './ui/icons.js';
import { PARAMS } from './params.js';
import { normalizeConfig, embedCode, toSafeJson } from './config.js';

const PKG_VERSION = typeof __FEELING_BOT_VERSION__ === 'string' ? __FEELING_BOT_VERSION__ : 'latest';
const FORMATS = [
  ['html', 'HTML'],
  ['react', 'React'],
  ['js', 'JavaScript'],
  ['json', 'JSON config'],
];

const PANEL_SPACE = 340 + 32; // panel width plus its margins

const isTyping = (el) =>
  el && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'range'));

/** Save a Blob as a file. */
export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/**
 * <feeling-bot> — the bot as an element.
 *
 * Attributes:
 *   feeling="calm"        starting feeling (id or name)
 *   thinking              show the small ball
 *   heading               show the feeling name as a title (implies page framing)
 *   arrows                show ← → buttons under the title
 *   controls="open|closed" add the Controls panel (open by default; closed adds a small opener)
 *   keyboard              listen to keys on the whole page (1-0, arrows, space, C, S, R)
 *   share                 add Save PNG / Record clip to the panel
 *   export                add Embed code / config / sprite sheet tools to the panel
 *
 * A config can also sit inside the element (it is read once, when connected):
 *   <feeling-bot><script type="application/json">{ "feeling": "warm" }</script></feeling-bot>
 *   framing="page|portrait"
 *   param-<name>="value"  any parameter, e.g. param-colour-flow="2.1"
 */
export class FeelingBotElement extends HTMLElement {
  static get observedAttributes() {
    return ['feeling', 'thinking', 'controls', ...PARAMS.map((p) => `param-${kebab(p.key)}`)];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._offs = [];
  }

  /** The bot API (see createFeelingBot). Null until connected. */
  get bot() {
    return this._bot || null;
  }

  get feeling() {
    return this._bot ? this._bot.feeling.name : this.getAttribute('feeling');
  }
  set feeling(v) {
    this.setAttribute('feeling', v);
  }
  get thinking() {
    return this.hasAttribute('thinking');
  }
  set thinking(v) {
    this.toggleAttribute('thinking', !!v);
  }

  connectedCallback() {
    if (this._bot) return;
    ensureFont();
    const root = this.shadowRoot;
    root.innerHTML = `<style>${CSS}</style><div class="stage" part="stage"></div>`;
    const stage = root.querySelector('.stage');
    const heading = this.hasAttribute('heading');
    const inline = this._inlineConfig();
    const params = { ...inline.params };
    for (const p of PARAMS) {
      const a = this.getAttribute(`param-${kebab(p.key)}`);
      if (a != null) params[p.key] = p.type === 'toggle' ? a !== 'false' : a;
    }
    const bot = createFeelingBot(stage, {
      feelings: inline.feelings,
      feeling: this.getAttribute('feeling') || inline.feeling || 0,
      thinking: this.hasAttribute('thinking') || inline.thinking === true,
      framing: this.getAttribute('framing') || (heading ? 'page' : 'portrait'),
      params,
    });
    this._bot = bot;

    if (heading) this._buildHeading(root, bot);
    if (this.hasAttribute('controls')) this._buildControls(root, bot);
    if (this.hasAttribute('keyboard')) this._bindKeys(bot);

    this._offs.push(
      bot.on('feeling', (f) => {
        this._quiet(() => this.setAttribute('feeling', f.id));
        this.dispatchEvent(new CustomEvent('feelingchange', { detail: f }));
      }),
      bot.on('thinking', (v) => {
        this._quiet(() => this.toggleAttribute('thinking', v));
        this.dispatchEvent(new CustomEvent('thinkingchange', { detail: v }));
      }),
      bot.on('param', (d) => this.dispatchEvent(new CustomEvent('paramchange', { detail: d }))),
    );
  }

  disconnectedCallback() {
    clearTimeout(this._toastTimer);
    this._offs.forEach((f) => f());
    this._offs = [];
    this._controls?.destroy();
    this._bot?.destroy();
    this._bot = null;
    this._controls = null;
    this._dialog = null;
    this.shadowRoot.innerHTML = '';
  }

  attributeChangedCallback(name, _old, value) {
    const bot = this._bot;
    if (!bot || this._silent) return;
    if (name === 'feeling' && value) bot.setFeeling(value);
    else if (name === 'thinking') bot.setThinking(value !== null);
    else if (name === 'controls' && this._controls) value === 'closed' ? this._controls.close() : this._controls.open();
    else if (name.startsWith('param-') && value != null) {
      const key = camel(name.slice(6));
      bot.set(key, value);
    }
  }

  /** A config inside the element, as <script type="application/json">. */
  _inlineConfig() {
    const script = [...this.children].find((c) => c.tagName === 'SCRIPT' && c.type === 'application/json');
    if (!script) return {};
    try {
      return normalizeConfig(script.textContent);
    } catch (err) {
      console.warn(err.message);
      return {};
    }
  }

  _quiet(fn) {
    this._silent = true;
    try {
      fn();
    } finally {
      this._silent = false;
    }
  }

  _buildHeading(root, bot) {
    const wrap = document.createElement('div');
    wrap.className = 'heading';
    wrap.innerHTML = `<h1 class="title" part="title" aria-live="polite"></h1>`;
    const title = wrap.firstElementChild;
    title.textContent = bot.feeling.name;
    root.append(wrap);
    this._title = title;

    let arrows = null;
    if (this.hasAttribute('arrows')) {
      arrows = document.createElement('div');
      arrows.className = 'arrows';
      arrows.setAttribute('part', 'arrows');
      arrows.style.position = 'absolute';
      arrows.innerHTML = `<button class="arrow" aria-label="Previous feeling">${ICONS.left}</button><button class="arrow" aria-label="Next feeling">${ICONS.right}</button>`;
      const [prev, next] = arrows.children;
      // Keep focus off the arrows so space still means "think it over".
      for (const b of [prev, next]) b.addEventListener('pointerdown', (e) => e.preventDefault());
      prev.addEventListener('click', () => bot.prev());
      next.addEventListener('click', () => bot.next());
      root.append(arrows);
    }

    let swapTimer = 0;
    this._offs.push(() => clearTimeout(swapTimer));
    this._offs.push(
      bot.on('feeling', (f) => {
        clearTimeout(swapTimer);
        title.classList.add('swap');
        swapTimer = setTimeout(() => {
          title.textContent = f.name;
          title.classList.remove('swap');
        }, 140);
      }),
    );

    const place = (L) => {
      const s = L.scale;
      const size = Math.round(92 * s);
      title.style.fontSize = `${size}px`;
      if (L.compact) {
        wrap.style.cssText = `left:${L.headX}px;top:${L.headY - L.unit * 2.05}px;right:auto;transform:translate(-50%,-50%);align-items:center`;
        if (arrows) arrows.style.cssText = `position:absolute;left:${L.headX}px;top:${L.headY - L.unit * 2.05 + size * 0.62}px;transform:translateX(-50%)`;
        return;
      }
      const titleRight = L.headX - 242 * s;
      wrap.style.cssText = `right:${L.width - titleRight}px;top:${L.headY - 70 * s}px`;
      if (arrows) {
        const b = Math.round(32 * Math.max(0.85, Math.min(1.15, s)));
        arrows.style.cssText = `position:absolute;right:${L.width - titleRight - 6 * s}px;top:${L.headY + 6 * s - b / 2}px;gap:${Math.round(50 * s - b)}px`;
        for (const btn of arrows.children) btn.style.width = btn.style.height = `${b}px`;
      }
    };
    this._layout = bot.layout;
    place(bot.layout);
    this._offs.push(
      bot.on('layout', (L) => {
        this._layout = L;
        place(L);
      }),
    );
  }

  _buildControls(root, bot) {
    const opener = document.createElement('button');
    opener.className = 'opener';
    opener.innerHTML = `Controls <kbd>C</kbd>`;
    const share = this.hasAttribute('share') ? { png: () => this.savePng(), clip: () => this.recordClip() } : null;
    const syncInset = (open) => bot.setInset(open && this.clientWidth > 520 ? PANEL_SPACE : 0);
    const exportTools = this.hasAttribute('export')
      ? {
          code: () => this.openExport(),
          config: () => this.downloadConfig(),
          importFile: (f) => this.importConfig(f).catch(() => {}),
          sheet: () => this.saveSheet(),
        }
      : null;
    const controls = createControls(this, bot, {
      share,
      exportTools,
      onOpenChange: (open) => {
        opener.hidden = open;
        syncInset(open);
        this._quiet(() => this.setAttribute('controls', open ? 'open' : 'closed'));
      },
    });
    opener.addEventListener('click', () => controls.open());
    root.append(controls.el, controls.menu, opener);
    this._controls = controls;
    if (this.getAttribute('controls') !== 'closed') controls.open();
    else opener.hidden = false;
  }

  _bindKeys(bot) {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.composedPath()[0];
      if (isTyping(target)) return;
      const k = e.key;
      if (/^[0-9]$/.test(k)) {
        const i = k === '0' ? 9 : Number(k) - 1;
        if (i < bot.feelings.length) bot.setFeeling(i);
      } else if ((k === 'ArrowRight' || k === 'ArrowLeft') && !(target?.tagName === 'INPUT' && target.type === 'range')) {
        k === 'ArrowRight' ? bot.next() : bot.prev();
      } else if (k === ' ' || k === 'Spacebar') {
        if (target?.tagName === 'BUTTON' || target?.getAttribute?.('role') === 'listbox') return;
        bot.toggleThinking();
      } else if ((k === 'c' || k === 'C') && this._controls) this._controls.toggle();
      else if ((k === 's' || k === 'S') && this.hasAttribute('share')) this.savePng();
      else if ((k === 'r' || k === 'R') && this.hasAttribute('share')) this.recordClip();
      else if ((k === 'e' || k === 'E') && this.hasAttribute('export')) this.openExport();
      else if (k === 'Escape' && this._dialog && !this._dialog.hidden) this.closeExport();
      else if (k === 'Escape' && this._controls) this._controls.closeMenu(false);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    this._offs.push(() => window.removeEventListener('keydown', onKey));
  }

  /** Draws the title onto captured frames, so a PNG or clip reads on its own. */
  _overlay() {
    if (!this._title) return null;
    return (ctx, w, h, L) => {
      const pr = L.pixelRatio;
      const s = L.scale;
      ctx.save();
      ctx.fillStyle = '#0a0a0a';
      ctx.font = `${92 * s * pr}px ${TITLE_FONT}`;
      ctx.textBaseline = 'middle';
      if (L.compact) {
        ctx.textAlign = 'center';
        ctx.fillText(this._bot.feeling.name, L.headX * pr, (L.headY - L.unit * 2.05) * pr);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(this._bot.feeling.name, (L.headX - 242 * s) * pr, (L.headY - 62 * s) * pr);
      }
      ctx.restore();
    };
  }

  _toast(text) {
    let t = this.shadowRoot.querySelector('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast';
      t.setAttribute('role', 'status');
      this.shadowRoot.append(t);
    }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /** This bot as a config (see createFeelingBot). */
  toConfig() {
    return this._bot ? this._bot.toConfig() : null;
  }

  /** Load a config: an object, JSON text, or a File / Blob holding JSON. */
  async importConfig(input) {
    if (!this._bot) return;
    try {
      let value = input;
      if (typeof Blob !== 'undefined' && input instanceof Blob) {
        if (input.size > 256 * 1024) throw new Error('feeling-bot: config is too large');
        value = await input.text();
      }
      if (!this._bot) return;
      this._bot.applyConfig(value);
      this._toast(`Loaded ${this._bot.feelings.length} feelings`);
    } catch (err) {
      this._toast(String(err.message || err).replace('feeling-bot: ', ''));
      throw err;
    }
  }

  /** Save this bot's config as feeling-bot.json. */
  downloadConfig() {
    if (!this._bot) return;
    download(new Blob([toSafeJson(this._bot.toConfig()) + '\n'], { type: 'application/json' }), 'feeling-bot.json');
    this._toast('Saved config');
  }

  /** Save a PNG sprite sheet with every feeling. */
  async saveSheet(opts) {
    if (!this._bot || this._sheeting) return;
    this._sheeting = true;
    this._toast('Drawing every feeling…');
    try {
      const blob = await this._bot.sheet(opts);
      if (!this._bot) return;
      download(blob, 'feeling-bot-feelings.png');
      this._toast('Saved sprite sheet');
    } catch (err) {
      if (this._bot) this._toast(String(err.message || err).replace('feeling-bot: ', ''));
    } finally {
      this._sheeting = false;
    }
  }

  /** Show ready-to-paste code for this bot. */
  openExport(format = 'html') {
    if (!this._bot) return;
    if (!this._dialog) this._buildDialog();
    this._showFormat(format);
    this._dialog.hidden = false;
    this._dialog.querySelector('textarea').focus({ preventScroll: true });
  }

  closeExport() {
    if (this._dialog) this._dialog.hidden = true;
  }

  _buildDialog() {
    const back = document.createElement('div');
    back.className = 'dialog-backdrop';
    back.hidden = true;
    const box = document.createElement('div');
    box.className = 'dialog';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Export');
    const head = document.createElement('div');
    head.className = 'dialog-head';
    const h2 = document.createElement('h2');
    h2.textContent = 'Use this bot in your app';
    const close = document.createElement('button');
    close.className = 'icon-btn';
    close.title = 'Close (Esc)';
    close.innerHTML = ICONS.close;
    close.addEventListener('click', () => this.closeExport());
    head.append(h2, close);
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of FORMATS) {
      const t = document.createElement('button');
      t.type = 'button';
      t.setAttribute('role', 'tab');
      t.dataset.format = id;
      t.textContent = label;
      t.addEventListener('click', () => this._showFormat(id));
      tabs.append(t);
    }
    const text = document.createElement('textarea');
    text.readOnly = true;
    text.spellcheck = false;
    text.setAttribute('aria-label', 'Code');
    const actions = document.createElement('div');
    actions.className = 'share';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy';
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text.value);
      } catch {
        text.select();
        document.execCommand?.('copy');
      }
      this._toast('Copied');
    });
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Download';
    save.addEventListener('click', () => {
      const f = this._format;
      const name = { html: 'feeling-bot.html', react: 'FeelingBot.jsx', js: 'feeling-bot.js', json: 'feeling-bot.json' }[f];
      const type = { html: 'text/html', react: 'text/javascript', js: 'text/javascript', json: 'application/json' }[f];
      download(new Blob([text.value], { type }), name);
    });
    actions.append(copy, save);
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'The code carries this bot\'s feeling, Controls values and any custom feelings. Change the size to fit your layout.';
    box.append(head, tabs, text, actions, hint);
    back.append(box);
    back.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      this.closeExport();
    });
    back.addEventListener('pointerdown', (e) => {
      if (e.target === back) this.closeExport();
    });
    this.shadowRoot.append(back);
    this._dialog = back;
  }

  _showFormat(format) {
    this._format = format;
    for (const t of this._dialog.querySelectorAll('[role="tab"]')) t.setAttribute('aria-selected', String(t.dataset.format === format));
    this._dialog.querySelector('textarea').value = embedCode(this._bot.toConfig(), format, { version: PKG_VERSION });
  }

  /** Save the current frame as a PNG. */
  async savePng() {
    if (!this._bot) return;
    try {
      const id = this._bot.feeling.id;
      const blob = await this._bot.snapshot({ overlay: this._overlay() });
      if (!this._bot) return;
      download(blob, `feeling-bot-${id}.png`);
      this._toast('Saved PNG');
    } catch (err) {
      if (this._bot) this._toast(String(err.message || err).replace('feeling-bot: ', ''));
    }
  }

  /** Record a short clip (MP4 where the browser can, else WebM). */
  async recordClip(seconds = 6) {
    if (!this._bot || this._recording) return;
    this._recording = true;
    this._toast(`Recording ${seconds} s…`);
    try {
      const id = this._bot.feeling.id;
      const blob = await this._bot.record({ seconds, overlay: this._overlay() });
      if (!this._bot) return;
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      download(blob, `feeling-bot-${id}.${ext}`);
      this._toast(`Saved ${ext.toUpperCase()} clip`);
    } catch (err) {
      if (this._bot) this._toast(String(err.message || err).replace('feeling-bot: ', ''));
    } finally {
      this._recording = false;
    }
  }
}

function kebab(s) {
  return s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}
function camel(s) {
  return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

if (typeof customElements !== 'undefined' && !customElements.get('feeling-bot')) {
  customElements.define('feeling-bot', FeelingBotElement);
}
