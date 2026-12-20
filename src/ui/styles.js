import fontUrl from '../fonts/bagel-fat-one-latin.woff2?url';

export const TITLE_FONT = "'Bagel Fat One', 'Titan One', 'Arial Rounded MT Bold', system-ui, sans-serif";

let fontAdded = false;
/** @font-face must live in the document, not in a shadow root. */
export function ensureFont() {
  if (fontAdded || typeof document === 'undefined') return;
  fontAdded = true;
  const style = document.createElement('style');
  style.dataset.feelingBot = 'font';
  style.textContent = `@font-face{font-family:'Bagel Fat One';src:url(${JSON.stringify(fontUrl)}) format('woff2');font-display:swap;font-weight:400;}`;
  document.head.appendChild(style);
}

// Token overrides for the dark theme. Used twice: for theme="dark" and for
// theme="auto" while the system prefers dark.
const DARK = `
  color-scheme: dark;
  --fb-page: #0e0f12;
  --fb-ink: #f4f4f5;
  --fb-text: #ececee;
  --fb-muted: #9b9ba4;
  --fb-surface: #17181c;
  --fb-surface-2: #23242a;
  --fb-border: #2f3138;
  --fb-strong: #f4f4f5;
  --fb-on-strong: #0e0f12;
  --fb-shadow: 0 10px 40px rgba(0,0,0,.45), 0 1px 3px rgba(0,0,0,.5);
  --fb-shadow-sm: 0 1px 2px rgba(0,0,0,.5);
  --fb-shadow-lg: 0 14px 36px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.4);
  --fb-backdrop: rgba(0,0,0,.6);
  --fb-hover: #2a2c33;
  --fb-track: #3a3c45;
  --fb-knob: #f4f4f5;
  --fb-thumb-border: #8a8b95;
  --fb-glow: transparent;
`;

export const CSS = /* css */ `
/* Design tokens. Every colour in this file and in ui/features/*.js comes from
   these, so a theme only has to change them. --fb-accent follows the feeling.
   Keep --fb-page and --fb-ink plain colours: element.js reads them for PNGs. */
:host {
  color-scheme: light;
  --fb-page: #ffffff;        /* behind the bot; also the PNG and clip background */
  --fb-ink: #0a0a0a;         /* title and main text */
  --fb-text: #111111;        /* text in panels */
  --fb-muted: #8a8a8a;       /* labels, hints, values */
  --fb-surface: #ffffff;     /* panels, menus, dialogs */
  --fb-surface-2: #f4f4f4;   /* hover, wells, tab strips */
  --fb-border: #e6e6e6;
  --fb-strong: #111111;      /* filled controls: switch on, slider fill, toast */
  --fb-on-strong: #ffffff;   /* text on --fb-strong */
  --fb-accent: #6fcf3c;      /* set from the current feeling by the theme feature */
  --fb-shadow: 0 10px 40px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04);
  --fb-radius: 14px;
  --fb-backdrop: rgba(0,0,0,.28);
  /* Extra tokens */
  --fb-accent-2: var(--fb-accent); /* the feeling's second accent colour */
  --fb-focus: var(--fb-strong);    /* keyboard focus ring */
  --fb-hover: #ededed;             /* hovered menu item */
  --fb-track: #ececec;             /* empty slider track, switch off */
  --fb-knob: #ffffff;              /* switch knob */
  --fb-thumb-border: #9a9a9a;      /* slider thumb outline */
  --fb-shadow-sm: 0 1px 2px rgba(0,0,0,.12);
  --fb-shadow-lg: 0 12px 32px rgba(0,0,0,.14), 0 2px 6px rgba(0,0,0,.06);
  --fb-glow: transparent;          /* soft light behind the bot (themes can set one) */
  --fb-tint: 0;                    /* 0 to 1: how much the feeling tints the page */
}
:host([theme="light"]) { color-scheme: light; }
:host([theme="dark"]) {${DARK}}
@media (prefers-color-scheme: dark) {
  :host([theme="auto"]) {${DARK}}
}
/* Midnight: deep navy with a soft blue glow. */
:host([theme="midnight"]) {
  color-scheme: dark;
  --fb-page: #0a1030;
  --fb-ink: #eaf0ff;
  --fb-text: #dfe7ff;
  --fb-muted: #92a0d4;
  --fb-surface: #121a47;
  --fb-surface-2: #1b255a;
  --fb-border: #2c3a7c;
  --fb-strong: #9bb9ff;
  --fb-on-strong: #0a1030;
  --fb-shadow: 0 10px 44px rgba(60,100,255,.25), 0 1px 3px rgba(0,0,20,.5);
  --fb-shadow-sm: 0 1px 2px rgba(0,0,20,.5);
  --fb-shadow-lg: 0 14px 40px rgba(0,0,30,.65), 0 0 0 1px rgba(120,150,255,.12);
  --fb-backdrop: rgba(2,5,24,.62);
  --fb-hover: #25316d;
  --fb-track: #34428a;
  --fb-knob: #eaf0ff;
  --fb-thumb-border: #7e92d8;
  --fb-glow: rgba(80,120,255,.3);
}
/* Paper: warm off-white with soft brown ink. */
:host([theme="paper"]) {
  color-scheme: light;
  --fb-page: #f6f0e4;
  --fb-ink: #2b2218;
  --fb-text: #2e261c;
  --fb-muted: #7a6d5b;
  --fb-surface: #fbf7ee;
  --fb-surface-2: #efe7d6;
  --fb-border: #e0d5bf;
  --fb-strong: #2b2218;
  --fb-on-strong: #f6f0e4;
  --fb-shadow: 0 10px 36px rgba(90,60,20,.1), 0 1px 3px rgba(90,60,20,.08);
  --fb-shadow-sm: 0 1px 2px rgba(90,60,20,.18);
  --fb-shadow-lg: 0 12px 32px rgba(90,60,20,.2), 0 2px 6px rgba(90,60,20,.08);
  --fb-backdrop: rgba(43,34,24,.34);
  --fb-hover: #e8dfcc;
  --fb-track: #e6dcc6;
  --fb-knob: #fffdf8;
  --fb-thumb-border: #a39478;
}

:host { display: block; position: relative; overflow: hidden; background: var(--fb-page); color: var(--fb-ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; transition: background-color .35s ease, color .35s ease; }
:host([hidden]) { display: none; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; }
.stage { position: absolute; inset: 0; }

/* Backdrop layers behind the stage. --fb-page itself stays a solid colour. */
:host::before, :host::after { content: ""; position: absolute; inset: 0; pointer-events: none; }
:host::before { background: radial-gradient(ellipse 70% 60% at 50% 42%, var(--fb-glow), transparent 70%); }
:host::after { background-color: var(--fb-accent); opacity: calc(var(--fb-tint) * .16);
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 50% 46%, #000, transparent 80%);
  mask-image: radial-gradient(ellipse 80% 70% at 50% 46%, #000, transparent 80%);
  transition: background-color .5s ease, opacity .5s ease; }

/* One focus ring for every control (low specificity so rules below can tune it). */
:where(button, summary, select, textarea, a):focus-visible { outline: 2px solid var(--fb-focus); outline-offset: 2px; }

/* Title and arrows */
.heading { position: absolute; display: flex; flex-direction: column; align-items: flex-end; pointer-events: none;
  transform: translateY(-50%); }
.title { margin: 0; font-family: ${TITLE_FONT}; font-weight: 400; color: var(--fb-ink); white-space: nowrap;
  line-height: 1; letter-spacing: -0.005em; transition: opacity .18s ease, transform .18s ease, color .35s ease; }
.title.swap { opacity: 0; transform: translateY(4px); }
.arrows { display: flex; gap: 18px; margin-right: -6px; pointer-events: auto; }
.arrow { width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--fb-muted); cursor: pointer;
  display: grid; place-items: center; padding: 0; transition: background-color .15s ease, color .15s ease; }
.arrow:hover { background: var(--fb-surface-2); color: var(--fb-text); }
.arrow:active { background: var(--fb-hover); }
.arrow:focus-visible { outline-offset: 1px; }
.arrow svg { width: 17px; height: 17px; }
.heading.compact { align-items: center; transform: translateX(50%); }

/* Opener */
.opener { position: absolute; top: 16px; right: 16px; border: 1px solid var(--fb-border); background: var(--fb-surface); border-radius: 10px;
  padding: 7px 12px; font-size: 13px; color: var(--fb-text); cursor: pointer; box-shadow: var(--fb-shadow-sm);
  display: flex; align-items: center; gap: 8px; transition: opacity .2s ease, background-color .15s ease; }
.opener:hover { background: var(--fb-surface-2); }
.opener:active { background: var(--fb-hover); }
.opener kbd { font: 11px ui-monospace, "SF Mono", Menlo, monospace; color: var(--fb-muted); border: 1px solid var(--fb-border); border-radius: 4px; padding: 0 4px; }
.opener[hidden] { display: none; }

/* Panel */
.panel { position: absolute; top: 20px; right: 16px; width: 340px; max-height: calc(100% - 32px); background: var(--fb-surface); color: var(--fb-text);
  border: 1px solid var(--fb-border); border-radius: var(--fb-radius); box-shadow: var(--fb-shadow);
  display: flex; flex-direction: column; overflow: hidden; transition: opacity .22s ease, transform .22s ease; }
.panel[hidden] { display: flex; opacity: 0; transform: translateX(16px); pointer-events: none; visibility: hidden; }
.panel-head { display: flex; align-items: center; padding: 10px 10px 0 20px; min-height: 48px; }
.panel-head h2 { flex: 1; margin: 0; font-size: 16px; font-weight: 500; letter-spacing: 0; }
.icon-btn { width: 36px; height: 36px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; display: grid; place-items: center;
  color: var(--fb-text); padding: 0; transition: background-color .15s ease; }
.icon-btn:hover { background: var(--fb-surface-2); }
.icon-btn:active { background: var(--fb-hover); }
.icon-btn svg { width: 16px; height: 16px; transition: transform .2s ease; }
.panel.collapsed .chev svg { transform: rotate(180deg); }
.panel-body { overflow-y: auto; padding: 0 20px 10px; }
.panel.collapsed .panel-body { display: none; }
.panel.collapsed .panel-head { padding-bottom: 8px; }
.panel-body, .menu, .dialog textarea { scrollbar-width: thin; scrollbar-color: var(--fb-track) transparent; }
.fold { border-top: 1px solid var(--fb-border); }
.fold:first-child { border-top: 0; }
.fold > summary { list-style: none; display: flex; align-items: center; justify-content: space-between; cursor: pointer;
  font-size: 12.5px; font-weight: 500; color: var(--fb-muted); text-transform: uppercase; letter-spacing: .05em; padding: 12px 2px; margin: 0 -2px;
  user-select: none; border-radius: 6px; transition: color .15s ease; }
.fold > summary:hover { color: var(--fb-text); }
.fold > summary::-webkit-details-marker { display: none; }
.fold > summary svg { width: 13px; height: 13px; transition: transform .2s ease; }
.fold[open] > summary svg { transform: rotate(180deg); }
.fold > summary:focus-visible { outline-offset: 0; }
.fold-body { padding-bottom: 10px; }
.section { font-size: 13px; color: var(--fb-muted); text-transform: uppercase; letter-spacing: .03em; margin: 2px 0 6px; padding-top: 4px; }
hr.sep { border: 0; border-top: 1px solid var(--fb-border); margin: 6px 0 14px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.row label, .row .label { font-size: 15px; color: var(--fb-text); }
.row.toggle { min-height: 48px; }
.row.select { min-height: 52px; }
.slider { padding: 8px 0 4px; }
.slider label { font-size: 15px; color: var(--fb-text); }
.slider .top { display: flex; justify-content: space-between; align-items: baseline; }
.slider .val { font: 13px ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace; color: var(--fb-muted); letter-spacing: .02em; }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 20px; margin: 8px 0 0; background: transparent; cursor: pointer;
  --p: 50%; }
input[type=range]::-webkit-slider-runnable-track { height: 3px; border-radius: 3px;
  background: linear-gradient(to right, var(--fb-strong) 0, var(--fb-strong) var(--p), var(--fb-track) var(--p), var(--fb-track) 100%); }
input[type=range]::-moz-range-track { height: 3px; border-radius: 3px; background: var(--fb-track); }
input[type=range]::-moz-range-progress { height: 3px; border-radius: 3px; background: var(--fb-strong); }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 15px; height: 15px; margin-top: -6px; border-radius: 50%;
  background: var(--fb-surface); border: 1px solid var(--fb-thumb-border); box-shadow: var(--fb-shadow-sm); transition: transform .12s ease, box-shadow .12s ease; }
input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: var(--fb-surface); border: 1px solid var(--fb-thumb-border); }
input[type=range]:hover::-webkit-slider-thumb { transform: scale(1.12); }
input[type=range]:active::-webkit-slider-thumb { transform: scale(1.2); }
input[type=range]:focus-visible { outline: none; }
input[type=range]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px color-mix(in srgb, var(--fb-focus) 28%, transparent); border-color: var(--fb-focus); }
input[type=range]:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 3px color-mix(in srgb, var(--fb-focus) 28%, transparent); border-color: var(--fb-focus); }

.switch { position: relative; width: 42px; height: 24px; border-radius: 12px; border: 0; background: var(--fb-track); cursor: pointer; padding: 0;
  transition: background-color .2s ease; flex: none; }
.switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: var(--fb-knob);
  box-shadow: var(--fb-shadow-sm); transition: transform .2s ease; }
.switch:hover { filter: brightness(.96); }
.switch[aria-checked=true] { background: var(--fb-strong); }
.switch[aria-checked=true]::after { transform: translateX(18px); background: var(--fb-on-strong); }
.switch:focus-visible { outline-offset: 2px; }

.select-btn { display: inline-flex; align-items: center; gap: 10px; border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface);
  color: var(--fb-text); padding: 6px 11px 6px 12px; font-size: 15px; cursor: pointer; white-space: nowrap; transition: background-color .15s ease; }
.select-btn:hover { background: var(--fb-surface-2); }
.select-btn:active { background: var(--fb-hover); }
.select-btn svg { width: 13px; height: 13px; color: var(--fb-muted); }
.menu { position: absolute; z-index: 5; min-width: 176px; color: var(--fb-text); background: color-mix(in srgb, var(--fb-surface) 96%, transparent);
  border: 1px solid var(--fb-border); border-radius: 10px; box-shadow: var(--fb-shadow-lg); padding: 5px; margin: 0; list-style: none;
  max-height: calc(100% - 16px); overflow-y: auto; -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); }
.menu[hidden] { display: none; }
.menu:focus { outline: none; }
.menu li { display: flex; align-items: center; justify-content: space-between; gap: 18px; height: 34px; padding: 0 8px; border-radius: 6px;
  font-size: 15px; color: var(--fb-text); cursor: default; }
.menu li.active, .menu li:hover { background: var(--fb-hover); }
.menu li svg { width: 15px; height: 15px; visibility: hidden; }
.menu li[aria-selected=true] svg { visibility: visible; }

.share { display: flex; gap: 8px; margin-top: 8px; }
.share button { flex: 1; border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface); color: var(--fb-text); padding: 8px 10px;
  font-size: 14px; cursor: pointer; transition: background-color .15s ease, transform .1s ease; }
.share button:hover { background: var(--fb-surface-2); }
.share button:active { background: var(--fb-hover); transform: scale(.98); }
.share button:disabled { opacity: .5; cursor: progress; }
.hint { font-size: 12px; color: var(--fb-muted); margin-top: 8px; line-height: 1.45; }

.toast { position: absolute; z-index: 40; left: 50%; bottom: 24px; transform: translateX(-50%); background: var(--fb-strong); color: var(--fb-on-strong);
  font-size: 13px; padding: 8px 14px; border-radius: 999px; box-shadow: var(--fb-shadow-lg); opacity: 0; transition: opacity .2s ease; pointer-events: none; }
.toast.show { opacity: .94; }

.share.export { flex-wrap: wrap; }
.share.export button { flex: 1 1 calc(50% - 4px); }

.dialog-backdrop { position: absolute; inset: 0; background: var(--fb-backdrop); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 20; }
.dialog-backdrop[hidden] { display: none; }
.dialog { background: var(--fb-surface); color: var(--fb-text); border: 1px solid var(--fb-border); border-radius: 16px; box-shadow: var(--fb-shadow-lg);
  width: min(720px, 100%); max-height: calc(100% - 32px); display: flex; flex-direction: column; padding: 16px 18px 18px; gap: 12px; }
.dialog-head { display: flex; align-items: center; gap: 8px; }
.dialog-head h2 { flex: 1; margin: 0; font-size: 17px; font-weight: 600; }
.tabs { display: flex; gap: 4px; background: var(--fb-surface-2); border-radius: 10px; padding: 3px; overflow-x: auto; scrollbar-width: none; flex: none; }
.tabs button { flex: 1 0 auto; white-space: nowrap; border: 0; background: none; color: var(--fb-muted); border-radius: 8px; padding: 6px 8px; font-size: 13px; cursor: pointer;
  transition: background-color .15s ease, color .15s ease; }
.tabs button:hover { color: var(--fb-text); }
.tabs button[aria-selected="true"] { background: var(--fb-surface); color: var(--fb-text); box-shadow: var(--fb-shadow-sm); }
.tabs button:focus-visible { outline-offset: 0; }
.dialog textarea { flex: 1; min-height: 220px; resize: none; border: 1px solid var(--fb-border); border-radius: 10px; padding: 12px;
  font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--fb-text); background: var(--fb-surface-2); white-space: pre; }
.dialog .share { margin-top: 0; }
.dialog .hint { margin-top: 0; }

/* Phone: the panel becomes a bottom sheet that leaves the bot visible above it. */
@media (max-width: 520px) {
  .panel { left: 8px; right: 8px; top: auto; bottom: max(8px, env(safe-area-inset-bottom)); width: auto; max-height: min(44%, 360px);
    border-radius: 18px 18px var(--fb-radius) var(--fb-radius); }
  .panel[hidden] { transform: translateY(24px); }
  .panel::before { content: ""; flex: none; width: 36px; height: 4px; border-radius: 4px; margin: 8px auto 0; background: var(--fb-track); }
  .panel-head { padding-top: 2px; min-height: 44px; }
  .panel-body { padding-bottom: max(10px, env(safe-area-inset-bottom)); overscroll-behavior: contain; }
  .opener { top: max(16px, env(safe-area-inset-top)); }
}
@media (prefers-reduced-motion: reduce) {
  :host, :host::after, *, *::before, *::after { transition: none !important; animation: none !important; }
}
`;
