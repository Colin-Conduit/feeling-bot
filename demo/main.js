// Demo page: the full-page bot with title, arrows, Controls panel and every
// keyboard shortcut. Query string presets help screenshots and sharing:
//   ?feeling=angry&thinking&controls=open&param-colour-flow=2.1
//   ?zen            hide the UI      ?theme=dark   pick a theme
//   ?fresh          ignore the saved session
// The page remembers where you left off, unless the URL says otherwise
// (a query string or a #fb= link always wins).
import { FeelingBotElement } from '../src/element.js';
import { normalizeConfig } from '../src/config.js';

const el = document.querySelector('feeling-bot');
const known = new Set(FeelingBotElement.observedAttributes);
const THEMES = new Set(['auto', 'light', 'dark', 'midnight', 'paper']);
const SESSION = 'feeling-bot:session';
const q = new URLSearchParams(location.search);

// Only a fixed list of keys ever reaches the element, never arbitrary ones.
for (const [k, v] of q) {
  if (k === 'thinking') el.toggleAttribute('thinking', v !== 'false');
  else if (k === 'feeling') {
    const want = v.toLowerCase();
    if (el.bot?.feelings.some((f) => f.id === want || f.name.toLowerCase() === want)) el.setAttribute(k, v);
  } else if (k === 'zen') el.toggleAttribute('zen', v !== 'false');
  else if (k === 'theme') {
    if (THEMES.has(v)) el.setAttribute('theme', v);
  } else if (k === 'controls' || (k.startsWith('param-') && known.has(k))) el.setAttribute(k, v);
}

// --- session restore ---------------------------------------------------------
// ?fresh is a query string, so it skips the restore on its own.
const hasLink = /(^|[#&])fb=/.test(location.hash);
if (!location.search && !hasLink && el.bot) {
  try {
    const saved = localStorage.getItem(SESSION);
    if (saved) el.bot.applyConfig(normalizeConfig(saved));
  } catch {
    // A bad saved session is dropped, never fatal.
    try {
      localStorage.removeItem(SESSION);
    } catch {
      /* storage unavailable */
    }
  }
}

let timer = 0;
const saveSession = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      const cfg = el.toConfig();
      if (cfg) localStorage.setItem(SESSION, JSON.stringify(cfg));
    } catch {
      /* private mode or storage full: carry on */
    }
  }, 500);
};
for (const ev of ['feelingchange', 'thinkingchange', 'paramchange']) el.addEventListener(ev, saveSession);
el.bot?.on('feelings', saveSession);

// --- title ---------------------------------------------------------------------
const syncTitle = () => {
  const name = el.bot?.feeling?.name;
  document.title = name ? `${name} · Feeling Bot` : 'Feeling Bot';
};
syncTitle();
el.addEventListener('feelingchange', syncTitle);
el.bot?.on('feelings', syncTitle);

window.feelingBot = el;
