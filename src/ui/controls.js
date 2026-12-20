import { PARAMS, SECTIONS, formatParam } from '../params.js';
import { ICONS } from './icons.js';
import { h, escapeHtml } from './dom.js';

let uid = 0;

/**
 * The Controls panel: feeling picker, toggles and sliders, bound to a bot.
 * Every group is a <details class="fold"> so a long panel stays scannable.
 * @returns {{ el: HTMLElement, open(): void, close(): void, toggle(): void, isOpen(): boolean, addSection(title: string, el: Node, opts?: { open?: boolean }): HTMLDetailsElement, destroy(): void }}
 */
export function createControls(host, bot, { onOpenChange, share, exportTools } = {}) {
  const id = `fb${++uid}`;
  const offs = [];
  const panel = h('aside', { class: 'panel', hidden: true, 'aria-label': 'Controls' });
  const body = h('div', { class: 'panel-body' });

  const chev = h('button', { class: 'icon-btn chev', title: 'Collapse', 'aria-expanded': 'true', html: ICONS.chevron });
  const close = h('button', { class: 'icon-btn', title: 'Close (C)', html: ICONS.close });
  chev.addEventListener('click', () => {
    const c = panel.classList.toggle('collapsed');
    chev.setAttribute('aria-expanded', String(!c));
    chev.title = c ? 'Expand' : 'Collapse';
  });
  close.addEventListener('click', () => api.close());
  panel.append(h('div', { class: 'panel-head' }, h('h2', {}, 'Controls'), chev, close), body);

  // --- Feeling picker (a popover list like a native menu) -------------------
  const selLabel = h('span', {}, bot.feeling.name);
  const selBtn = h('button', { class: 'select-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', id: `${id}-sel` }, selLabel);
  selBtn.insertAdjacentHTML('beforeend', ICONS.chevron);
  const menu = h('ul', { class: 'menu', role: 'listbox', hidden: true, tabindex: '-1', 'aria-labelledby': `${id}-sel` });
  let active = -1;

  function buildMenu() {
    menu.replaceChildren(
      ...bot.feelings.map((f) =>
        h('li', { role: 'option', 'data-i': f.index, 'aria-selected': String(f.index === bot.feeling.index), html: `<span>${escapeHtml(f.name)}</span>${ICONS.check}` }),
      ),
    );
  }
  function setActive(i) {
    active = i;
    [...menu.children].forEach((li, j) => li.classList.toggle('active', j === i));
  }
  function openMenu() {
    buildMenu();
    menu.hidden = false;
    selBtn.setAttribute('aria-expanded', 'true');
    // Place the current item over the button, like a macOS pop-up menu.
    const hostRect = host.getBoundingClientRect();
    const b = selBtn.getBoundingClientRect();
    const cur = menu.children[bot.feeling.index];
    const itemTop = cur ? cur.offsetTop : 0;
    const itemH = cur ? cur.offsetHeight : 34;
    let top = b.top - hostRect.top + b.height / 2 - itemTop - itemH / 2;
    top = Math.max(8, Math.min(top, hostRect.height - menu.offsetHeight - 8));
    const left = Math.min(b.left - hostRect.left - 6, hostRect.width - menu.offsetWidth - 8);
    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
    setActive(bot.feeling.index);
    menu.focus({ preventScroll: true });
  }
  function closeMenu(focusBtn = true) {
    if (menu.hidden) return;
    menu.hidden = true;
    selBtn.setAttribute('aria-expanded', 'false');
    if (focusBtn) selBtn.focus({ preventScroll: true });
  }
  selBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden ? openMenu() : closeMenu();
  });
  menu.addEventListener('pointermove', (e) => {
    const li = e.target.closest('li');
    if (li) setActive(Number(li.dataset.i));
  });
  menu.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    bot.setFeeling(Number(li.dataset.i));
    closeMenu();
  });
  menu.addEventListener('keydown', (e) => {
    const n = menu.children.length;
    if (e.key === 'ArrowDown') setActive((active + 1) % n);
    else if (e.key === 'ArrowUp') setActive((active - 1 + n) % n);
    else if (e.key === 'Enter' || e.key === ' ') {
      bot.setFeeling(active);
      closeMenu();
    } else if (e.key === 'Escape') closeMenu();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  const outside = (e) => {
    if (!menu.hidden && !e.composedPath().includes(menu) && !e.composedPath().includes(selBtn)) closeMenu(false);
  };
  document.addEventListener('pointerdown', outside, true);
  offs.push(() => document.removeEventListener('pointerdown', outside, true));

  /** A collapsible group in the panel body. */
  const fold = (label, open = true, ...kids) => {
    const d = h('details', { class: 'fold', open }, h('summary', {}, h('span', {}, label)), h('div', { class: 'fold-body' }, ...kids));
    d.querySelector('summary').insertAdjacentHTML('beforeend', ICONS.chevron);
    body.append(d);
    return d.lastElementChild;
  };

  // --- rows -----------------------------------------------------------------
  const sliders = {};
  const toggles = {};

  const toggleRow = (key, label, get, onFlip) => {
    const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!get()), id: `${id}-${key}`, 'aria-label': label });
    sw.addEventListener('click', () => onFlip(sw.getAttribute('aria-checked') !== 'true'));
    toggles[key] = sw;
    return h('div', { class: 'row toggle' }, h('label', { for: `${id}-${key}` }, label), sw);
  };

  const sliderRow = (p) => {
    const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: bot.get(p.key), id: `${id}-${p.key}` });
    const val = h('span', { class: 'val' }, formatParam(p.key, bot.get(p.key)));
    const paint = (v) => {
      input.style.setProperty('--p', `${((v - p.min) / (p.max - p.min)) * 100}%`);
      val.textContent = formatParam(p.key, v);
    };
    input.addEventListener('input', () => bot.set(p.key, input.value));
    paint(bot.get(p.key));
    sliders[p.key] = { input, paint };
    return h('div', { class: 'slider' }, h('div', { class: 'top' }, h('label', { for: input.id }, p.label), val), input);
  };

  SECTIONS.forEach((s, si) => {
    const group = fold(s.label, si === 0);
    if (s.id === 'feeling') {
      group.append(h('div', { class: 'row select' }, h('span', { class: 'label' }, 'Feeling (1 to 0, arrows)'), selBtn));
      group.append(toggleRow('thinking', 'Think it over (space)', () => bot.thinking, (v) => bot.setThinking(v)));
    }
    for (const p of PARAMS.filter((q) => q.section === s.id)) {
      group.append(p.type === 'toggle' ? toggleRow(p.key, p.label, () => bot.get(p.key), (v) => bot.set(p.key, v)) : sliderRow(p));
    }
  });

  if (share) {
    const png = h('button', { type: 'button' }, 'Save PNG');
    const clip = h('button', { type: 'button' }, 'Record clip');
    png.addEventListener('click', () => share.png());
    clip.addEventListener('click', () => share.clip());
    offs.push(bot.on('recording', (on) => {
      clip.disabled = on;
      clip.textContent = on ? 'Recording…' : 'Record clip';
    }));
    fold(
      'Share',
      false,
      h('div', { class: 'share' }, png, clip),
      h('div', { class: 'hint' }, 'S saves a PNG, R records a 6 second clip for X. C shows or hides this panel.'),
    );
  }

  if (exportTools) {
    const btn = (label, fn) => {
      const el = h('button', { type: 'button' }, label);
      el.addEventListener('click', fn);
      return el;
    };
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      file.value = '';
      if (f) exportTools.importFile(f);
    });
    fold(
      'Export',
      false,
      h(
        'div',
        { class: 'share export' },
        btn('Embed code', () => exportTools.code()),
        btn('Download config', () => exportTools.config()),
        btn('Import config', () => file.click()),
        btn('Sprite sheet', () => exportTools.sheet()),
      ),
      file,
      h('div', { class: 'hint' }, 'Embed code gives HTML, React or JavaScript for this exact bot. A config is a small JSON file you can load into any app with createFeelingBot(el, config).'),
    );
  }

  // --- keep in sync with the bot --------------------------------------------
  offs.push(
    bot.on('feeling', (f) => {
      selLabel.textContent = f.name;
      if (!menu.hidden) buildMenu();
    }),
    bot.on('thinking', (v) => toggles.thinking.setAttribute('aria-checked', String(v))),
    bot.on('param', ({ key, value }) => {
      if (sliders[key]) {
        if (Number(sliders[key].input.value) !== value) sliders[key].input.value = value;
        sliders[key].paint(value);
      }
      if (toggles[key]) toggles[key].setAttribute('aria-checked', String(value));
    }),
  );

  const api = {
    el: panel,
    menu,
    isOpen: () => !panel.hidden,
    open() {
      if (!panel.hidden) return;
      panel.hidden = false;
      onOpenChange?.(true);
    },
    close() {
      if (panel.hidden) return;
      closeMenu(false);
      panel.hidden = true;
      onOpenChange?.(false);
    },
    toggle() {
      panel.hidden ? api.open() : api.close();
    },
    closeMenu,
    /** Add a collapsible group to the end of the panel. Returns its <details>. */
    addSection(title, el, { open = false } = {}) {
      const inner = fold(title, open, el);
      return inner.parentElement;
    },
    destroy() {
      offs.forEach((f) => f());
      panel.remove();
      menu.remove();
    },
  };
  return api;
}
