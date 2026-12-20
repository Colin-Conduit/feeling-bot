// The feeling gallery: a modal grid of every feeling, with search, filters,
// favourites, recents and live preview on hover or arrow keys.
import { h } from '../dom.js';
import { FEELINGS } from '../../feelings.js';

export const name = 'gallery';

export const css = `
.gallery-backdrop { position: absolute; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center; padding: 16px;
  background: var(--fb-backdrop); opacity: 0; pointer-events: none; transition: opacity .16s ease; }
.gallery-backdrop.open { opacity: 1; pointer-events: auto; }
.gallery-backdrop[hidden] { display: none; }
.gallery-dialog { width: min(780px, 100%); height: min(640px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 16px 18px 14px;
  background: var(--fb-surface); color: var(--fb-text); border: 1px solid var(--fb-border); border-radius: calc(var(--fb-radius) + 2px);
  box-shadow: var(--fb-shadow); transform: scale(.97); transition: transform .16s ease; }
.gallery-backdrop.open .gallery-dialog { transform: none; }
.gallery-top { display: flex; align-items: center; gap: 8px; }
.gallery-search { flex: 1; min-width: 0; height: 38px; padding: 0 12px; font: inherit; font-size: 15px; color: var(--fb-text); background: var(--fb-surface-2);
  border: 1px solid var(--fb-border); border-radius: 10px; }
.gallery-search::placeholder { color: var(--fb-muted); }
.gallery-search:focus-visible, .gallery-close:focus-visible, .gallery-chip:focus-visible, .gallery-pick:focus-visible,
.gallery-star:focus-visible, .gallery-del:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; }
.gallery-close { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent;
  color: var(--fb-text); font: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
.gallery-close:hover { background: var(--fb-surface-2); }
.gallery-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.gallery-chip { height: 30px; padding: 0 12px; font: inherit; font-size: 13px; color: var(--fb-text); background: transparent;
  border: 1px solid var(--fb-border); border-radius: 999px; cursor: pointer; }
.gallery-chip:hover { background: var(--fb-surface-2); }
.gallery-chip[aria-pressed="true"] { background: var(--fb-strong); color: var(--fb-on-strong); border-color: var(--fb-strong); }
.gallery-count { margin-left: auto; font-size: 12px; color: var(--fb-muted); }
.gallery-grid { flex: 1; min-height: 0; overflow-y: auto; display: grid; gap: 10px; align-content: start; padding: 4px;
  grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); }
.gallery-card { position: relative; }
.gallery-pick { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 8px 10px; font: inherit; color: var(--fb-text);
  background: var(--fb-surface-2); border: 1px solid var(--fb-border); border-radius: 12px; cursor: pointer; }
.gallery-pick:hover { border-color: var(--fb-muted); }
.gallery-card.current .gallery-pick { border-color: var(--fb-accent); box-shadow: 0 0 0 2px var(--fb-accent); }
.gallery-swatch { position: relative; display: block; width: 64px; height: 64px; border-radius: 50%; overflow: hidden; border: 1px solid var(--fb-border); }
.gallery-eye { position: absolute; background: #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0,0,0,.18); }
.gallery-label { width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 0; font-size: 13px; }
.gallery-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gallery-key { flex: none; min-width: 16px; padding: 0 4px; font-size: 11px; line-height: 16px; text-align: center; color: var(--fb-muted);
  border: 1px solid var(--fb-border); border-radius: 4px; }
.gallery-star, .gallery-del { position: absolute; top: 4px; min-width: 28px; height: 28px; display: grid; place-items: center; padding: 0; font: inherit;
  color: var(--fb-muted); background: transparent; border: 0; border-radius: 8px; cursor: pointer; }
.gallery-star { right: 4px; font-size: 16px; }
.gallery-star:hover, .gallery-del:hover { background: var(--fb-surface); color: var(--fb-text); }
.gallery-star[aria-pressed="true"] { color: var(--fb-text); }
.gallery-del { left: 4px; padding: 0 6px; font-size: 14px; }
.gallery-del.confirm { background: var(--fb-strong); color: var(--fb-on-strong); font-size: 12px; }
.gallery-empty { grid-column: 1 / -1; padding: 36px 0; text-align: center; font-size: 14px; color: var(--fb-muted); }
.gallery-empty small { display: block; margin-top: 6px; font-size: 12px; }
@media (max-width: 520px) {
  .gallery-backdrop { padding: 8px; }
  .gallery-dialog { height: 100%; padding: 12px; }
  .gallery-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .gallery-backdrop, .gallery-dialog { transition: none; transform: none; }
}
`;

const EMPTY_HINT = {
  fav: 'Star a feeling to find it here.',
  recent: 'Feelings you pick show up here.',
  custom: 'Feelings you add show up here.',
};
const FILTERS = [['all', 'All'], ['fav', 'Favourites'], ['recent', 'Recent'], ['custom', 'Custom']];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const idList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

/** A small face in the feeling's own colours: blobs for the layers, a stripe for the band, two eyes. */
function makeSwatch(def) {
  const c = def.colors;
  const sw = h('span', { class: 'gallery-swatch', 'aria-hidden': 'true' });
  const spots = [[24, 26], [76, 30], [28, 78], [78, 76]];
  const parts = [];
  if (c.band && num(c.band.amount, 0) > 0.15) parts.push(`linear-gradient(155deg, transparent 38%, ${c.band.color} 42%, ${c.band.color} 52%, transparent 56%)`);
  spots.forEach(([x, y], i) => {
    const col = c.layers[i]?.color;
    if (col) parts.push(`radial-gradient(circle at ${x}% ${y}%, ${col} 0, transparent 52%)`);
  });
  parts.push(c.base);
  sw.style.background = parts.join(', ');
  const e = def.eyes;
  const k = 60; // head units to swatch pixels
  for (const side of [-1, 1]) {
    const size = num(side < 0 ? e.left : e.right, 1);
    const w = clamp(e.width * 2 * k * size, 6, 22);
    const hgt = clamp(e.height * 2 * k * size, 6, 24);
    const eye = h('span', { class: 'gallery-eye' });
    eye.style.width = `${w}px`;
    eye.style.height = `${hgt}px`;
    eye.style.left = `${32 + (side * e.x + e.gazeX) * k - w / 2}px`;
    eye.style.top = `${32 - (e.y + e.gazeY) * k - hgt / 2}px`;
    eye.style.transform = `rotate(${(-side * num(e.tilt, 0) * 180) / Math.PI}deg)`;
    // Lid lines in eye units: 1 is the top of the eye, 2 means no lid.
    const top = clamp((1 - num(e.lid, 2)) / 2, 0, 1);
    const slope = num(e.lidSlope, 0) * 0.25;
    const bottom = clamp((1 - num(e.lower, -2)) / 2, 0, 1);
    if (e.lid < 2 || e.lower > -2) {
      const outer = clamp(top + slope, 0, 1) * 100;
      const inner = clamp(top - slope, 0, 1) * 100;
      const [l, r] = side < 0 ? [outer, inner] : [inner, outer];
      eye.style.clipPath = `polygon(0 ${l}%, 100% ${r}%, 100% ${bottom * 100}%, 0 ${bottom * 100}%)`;
    }
    const smile = clamp(num(e.smile, 0), 0, 1);
    if (smile > 0) eye.style.maskImage = `radial-gradient(circle at 50% 120%, transparent ${smile * 85}%, #000 calc(${smile * 85}% + 1px))`;
    sw.append(eye);
  }
  return sw;
}

export function mount(ctx) {
  const { bot, root, store } = ctx;
  const builtin = new Set(FEELINGS.map((f) => f.id));
  let favourites = idList(store.get('favourites', []));
  let recent = idList(store.get('recent', [])).slice(0, 8);
  let query = '';
  let filter = 'all';
  let isOpen = false;
  let startId = null;
  let prevFocus = null;
  let quiet = false; // true while the gallery itself sets a preview, so it is not logged as a pick
  let previewTimer = 0;
  let hideTimer = 0;
  let confirmId = null;
  let confirmTimer = 0;
  const defs = new Map();
  const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const input = h('input', { class: 'gallery-search', type: 'search', placeholder: 'Search feelings', 'aria-label': 'Search feelings', autocomplete: 'off', spellcheck: 'false' });
  const closeBtn = h('button', { class: 'gallery-close', type: 'button', 'aria-label': 'Close the gallery' }, '×');
  const chips = new Map(FILTERS.map(([id, label]) => [id, h('button', { class: 'gallery-chip', type: 'button', 'aria-pressed': id === 'all' ? 'true' : 'false', 'data-filter': id }, label)]));
  const count = h('span', { class: 'gallery-count', role: 'status' });
  const grid = h('div', { class: 'gallery-grid', role: 'group', 'aria-label': 'Feelings' });
  const dialog = h('div', { class: 'gallery-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Feelings' },
    h('div', { class: 'gallery-top' }, input, closeBtn),
    h('div', { class: 'gallery-bar' }, ...chips.values(), count),
    grid);
  const backdrop = h('div', { class: 'gallery-backdrop', hidden: true }, dialog);
  root.append(backdrop);

  // --- data ------------------------------------------------------------------
  const saveFavs = () => store.set('favourites', favourites);
  const isFav = (id) => favourites.includes(id);
  function record(id) {
    recent = [id, ...recent.filter((x) => x !== id)].slice(0, 8);
    store.set('recent', recent);
  }
  function toggleFav(id) {
    favourites = isFav(id) ? favourites.filter((x) => x !== id) : [...favourites, id];
    saveFavs();
    return isFav(id);
  }
  function swatchFor(id) {
    let def = defs.get(id);
    if (!def) {
      def = bot.feelingDef(id);
      defs.set(id, def);
    }
    return def ? makeSwatch(def) : h('span', { class: 'gallery-swatch', 'aria-hidden': 'true' });
  }

  function visible() {
    const q = query.trim().toLowerCase();
    let list = bot.feelings;
    if (filter === 'fav') list = list.filter((f) => isFav(f.id));
    else if (filter === 'custom') list = list.filter((f) => !builtin.has(f.id));
    else if (filter === 'recent') list = recent.map((id) => list.find((f) => f.id === id)).filter(Boolean);
    if (!q) return list;
    const hits = list.filter((f) => f.name.toLowerCase().includes(q));
    const starts = (f) => (f.name.toLowerCase().startsWith(q) ? 0 : 1);
    return hits.sort((a, b) => starts(a) - starts(b)); // sort is stable, so bot order is kept inside each group
  }

  // --- drawing ---------------------------------------------------------------
  const picks = () => [...grid.querySelectorAll('.gallery-pick')];
  const cellOf = (id) => [...grid.querySelectorAll('.gallery-card')].find((c) => c.dataset.id === id) || null;

  function setActive(cell) {
    for (const c of grid.querySelectorAll('.gallery-card')) {
      const on = c === cell;
      c.querySelector('.gallery-pick').tabIndex = on ? 0 : -1;
      for (const b of c.querySelectorAll('.gallery-star, .gallery-del')) b.tabIndex = on ? 0 : -1;
    }
  }

  function render() {
    const keepId = root.activeElement?.closest?.('.gallery-card')?.dataset.id;
    const list = visible();
    const cur = bot.feeling.id;
    grid.replaceChildren();
    for (const f of list) {
      const custom = !builtin.has(f.id);
      const star = h('button', { class: 'gallery-star', type: 'button', 'aria-pressed': String(isFav(f.id)), 'aria-label': `Star ${f.name}`, 'data-id': f.id }, isFav(f.id) ? '★' : '☆');
      const pick = h('button', { class: 'gallery-pick', type: 'button', 'data-id': f.id, 'aria-current': f.id === cur ? 'true' : null },
        swatchFor(f.id),
        h('span', { class: 'gallery-label' },
          h('span', { class: 'gallery-name' }, f.name),
          f.index < 10 ? h('span', { class: 'gallery-key', 'aria-hidden': 'true' }, String((f.index + 1) % 10)) : null));
      const cell = h('div', { class: 'gallery-card' + (f.id === cur ? ' current' : ''), 'data-id': f.id }, pick, star);
      if (custom) {
        const sure = confirmId === f.id;
        cell.append(h('button', { class: 'gallery-del' + (sure ? ' confirm' : ''), type: 'button', 'data-id': f.id,
          'aria-label': sure ? `Confirm delete ${f.name}` : `Delete ${f.name}` }, sure ? 'Delete?' : '×'));
      }
      grid.append(cell);
    }
    if (!list.length) {
      const hint = query.trim() ? null : EMPTY_HINT[filter];
      grid.append(h('div', { class: 'gallery-empty' }, 'No feelings match', hint ? h('small', {}, hint) : null));
    }
    count.textContent = `${list.length} of ${bot.feelings.length}`;
    const active = (keepId && cellOf(keepId)) || cellOf(cur) || grid.querySelector('.gallery-card');
    setActive(active);
    if (keepId && active && isOpen && root.activeElement === null) active.querySelector('.gallery-pick').focus();
  }

  function markCurrent() {
    const cur = bot.feeling.id;
    for (const c of grid.querySelectorAll('.gallery-card')) {
      const on = c.dataset.id === cur;
      c.classList.toggle('current', on);
      if (on) c.querySelector('.gallery-pick').setAttribute('aria-current', 'true');
      else c.querySelector('.gallery-pick').removeAttribute('aria-current');
    }
  }

  function syncChips() {
    for (const [id, b] of chips) b.setAttribute('aria-pressed', String(id === filter));
  }

  // --- preview and choice ----------------------------------------------------
  function setQuiet(id) {
    quiet = true;
    try {
      bot.setFeeling(id);
    } catch {
      /* the feeling was removed meanwhile */
    }
    quiet = false;
  }
  function schedulePreview(id) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => setQuiet(id), 120);
  }
  function choose(id) {
    clearTimeout(previewTimer);
    try {
      bot.setFeeling(id);
    } catch {
      return;
    }
    record(id);
    close(true);
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    startId = bot.feeling.id;
    prevFocus = root.activeElement || document.activeElement;
    query = '';
    filter = 'all';
    input.value = '';
    confirmId = null;
    defs.clear();
    syncChips();
    render();
    clearTimeout(hideTimer);
    backdrop.hidden = false;
    void backdrop.offsetWidth; // so the fade starts from the hidden state
    backdrop.classList.add('open');
    input.focus();
  }

  function close(keep) {
    if (!isOpen) return;
    isOpen = false;
    clearTimeout(previewTimer);
    clearTimeout(confirmTimer);
    if (!keep && bot.feeling.id !== startId) setQuiet(startId);
    backdrop.classList.remove('open');
    if (reduced()) backdrop.hidden = true;
    else hideTimer = setTimeout(() => (backdrop.hidden = true), 180);
    if (prevFocus && prevFocus.isConnected !== false) {
      try {
        prevFocus.focus();
      } catch {
        /* nothing to focus */
      }
    }
    prevFocus = null;
    // If nothing took the focus back, do not leave it in the closing dialog: the search box would swallow the next shortcut.
    if (backdrop.contains(root.activeElement)) root.activeElement.blur();
  }

  // --- events ----------------------------------------------------------------
  function focusCard(btn) {
    if (!btn) return;
    setActive(btn.closest('.gallery-card'));
    btn.focus();
    schedulePreview(btn.dataset.id);
  }
  const columns = (list) => {
    if (list.length < 2) return 1;
    const top = list[0].offsetTop;
    let n = 0;
    while (n < list.length && list[n].offsetTop === top) n++;
    return n;
  };

  function onKey(e) {
    e.stopPropagation(); // the bot's own shortcuts (digits, arrows, space) must not fire under the dialog
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    const k = e.key;
    const list = picks();
    const onPick = t.classList?.contains('gallery-pick');
    if (k === 'Escape') {
      e.preventDefault();
      close(false);
    } else if (k === 'Tab') {
      const items = [...dialog.querySelectorAll('input, button')].filter((x) => !x.disabled && x.tabIndex >= 0);
      const first = items[0];
      const last = items[items.length - 1];
      const now = root.activeElement;
      if (e.shiftKey && now === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && now === last) {
        e.preventDefault();
        first.focus();
      }
    } else if (k === 'Enter') {
      if (onPick) {
        e.preventDefault();
        choose(t.dataset.id);
      } else if (t === input) {
        e.preventDefault();
        if (list[0]) choose(list[0].dataset.id);
      }
    } else if (onPick && ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) {
      e.preventDefault();
      const i = list.indexOf(t);
      const last = list.length - 1;
      const c = columns(list);
      let next = i;
      if (k === 'ArrowRight') next = Math.min(i + 1, last);
      else if (k === 'ArrowLeft') next = Math.max(i - 1, 0);
      else if (k === 'Home') next = 0;
      else if (k === 'End') next = last;
      else if (k === 'ArrowDown') next = Math.floor(i / c) < Math.floor(last / c) ? Math.min(i + c, last) : i;
      else if (i - c >= 0) next = i - c;
      else return void input.focus();
      focusCard(list[next]);
    } else if (t === input && k === 'ArrowDown') {
      e.preventDefault();
      focusCard(list.find((b) => b.closest('.gallery-card').classList.contains('current')) || list[0]);
    } else if (t !== input && k.length === 1 && /\S/.test(k)) {
      input.focus(); // typing anywhere goes to the search box
    }
  }
  backdrop.addEventListener('keydown', onKey);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) return close(false);
    const pick = e.target.closest?.('.gallery-pick');
    const star = e.target.closest?.('.gallery-star');
    const del = e.target.closest?.('.gallery-del');
    if (pick) choose(pick.dataset.id);
    else if (star) {
      const on = toggleFav(star.dataset.id);
      star.setAttribute('aria-pressed', String(on));
      star.textContent = on ? '★' : '☆';
      if (filter === 'fav' && !on) render();
    } else if (del) {
      const id = del.dataset.id;
      clearTimeout(confirmTimer);
      if (confirmId === id) {
        confirmId = null;
        bot.removeFeeling(id); // the feelings event redraws the grid
      } else {
        confirmId = id;
        confirmTimer = setTimeout(() => {
          confirmId = null;
          render();
        }, 3000);
        render();
        cellOf(id)?.querySelector('.gallery-del')?.focus();
      }
    }
  });
  closeBtn.addEventListener('click', () => close(false));
  input.addEventListener('input', () => {
    query = input.value;
    render();
  });
  for (const [id, b] of chips) {
    b.addEventListener('click', () => {
      filter = id;
      syncChips();
      render();
    });
  }
  grid.addEventListener('pointerover', (e) => {
    const cell = e.target.closest?.('.gallery-card');
    if (cell && e.pointerType !== 'touch' && cell.dataset.id !== bot.feeling.id) schedulePreview(cell.dataset.id);
  });
  grid.addEventListener('focusin', (e) => {
    const cell = e.target.closest?.('.gallery-card');
    if (cell) setActive(cell);
  });

  const offs = [
    bot.on('feeling', (f) => {
      if (!quiet && f?.id) record(f.id);
      if (isOpen) markCurrent();
    }),
    bot.on('feelings', () => {
      defs.clear();
      if (isOpen) render();
    }),
  ];

  // --- commands --------------------------------------------------------------
  const add = (cmd) => offs.push(ctx.commands.register(cmd));
  add({ id: 'gallery.open', title: 'Open the feeling gallery', group: 'Feelings', key: 'g', run: open });
  add({
    id: 'gallery.random',
    title: 'Surprise me: a random feeling',
    group: 'Feelings',
    key: 'x',
    run() {
      const others = bot.feelings.filter((f) => f.id !== bot.feeling.id);
      if (others.length) bot.setFeeling(others[Math.floor(Math.random() * others.length)].id);
    },
  });
  add({
    id: 'gallery.favourite',
    title: 'Star or unstar this feeling',
    group: 'Feelings',
    run() {
      const f = bot.feeling;
      ctx.toast(toggleFav(f.id) ? `Starred ${f.name}` : `Unstarred ${f.name}`);
      if (isOpen) render();
    },
  });
  add({
    id: 'gallery.next-favourite',
    title: 'Next favourite feeling',
    group: 'Feelings',
    run() {
      const all = bot.feelings;
      const favs = all.filter((f) => isFav(f.id));
      if (!favs.length) return ctx.toast('No favourites yet');
      const from = bot.feeling.index;
      const next = favs.find((f) => f.index > from) || favs[0];
      bot.setFeeling(next.id);
    },
  });

  return () => {
    clearTimeout(previewTimer);
    clearTimeout(hideTimer);
    clearTimeout(confirmTimer);
    offs.forEach((off) => off());
    backdrop.remove();
  };
}
