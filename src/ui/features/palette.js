// The command palette (K or /) and the keyboard shortcut help (?). Both read
// the command registry, so whatever a feature registers shows up here.
import { h } from '../dom.js';
import { ICONS } from '../icons.js';
import { PARAMS, defaultParams } from '../../params.js';

export const name = 'palette';

export const css = /* css */ `
.palette-back { position: absolute; inset: 0; z-index: 30; background: var(--fb-backdrop); display: flex; justify-content: center; align-items: flex-start;
  padding: 12% 16px 16px; opacity: 0; transition: opacity .15s ease; }
.palette-back[hidden] { display: none; }
.palette-back.open { opacity: 1; }
.palette-back.help { align-items: center; padding: 16px; }
.palette-box { width: min(560px, 100%); max-height: min(520px, 100%); display: flex; flex-direction: column; background: var(--fb-surface); color: var(--fb-text);
  border: 1px solid var(--fb-border); border-radius: 16px; box-shadow: var(--fb-shadow-lg); overflow: hidden;
  transform: translateY(-8px) scale(.98); transition: transform .18s ease; }
.palette-back.open .palette-box { transform: none; }
.palette-back.help .palette-box { width: min(640px, 100%); max-height: min(640px, 100%); transform: translateY(8px) scale(.98); }
.palette-back.help.open .palette-box { transform: none; }
.palette-search { display: flex; align-items: center; gap: 10px; padding: 0 14px; border-bottom: 1px solid var(--fb-border); flex: none; }
.palette-search svg { width: 18px; height: 18px; color: var(--fb-muted); flex: none; }
.palette-input { flex: 1; min-width: 0; height: 52px; border: 0; outline: 0; background: transparent; color: var(--fb-text); font: inherit; font-size: 16px; }
.palette-input::placeholder { color: var(--fb-muted); }
.palette-list { list-style: none; margin: 0; padding: 6px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--fb-track) transparent; }
.palette-head { padding: 10px 10px 4px; font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--fb-muted); }
.palette-row { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 10px; border-radius: 9px; font-size: 14.5px; cursor: pointer; }
.palette-row[aria-selected="true"] { background: var(--fb-hover); }
.palette-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.palette-title mark { background: transparent; color: var(--fb-ink); font-weight: 700; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px;
  text-decoration-color: var(--fb-accent); }
.palette-dot { width: 10px; height: 10px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
.palette-group { flex: none; font-size: 12px; color: var(--fb-muted); }
.palette-kbd, .palette-box kbd { flex: none; font: 11.5px ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: var(--fb-muted); background: var(--fb-surface-2);
  border: 1px solid var(--fb-border); border-radius: 5px; padding: 1px 6px; min-width: 22px; text-align: center; }
.palette-empty { padding: 28px 12px; text-align: center; color: var(--fb-muted); font-size: 14px; }
.palette-foot { flex: none; display: flex; gap: 14px; padding: 8px 14px; border-top: 1px solid var(--fb-border); font-size: 12px; color: var(--fb-muted); }
.palette-foot span { display: inline-flex; align-items: center; gap: 5px; }
.help-head { display: flex; align-items: center; gap: 8px; padding: 12px 12px 8px 20px; flex: none; }
.help-head h2 { flex: 1; margin: 0; font-size: 17px; font-weight: 600; }
.help-body { overflow-y: auto; padding: 0 20px 18px; scrollbar-width: thin; scrollbar-color: var(--fb-track) transparent; }
.help-body h3 { margin: 16px 0 4px; font-size: 11.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--fb-muted); }
.help-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.help-table td { padding: 7px 0; border-bottom: 1px solid var(--fb-border); }
.help-table tr:last-child td { border-bottom: 0; }
.help-table td:last-child { text-align: right; white-space: nowrap; }
.help-table kbd + kbd { margin-left: 4px; }
.palette-back button:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; }
@media (max-width: 520px) {
  .palette-back { padding: 10% 8px 8px; }
  .palette-back.help { padding: 8px; }
  .palette-foot { display: none; }
  .palette-group { display: none; }
}
`;

// --- fuzzy search (pure) -------------------------------------------------------

const isWordStart = (text, i) => i === 0 || /[^a-z0-9]/.test(text[i - 1]);

/** Match one word as a subsequence of text. Returns { score, at: number[] } or null. */
function matchWord(word, text) {
  // Best case: the whole word, contiguous, starting a word in the text.
  let i = -1;
  while ((i = text.indexOf(word, i + 1)) >= 0) {
    if (isWordStart(text, i)) return { score: 100 + word.length * 3 - i * 0.1, at: range(i, word.length) };
  }
  i = text.indexOf(word);
  if (i >= 0) return { score: 60 + word.length * 2 - i * 0.1, at: range(i, word.length) };
  // Otherwise a subsequence, preferring word starts and runs.
  const at = [];
  let score = 10;
  let from = 0;
  for (const ch of word) {
    let found = -1;
    let boundary = -1;
    for (let j = from; j < text.length; j++) {
      if (text[j] !== ch) continue;
      if (found < 0) found = j;
      if (isWordStart(text, j)) {
        boundary = j;
        break;
      }
    }
    // Take a word start if one is ahead and the plain hit is not right next to the last letter.
    const pick = boundary >= 0 && (found !== from || at.length === 0) ? boundary : found;
    if (pick < 0) return null;
    if (at.length && pick === at[at.length - 1] + 1) score += 6;
    if (isWordStart(text, pick)) score += 5;
    at.push(pick);
    from = pick + 1;
  }
  return { score, at };
}
const range = (start, n) => Array.from({ length: n }, (_, k) => start + k);

/** Every typed word must match. Returns { score, at } (at = matched indexes in text) or null. */
export function fuzzy(query, title) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { score: 0, at: [] };
  const text = title.toLowerCase();
  let score = 0;
  const at = new Set();
  for (const w of words) {
    const m = matchWord(w, text);
    if (!m) return null;
    score += m.score;
    m.at.forEach((k) => at.add(k));
  }
  return { score: score - title.length * 0.05, at: [...at].sort((a, b) => a - b) };
}

/** Title as text nodes with <mark> around matched letters. Never uses innerHTML. */
function highlight(title, at) {
  const frag = document.createDocumentFragment();
  if (!at.length) {
    frag.append(title);
    return frag;
  }
  const hit = new Set(at);
  let i = 0;
  while (i < title.length) {
    const on = hit.has(i);
    let j = i;
    while (j < title.length && hit.has(j) === on) j++;
    const part = title.slice(i, j);
    if (on) {
      const m = document.createElement('mark');
      m.textContent = part;
      frag.append(m);
    } else frag.append(part);
    i = j;
  }
  return frag;
}

const OWN = new Set(['palette.open', 'palette.open-slash']);
const label = (cmd) => cmd.keys || (cmd.key ? cmd.key.toUpperCase() : '');

export function mount(ctx) {
  const { host, root, bot, commands } = ctx;
  const offs = [];
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shared open/close for both dialogs: fade, focus return, one open at a time.
  function makeDialog(box, back, firstFocus) {
    let returnTo = null;
    let hideTimer = 0;
    const api = {
      isOpen: () => !back.hidden && back.classList.contains('open'),
      open() {
        clearTimeout(hideTimer);
        if (!back.hidden && back.classList.contains('open')) return;
        returnTo = root.activeElement || document.activeElement;
        back.hidden = false;
        void back.offsetWidth; // let the starting style apply before fading in
        back.classList.add('open');
        firstFocus()?.focus({ preventScroll: true });
      },
      close(restore = true) {
        if (back.hidden) return;
        back.classList.remove('open');
        clearTimeout(hideTimer);
        const done = () => {
          back.hidden = true;
        };
        if (reduced()) done();
        else hideTimer = setTimeout(done, 170);
        if (restore && returnTo && returnTo !== host) returnTo.focus?.({ preventScroll: true });
        returnTo = null;
      },
      destroy() {
        clearTimeout(hideTimer);
        back.remove();
      },
    };
    back.addEventListener('pointerdown', (e) => {
      if (e.target === back) api.close();
    });
    return api;
  }

  // --- command palette -------------------------------------------------------------
  const input = h('input', {
    class: 'palette-input',
    type: 'text',
    role: 'combobox',
    placeholder: 'Search every action…',
    autocomplete: 'off',
    spellcheck: 'false',
    'aria-label': 'Search every action',
    'aria-expanded': 'true',
    'aria-autocomplete': 'list',
    'aria-controls': 'palette-list',
  });
  const list = h('ul', { class: 'palette-list', id: 'palette-list', role: 'listbox', 'aria-label': 'Actions' });
  const foot = h(
    'div',
    { class: 'palette-foot', 'aria-hidden': 'true' },
    h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), 'move'),
    h('span', {}, h('kbd', {}, 'Enter'), 'run'),
    h('span', {}, h('kbd', {}, 'Esc'), 'close'),
  );
  const pBox = h('div', { class: 'palette-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Command palette' }, h('div', { class: 'palette-search', html: ICONS.search }, input), list, foot);
  const pBack = h('div', { class: 'palette-back', hidden: true }, pBox);
  root.append(pBack);

  let entries = []; // what is on screen, in order: { key, title, run, ... }
  let rows = []; // matching <li role=option> elements
  let sel = 0;

  /** Everything the palette can run, built fresh each time it opens. */
  function collect() {
    const groups = new Map();
    const add = (e) => {
      if (!groups.has(e.group)) groups.set(e.group, []);
      groups.get(e.group).push(e);
    };
    for (const c of commands.list()) {
      if (OWN.has(c.id)) continue;
      add({ key: c.id, title: c.title, group: c.group || 'General', kbd: label(c), run: () => commands.run(c.id) });
    }
    bot.feelings.forEach((f, i) => {
      const def = bot.feelingDef(f.id);
      add({ key: `feel:${f.id}`, title: `Feel ${f.name}`, group: 'Feelings', kbd: i < 10 ? String((i + 1) % 10) : '', dot: def?.colors?.base, run: () => bot.setFeeling(f.id) });
    });
    for (const p of PARAMS) {
      if (p.type !== 'toggle') continue;
      add({ key: `param:${p.key}`, title: `Turn ${p.label} ${bot.get(p.key) ? 'off' : 'on'}`, group: 'Sliders', kbd: '', run: () => bot.set(p.key, !bot.get(p.key)) });
    }
    add({
      key: 'reset',
      title: 'Reset all sliders to their defaults',
      group: 'Sliders',
      kbd: '',
      run: () => {
        for (const [k, v] of Object.entries(defaultParams())) bot.set(k, v);
      },
    });
    return [...groups.values()].flat().map((e, i) => ({ ...e, order: i }));
  }

  function render() {
    const all = collect();
    const q = input.value.trim();
    list.textContent = '';
    entries = [];
    rows = [];
    const addRow = (e, at = [], showGroup = false) => {
      const li = h('li', { class: 'palette-row', role: 'option', id: `palette-opt-${entries.length}`, 'aria-selected': 'false' });
      if (e.dot) li.append(h('span', { class: 'palette-dot', style: `background:${e.dot}` }));
      const t = h('span', { class: 'palette-title' });
      t.append(highlight(e.title, at));
      li.append(t);
      if (showGroup) li.append(h('span', { class: 'palette-group' }, e.group));
      if (e.kbd) li.append(h('kbd', { class: 'palette-kbd' }, e.kbd));
      li.addEventListener('mousemove', () => select(rows.indexOf(li), false));
      li.addEventListener('click', () => runEntry(e));
      list.append(li);
      entries.push(e);
      rows.push(li);
    };
    const heading = (text) => list.append(h('li', { class: 'palette-head', role: 'presentation' }, text));
    if (q) {
      const hits = [];
      for (const e of all) {
        const m = fuzzy(q, e.title);
        if (m) hits.push({ e, m });
      }
      hits.sort((a, b) => b.m.score - a.m.score || a.e.order - b.e.order);
      for (const { e, m } of hits) addRow(e, m.at, true);
      if (!hits.length) list.append(h('li', { class: 'palette-empty', role: 'presentation' }, 'Nothing matches that'));
    } else {
      const byKey = new Map(all.map((e) => [e.key, e]));
      const recent = (ctx.store.get('palette-recent', []) || []).map((k) => byKey.get(k)).filter(Boolean).slice(0, 5);
      const seen = new Set(recent.map((e) => e.key));
      if (recent.length) {
        heading('Recent');
        recent.forEach((e) => addRow(e));
      }
      let group = null;
      for (const e of all) {
        if (seen.has(e.key)) continue;
        if (e.group !== group) {
          group = e.group;
          heading(group);
        }
        addRow(e);
      }
    }
    select(0, true);
  }

  function select(i, scroll) {
    if (!rows.length) {
      input.removeAttribute('aria-activedescendant');
      sel = 0;
      return;
    }
    sel = (i + rows.length) % rows.length;
    rows.forEach((r, k) => r.setAttribute('aria-selected', String(k === sel)));
    input.setAttribute('aria-activedescendant', rows[sel].id);
    if (scroll) rows[sel].scrollIntoView({ block: 'nearest' });
  }

  function runEntry(e) {
    const saved = (ctx.store.get('palette-recent', []) || []).filter((k) => k !== e.key);
    saved.unshift(e.key);
    ctx.store.set('palette-recent', saved.slice(0, 5));
    paletteDlg.close();
    // After closing, so a command that opens a dialog can take focus.
    setTimeout(() => e.run(), 0);
  }

  pBack.addEventListener('keydown', (ev) => {
    ev.stopPropagation(); // global shortcuts must not fire while this is open
    const page = 8;
    switch (ev.key) {
      case 'ArrowDown': select(sel + 1, true); break;
      case 'ArrowUp': select(sel - 1, true); break;
      case 'PageDown': select(Math.min(rows.length - 1, sel + page), true); break;
      case 'PageUp': select(Math.max(0, sel - page), true); break;
      case 'Home': select(0, true); break;
      case 'End': select(rows.length - 1, true); break;
      case 'Enter':
        if (entries[sel]) runEntry(entries[sel]);
        break;
      case 'Escape': paletteDlg.close(); break;
      case 'Tab': input.focus(); break;
      default: return;
    }
    ev.preventDefault();
  });
  input.addEventListener('input', render);

  const paletteDlg = makeDialog(pBox, pBack, () => input);
  const openPalette = () => {
    if (helpDlg.isOpen()) helpDlg.close(false);
    input.value = '';
    render();
    paletteDlg.open();
  };

  // --- shortcut help ----------------------------------------------------------------
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', title: 'Close (Esc)', 'aria-label': 'Close', html: ICONS.close });
  const helpBody = h('div', { class: 'help-body' });
  const hBox = h(
    'div',
    { class: 'palette-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Keyboard shortcuts' },
    h('div', { class: 'help-head' }, h('h2', {}, 'Keyboard shortcuts'), closeBtn),
    helpBody,
  );
  const hBack = h('div', { class: 'palette-back help', hidden: true }, hBox);
  root.append(hBack);
  const helpDlg = makeDialog(hBox, hBack, () => closeBtn);
  closeBtn.addEventListener('click', () => helpDlg.close());
  hBack.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') helpDlg.close();
    else if (ev.key !== 'Tab' && ev.key !== 'Enter' && ev.key !== ' ') return;
    if (ev.key === 'Tab' || ev.key === 'Escape') ev.preventDefault();
  });

  function renderHelp() {
    const groups = new Map();
    const add = (group, title, keys) => {
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push({ title, keys });
    };
    for (const c of commands.list()) {
      if (c.id === 'palette.open-slash') continue;
      const keys = c.id === 'palette.open' ? ['K', '/'] : c.keys ? [c.keys] : c.key ? [c.key.toUpperCase()] : [];
      if (keys.length) add(c.group || 'General', c.title, keys);
    }
    // Core keys no command covers.
    add('Feelings', 'Pick a feeling by number', ['1 to 0']);
    add('General', 'Close a dialog or menu', ['Esc']);
    helpBody.textContent = '';
    for (const [group, items] of groups) {
      const table = h('table', { class: 'help-table' });
      for (const it of items) {
        const keyCell = h('td', {});
        it.keys.forEach((k) => keyCell.append(h('kbd', {}, k)));
        table.append(h('tr', {}, h('td', {}, it.title), keyCell));
      }
      helpBody.append(h('h3', {}, group), table);
    }
  }
  const openHelp = () => {
    if (paletteDlg.isOpen()) paletteDlg.close(false);
    renderHelp();
    helpDlg.open();
  };

  // --- commands ---------------------------------------------------------------------
  offs.push(
    commands.register({ id: 'palette.open', title: 'Search every action', group: 'General', key: 'k', run: openPalette }),
    commands.register({ id: 'palette.open-slash', title: 'Search every action', group: 'General', key: '/', run: openPalette }),
    commands.register({ id: 'help.shortcuts', title: 'Keyboard shortcuts', group: 'General', key: '?', run: openHelp }),
  );
  // Commands can come and go while the palette is open: refresh the list.
  let raf = 0;
  offs.push(
    commands.onChange(() => {
      if (!paletteDlg.isOpen() || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        render();
      });
    }),
  );

  return () => {
    cancelAnimationFrame(raf);
    offs.forEach((f) => f());
    paletteDlg.destroy();
    helpDlg.destroy();
  };
}
