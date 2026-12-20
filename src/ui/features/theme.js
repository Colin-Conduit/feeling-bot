import { h } from '../dom.js';

// Themes, light to dark. The colours live in ui/styles.js as token overrides on
// :host([theme="..."]); this feature picks one, saves the choice, and follows
// the current feeling with --fb-accent.
export const name = 'theme';

export const THEMES = [
  ['auto', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['midnight', 'Midnight'],
  ['paper', 'Paper'],
];
const IDS = THEMES.map(([id]) => id);
const label = (id) => THEMES.find(([x]) => x === id)?.[1] || id;

export const css = /* css */ `
.theme-seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 3px; background: var(--fb-surface-2); border-radius: 10px; }
.theme-seg button { border: 0; background: transparent; color: var(--fb-muted); border-radius: 8px; padding: 6px 4px; font-size: 13px; cursor: pointer;
  transition: background-color .15s ease, color .15s ease, box-shadow .15s ease; }
.theme-seg button:hover { color: var(--fb-text); }
.theme-seg button[aria-pressed="true"] { background: var(--fb-surface); color: var(--fb-text); box-shadow: var(--fb-shadow-sm); }
.theme-tint { margin-top: 8px; min-height: 40px; }
.theme-tint label { font-size: 14px; }
@media (prefers-reduced-motion: reduce) { .theme-seg button { transition: none; } }
`;

export function mount(ctx) {
  const { host, bot, store } = ctx;
  const cleanups = [];
  const valid = (v) => IDS.includes(v);

  // The attribute wins, then the saved choice, then follow the system.
  const attr = host.getAttribute('theme');
  const addedAttr = !valid(attr);
  const saved = store.get('theme');
  let current = valid(attr) ? attr : valid(saved) ? saved : 'auto';
  let tint = store.get('tint') === true;

  const buttons = new Map();
  const paintButtons = () => {
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === current));
  };

  /** Switch theme. Only choices made through the UI or a command are saved. */
  const setTheme = (id, { save = true, say = false } = {}) => {
    if (!valid(id)) return;
    current = id;
    if (host.getAttribute('theme') !== id) host.setAttribute('theme', id);
    if (save) store.set('theme', id);
    paintButtons();
    if (say) ctx.toast(`Theme: ${label(id)}`);
  };
  if (addedAttr || host.getAttribute('theme') !== current) host.setAttribute('theme', current);

  // Someone set the attribute from outside (a page script, devtools).
  const watcher = new MutationObserver(() => {
    const v = host.getAttribute('theme');
    if (valid(v) && v !== current) {
      current = v;
      paintButtons();
    }
  });
  watcher.observe(host, { attributes: true, attributeFilter: ['theme'] });
  cleanups.push(() => watcher.disconnect());

  // --- accent follows the feeling -------------------------------------------
  const paintAccent = () => {
    const def = bot.feelingDef();
    const base = def?.colors?.base;
    if (!base) return;
    host.style.setProperty('--fb-accent', base);
    host.style.setProperty('--fb-accent-2', def.accents?.color || base);
  };
  const paintTint = () => host.style.setProperty('--fb-tint', tint ? '1' : '0');
  paintAccent();
  paintTint();
  cleanups.push(bot.on('feeling', paintAccent), bot.on('feelings', paintAccent));
  cleanups.push(() => {
    for (const p of ['--fb-accent', '--fb-accent-2', '--fb-tint']) host.style.removeProperty(p);
    if (!host.getAttribute('style')) host.removeAttribute('style');
  });

  // --- commands --------------------------------------------------------------
  cleanups.push(
    ctx.commands.register({
      id: 'theme.cycle',
      title: 'Switch theme',
      group: 'View',
      key: 't',
      run: () => setTheme(IDS[(IDS.indexOf(current) + 1) % IDS.length], { say: true }),
    }),
  );
  for (const [id, text] of THEMES) {
    cleanups.push(ctx.commands.register({ id: `theme.${id}`, title: `Theme: ${text}`, group: 'View', run: () => setTheme(id, { say: true }) }));
  }

  // --- Controls panel group --------------------------------------------------
  const seg = h('div', { class: 'theme-seg', role: 'group', 'aria-label': 'Theme' });
  for (const [id, text] of THEMES) {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, text);
    b.addEventListener('click', () => setTheme(id));
    buttons.set(id, b);
    seg.append(b);
  }
  const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(tint), id: 'theme-tint', 'aria-label': 'Tint the page with the feeling' });
  sw.addEventListener('click', () => {
    tint = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(tint));
    store.set('tint', tint);
    paintTint();
  });
  const body = h('div', { class: 'theme-body' }, seg, h('div', { class: 'row theme-tint' }, h('label', { for: 'theme-tint' }, 'Tint the page with the feeling'), sw));
  paintButtons();
  const section = ctx.addSection('Appearance', body);
  if (section) cleanups.push(() => section.remove());

  return () => {
    cleanups.splice(0).reverse().forEach((f) => f());
    if (addedAttr && host.getAttribute('theme') === current) host.removeAttribute('theme');
  };
}
