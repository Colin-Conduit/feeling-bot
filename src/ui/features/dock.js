// The dock: one floating toolbar at the bottom centre. It lists whatever
// commands are registered (never hard-codes another feature) and looks them up
// by id when clicked, so a command that is missing simply has no button.
import { h } from '../dom.js';
import { ICONS } from '../icons.js';

export const name = 'dock';

export const css = /* css */ `
.dock { position: absolute; z-index: 10; bottom: 16px; left: 50%; transform: translateX(-50%); max-width: calc(100% - 16px);
  display: flex; align-items: center; gap: 2px; padding: 4px; background: var(--fb-surface); color: var(--fb-text);
  border: 1px solid var(--fb-border); border-radius: 999px; box-shadow: var(--fb-shadow);
  transition: opacity .35s ease; }
.dock[hidden] { display: none; }
.dock.dock-idle { opacity: 0; }
.dock.dock-sheet { opacity: 0; visibility: hidden; pointer-events: none; }
.dock-btn { position: relative; flex: none; width: 36px; height: 36px; border: 0; border-radius: 999px; background: transparent; color: var(--fb-text);
  display: grid; place-items: center; padding: 0; cursor: pointer; transition: background-color .15s ease, color .15s ease, transform .1s ease; }
.dock-btn:hover { background: var(--fb-surface-2); }
.dock-btn:active { background: var(--fb-hover); transform: scale(.94); }
.dock-btn:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 1px; }
.dock-btn svg { width: 18px; height: 18px; }
.dock-btn[aria-pressed="true"] { background: var(--fb-strong); color: var(--fb-on-strong); }
.dock-name { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px 0 12px; border: 0; border-radius: 999px;
  background: var(--fb-surface-2); color: var(--fb-text); font-size: 14px; font-weight: 500; white-space: nowrap; cursor: pointer;
  min-width: 96px; justify-content: center; transition: background-color .15s ease; }
button.dock-name:hover { background: var(--fb-hover); }
span.dock-name { cursor: default; }
.dock-name:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 1px; }
.dock-dot { width: 10px; height: 10px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); transition: background-color .25s ease; }
.dock-label { transition: opacity .14s ease, transform .14s ease; }
.dock-label.swap { opacity: 0; transform: translateY(3px); }
.dock-sep { flex: none; width: 1px; height: 20px; background: var(--fb-border); margin: 0 4px; }
.dock-rec { display: none; width: 9px; height: 9px; border-radius: 50%; background: #e5372f; animation: dock-pulse 1s ease-in-out infinite; }
.dock-btn.recording .dock-rec { display: block; }
.dock-btn.recording svg { display: none; }
@keyframes dock-pulse { 50% { opacity: .3; transform: scale(.8); } }

/* Lift the toast clear of the dock, and drop the opener the dock replaces. */
:host .toast { bottom: 84px; }
:host .opener { display: none; }

/* Zen: hide every bit of UI. The dock feature owns this attribute. */
:host([zen]) .dock, :host([zen]) .panel, :host([zen]) .opener, :host([zen]) .heading, :host([zen]) .arrows {
  opacity: 0; visibility: hidden; pointer-events: none; }

@media (max-width: 520px) {
  .dock { left: 8px; right: 8px; transform: none; width: auto; max-width: none; justify-content: flex-start; overflow-x: auto;
    scrollbar-width: none; overscroll-behavior-x: contain; bottom: max(12px, env(safe-area-inset-bottom)); border-radius: 26px; }
  .dock::-webkit-scrollbar { display: none; }
  .dock-btn { width: 44px; height: 44px; }
  .dock-name { height: 44px; }
  .dock-sep { margin: 0 2px; }
  :host .toast { bottom: 84px; }
}
@media (prefers-reduced-motion: reduce) {
  .dock-rec { animation: none; }
}
`;

// Buttons in order. `id` is the command, `icon` an ICONS key, `label` the tooltip.
// 'name' is the feeling pill and 'sep' a divider.
const ITEMS = [
  { id: 'feeling.prev', icon: 'left', label: 'Previous feeling' },
  { type: 'name' },
  { id: 'feeling.next', icon: 'right', label: 'Next feeling' },
  { type: 'sep' },
  { id: 'thinking.toggle', icon: 'think', label: 'Think it over', pressed: 'thinking' },
  { id: 'gallery.random', icon: 'dice', label: 'Random feeling' },
  { id: 'editor.open', icon: 'sliders', label: 'Design a feeling' },
  { id: 'assistant.focus', icon: 'chat', label: 'Talk to the bot' },
  { id: 'audio.mic', icon: 'mic', label: 'Microphone' },
  { type: 'sep' },
  { id: 'theme.cycle', icon: 'palette', label: 'Change theme' },
  { id: 'share.png', icon: 'camera', label: 'Save PNG' },
  { id: 'share.clip', icon: 'record', label: 'Record a clip', recording: true },
  { id: 'share.link', icon: 'link', label: 'Copy link' },
  { id: 'view.fullscreen', icon: 'expand', label: 'Full screen' },
  { id: 'palette.open', icon: 'search', label: 'Search every action' },
  { id: 'controls.toggle', icon: 'panel', label: 'Controls' },
];

const shortcutOf = (cmd) => (cmd.keys ? cmd.keys : cmd.key ? cmd.key.toUpperCase() : '');

export function mount(ctx) {
  const { host, root, bot, commands } = ctx;
  const offs = [];
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dock = h('div', { class: 'dock', role: 'toolbar', 'aria-label': 'Bot tools' });
  root.append(dock);

  let recording = false;
  let labelEl = null;
  let dotEl = null;
  let swapTimer = 0;

  const run = (id) => commands.run(id) || false;

  // --- the buttons ---------------------------------------------------------
  function paintName() {
    if (dotEl) dotEl.style.background = bot.feelingDef()?.colors?.base || 'var(--fb-muted)';
    if (labelEl) labelEl.textContent = bot.feeling.name;
  }

  function build() {
    const has = (id) => !!commands.get(id) && commands.list().some((c) => c.id === id);
    dock.textContent = '';
    labelEl = dotEl = null;
    let lastSep = true; // no divider at the start, and never two in a row
    const pending = [];
    for (const item of ITEMS) {
      if (item.type === 'sep') {
        if (!lastSep) pending.push(h('span', { class: 'dock-sep', role: 'separator', 'aria-orientation': 'vertical' }));
        lastSep = true;
        continue;
      }
      if (item.type === 'name') {
        dotEl = h('span', { class: 'dock-dot' });
        labelEl = h('span', { class: 'dock-label' });
        const inner = [dotEl, labelEl];
        let pill;
        if (has('gallery.open')) {
          const cmd = commands.get('gallery.open');
          const sc = shortcutOf(cmd);
          pill = h('button', { class: 'dock-name', type: 'button', title: `Feeling gallery${sc ? ` (${sc})` : ''}`, 'aria-label': `Open the feeling gallery${sc ? ` (${sc})` : ''}`, 'data-cmd': 'gallery.open' }, ...inner);
        } else {
          pill = h('span', { class: 'dock-name', role: 'status' }, ...inner);
        }
        pending.push(pill);
        paintName();
        lastSep = false;
        continue;
      }
      if (!has(item.id)) continue;
      let icon = item.icon;
      if (item.id === 'view.fullscreen' && document.fullscreenElement === host) icon = 'compress';
      const cmd = commands.get(item.id);
      const sc = shortcutOf(cmd);
      const tip = `${item.label}${sc ? ` (${sc})` : ''}`;
      const btn = h('button', { class: 'dock-btn', type: 'button', title: tip, 'aria-label': tip, 'data-cmd': item.id, html: ICONS[icon] });
      if (item.pressed) btn.setAttribute('aria-pressed', String(!!bot.thinking));
      if (item.recording) {
        btn.append(h('span', { class: 'dock-rec' }));
        btn.classList.toggle('recording', recording);
      }
      pending.push(btn);
      lastSep = false;
    }
    // Trim a trailing divider.
    while (pending.length && pending[pending.length - 1].classList.contains('dock-sep')) pending.pop();
    dock.append(...pending);
    place();
  }

  // Keep focus on the page so Space still means "think it over".
  dock.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  dock.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cmd]');
    if (!btn) return;
    run(btn.dataset.cmd);
  });

  // Rebuild once per frame when commands come and go.
  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      build();
    });
  };
  offs.push(commands.onChange(schedule));

  // --- bot state -------------------------------------------------------------
  offs.push(
    bot.on('feeling', (f) => {
      clearTimeout(swapTimer);
      labelEl?.classList.add('swap');
      swapTimer = setTimeout(() => {
        if (labelEl) {
          labelEl.textContent = f.name;
          labelEl.classList.remove('swap');
        }
        paintName();
      }, 140);
      if (dotEl) dotEl.style.background = bot.feelingDef(f.id)?.colors?.base || 'var(--fb-muted)';
    }),
    bot.on('thinking', (v) => dock.querySelector('[data-cmd="thinking.toggle"]')?.setAttribute('aria-pressed', String(!!v))),
    bot.on('recording', (v) => {
      recording = !!v;
      dock.querySelector('[data-cmd="share.clip"]')?.classList.toggle('recording', recording);
    }),
  );
  offs.push(() => clearTimeout(swapTimer));

  // --- position: under the bot's head, never under the panel -----------------
  const isPhone = () => host.clientWidth <= 520;
  function place() {
    const L = bot.layout;
    if (isPhone()) {
      dock.style.left = '';
      dock.style.transform = '';
    } else {
      const total = host.clientWidth;
      const right = Math.max(0, total - (L.inset || 0)); // free width left of the panel
      const half = dock.offsetWidth / 2;
      const min = 8 + half;
      const max = Math.max(min, right - 8 - half);
      const x = Math.min(max, Math.max(min, L.headX || total / 2));
      dock.style.left = `${Math.round(x)}px`;
      dock.style.transform = 'translateX(-50%)';
    }
    const sheet = isPhone() && !!ctx.controls?.isOpen?.();
    dock.classList.toggle('dock-sheet', sheet);
  }
  offs.push(bot.on('layout', place));
  const mo = new MutationObserver(place);
  mo.observe(host, { attributes: true, attributeFilter: ['controls'] });
  offs.push(() => mo.disconnect());
  const ro = new ResizeObserver(place);
  ro.observe(host);
  offs.push(() => ro.disconnect());

  // --- auto-hide ------------------------------------------------------------
  let idleTimer = 0;
  let focusInside = false;
  const wake = () => {
    dock.classList.remove('dock-idle');
    clearTimeout(idleTimer);
    if (reduced() || focusInside || host.hasAttribute('zen')) return;
    idleTimer = setTimeout(() => {
      if (!focusInside && !reduced()) dock.classList.add('dock-idle');
    }, 4000);
  };
  dock.addEventListener('focusin', () => {
    focusInside = true;
    wake();
  });
  dock.addEventListener('focusout', () => {
    focusInside = false;
    wake();
  });
  host.addEventListener('pointermove', wake);
  window.addEventListener('keydown', wake, true);
  offs.push(() => {
    host.removeEventListener('pointermove', wake);
    window.removeEventListener('keydown', wake, true);
    clearTimeout(idleTimer);
  });
  wake();

  // --- own commands ----------------------------------------------------------
  const canFull = () => typeof host.requestFullscreen === 'function' && document.fullscreenEnabled !== false;
  offs.push(
    commands.register({
      id: 'view.fullscreen',
      title: 'Full screen',
      group: 'View',
      key: 'f',
      when: canFull,
      run: () => {
        const p = document.fullscreenElement ? document.exitFullscreen() : host.requestFullscreen();
        Promise.resolve(p).catch(() => ctx.toast('Full screen is not available here'));
      },
    }),
  );
  const onFull = () => schedule();
  document.addEventListener('fullscreenchange', onFull);
  offs.push(() => document.removeEventListener('fullscreenchange', onFull));

  let zenAt = 0;
  const setZen = (on) => {
    host.toggleAttribute('zen', on);
    if (on) {
      zenAt = performance.now();
      ctx.toast('Press H to show the UI again');
    } else wake();
  };
  offs.push(
    commands.register({
      id: 'view.zen',
      title: 'Hide or show all the UI',
      group: 'View',
      key: 'h',
      run: () => setZen(!host.hasAttribute('zen')),
    }),
  );
  // Zen exits: the pointer reaches the bottom edge, or Escape.
  const onMove = (e) => {
    if (!host.hasAttribute('zen') || performance.now() - zenAt < 800) return;
    const r = host.getBoundingClientRect();
    if (e.clientY >= r.bottom - 24) setZen(false);
  };
  const onEsc = (e) => {
    if (e.key === 'Escape' && host.hasAttribute('zen')) setZen(false);
  };
  host.addEventListener('pointermove', onMove);
  window.addEventListener('keydown', onEsc);
  offs.push(() => {
    host.removeEventListener('pointermove', onMove);
    window.removeEventListener('keydown', onEsc);
  });

  build();
  return () => {
    cancelAnimationFrame(raf);
    offs.forEach((f) => f());
    host.removeAttribute('zen');
    dock.remove();
  };
}
