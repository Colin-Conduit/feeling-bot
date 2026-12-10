// Demo page: the full-page bot with title, arrows, Controls panel and every
// keyboard shortcut. Query string presets help screenshots and sharing:
//   ?feeling=angry&thinking&controls=open&param-colour-flow=2.1
import { FeelingBotElement } from '../src/element.js';

const el = document.querySelector('feeling-bot');
const known = new Set(FeelingBotElement.observedAttributes);
const q = new URLSearchParams(location.search);
for (const [k, v] of q) {
  if (k === 'thinking') el.toggleAttribute('thinking', v !== 'false');
  else if (k === 'feeling') {
    const want = v.toLowerCase();
    if (el.bot?.feelings.some((f) => f.id === want || f.name.toLowerCase() === want)) el.setAttribute(k, v);
  } else if (k === 'controls' || (k.startsWith('param-') && known.has(k))) el.setAttribute(k, v);
}
window.feelingBot = el;
