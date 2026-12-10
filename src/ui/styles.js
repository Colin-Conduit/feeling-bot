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

export const CSS = /* css */ `
:host { display: block; position: relative; overflow: hidden; background: var(--fb-page, #fff); color: #0b0b0b;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; }
:host([hidden]) { display: none; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; }
.stage { position: absolute; inset: 0; }

/* Title and arrows */
.heading { position: absolute; display: flex; flex-direction: column; align-items: flex-end; pointer-events: none;
  transform: translateY(-50%); }
.title { margin: 0; font-family: ${TITLE_FONT}; font-weight: 400; color: #0a0a0a; white-space: nowrap;
  line-height: 1; letter-spacing: -0.005em; transition: opacity .18s ease, transform .18s ease; }
.title.swap { opacity: 0; transform: translateY(4px); }
.arrows { display: flex; gap: 18px; margin-right: -6px; pointer-events: auto; }
.arrow { width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: #7a7a7a; cursor: pointer;
  display: grid; place-items: center; padding: 0; transition: background-color .15s ease, color .15s ease; }
.arrow:hover { background: #f1f1f1; color: #222; }
.arrow:focus-visible { outline: 2px solid #111; outline-offset: 1px; }
.arrow svg { width: 17px; height: 17px; }
.heading.compact { align-items: center; transform: translateX(50%); }

/* Opener */
.opener { position: absolute; top: 16px; right: 16px; border: 1px solid #e6e6e6; background: #fff; border-radius: 10px;
  padding: 7px 12px; font-size: 13px; color: #444; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,.04);
  display: flex; align-items: center; gap: 8px; transition: opacity .2s ease, background-color .15s ease; }
.opener:hover { background: #f6f6f6; color: #111; }
.opener kbd { font: 11px ui-monospace, "SF Mono", Menlo, monospace; color: #999; border: 1px solid #e6e6e6; border-radius: 4px; padding: 0 4px; }
.opener[hidden] { display: none; }

/* Panel */
.panel { position: absolute; top: 20px; right: 16px; width: 340px; max-height: calc(100% - 32px); background: #fff;
  border: 1px solid #ececec; border-radius: 14px; box-shadow: 0 10px 40px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04);
  display: flex; flex-direction: column; overflow: hidden; transition: opacity .22s ease, transform .22s ease; }
.panel[hidden] { display: flex; opacity: 0; transform: translateX(16px); pointer-events: none; visibility: hidden; }
.panel-head { display: flex; align-items: center; padding: 14px 10px 0 20px; min-height: 52px; }
.panel-head h2 { flex: 1; margin: 0; font-size: 16px; font-weight: 500; letter-spacing: 0; }
.icon-btn { width: 38px; height: 38px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; display: grid; place-items: center;
  color: #222; padding: 0; transition: background-color .15s ease; }
.icon-btn:hover { background: #f2f2f2; }
.icon-btn svg { width: 16px; height: 16px; transition: transform .2s ease; }
.panel.collapsed .chev svg { transform: rotate(180deg); }
.panel-body { overflow-y: auto; padding: 0 20px 18px; scrollbar-width: thin; }
.panel.collapsed .panel-body { display: none; }
.panel.collapsed .panel-head { padding-bottom: 10px; }
.section { font-size: 13px; color: #8b8b8b; text-transform: uppercase; letter-spacing: .03em; margin: 2px 0 6px; padding-top: 4px; }
hr.sep { border: 0; border-top: 1px solid #ececec; margin: 6px 0 14px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.row label, .row .label { font-size: 16px; color: #111; }
.row.toggle { min-height: 70px; }
.row.select { min-height: 70px; }
.slider { padding: 10px 0 7px; }
.slider .top { display: flex; justify-content: space-between; align-items: baseline; }
.slider .val { font: 13.5px ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace; color: #8a8a8a; letter-spacing: .02em; }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 20px; margin: 12px 0 0; background: transparent; cursor: pointer;
  --p: 50%; }
input[type=range]::-webkit-slider-runnable-track { height: 3px; border-radius: 3px;
  background: linear-gradient(to right, #111 0, #111 var(--p), #ececec var(--p), #ececec 100%); }
input[type=range]::-moz-range-track { height: 3px; border-radius: 3px; background: #ececec; }
input[type=range]::-moz-range-progress { height: 3px; border-radius: 3px; background: #111; }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 15px; height: 15px; margin-top: -6px; border-radius: 50%;
  background: #fff; border: 1px solid #9a9a9a; box-shadow: 0 1px 2px rgba(0,0,0,.12); }
input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: #fff; border: 1px solid #9a9a9a; }
input[type=range]:focus-visible { outline: none; }
input[type=range]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px rgba(0,0,0,.15); }

.switch { position: relative; width: 42px; height: 24px; border-radius: 12px; border: 0; background: #e6e6e6; cursor: pointer; padding: 0;
  transition: background-color .2s ease; flex: none; }
.switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 3px rgba(0,0,0,.2); transition: transform .2s ease; }
.switch[aria-checked=true] { background: #111; }
.switch[aria-checked=true]::after { transform: translateX(18px); }
.switch:focus-visible { outline: 2px solid #111; outline-offset: 2px; }

.select-btn { display: inline-flex; align-items: center; gap: 10px; border: 1px solid #e4e4e4; border-radius: 10px; background: #fff;
  padding: 7px 12px 7px 13px; font-size: 16px; cursor: pointer; white-space: nowrap; }
.select-btn:hover { background: #fafafa; }
.select-btn svg { width: 13px; height: 13px; color: #444; }
.menu { position: absolute; z-index: 5; min-width: 176px; background: rgba(255,255,255,.98); border: 1px solid #e3e3e3; border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0,0,0,.14), 0 2px 6px rgba(0,0,0,.06); padding: 5px; margin: 0; list-style: none;
  max-height: calc(100% - 16px); overflow-y: auto; -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); }
.menu[hidden] { display: none; }
.menu:focus { outline: none; }
.menu li { display: flex; align-items: center; justify-content: space-between; gap: 18px; height: 34px; padding: 0 8px 0 8px; border-radius: 6px;
  font-size: 16px; color: #111; cursor: default; }
.menu li.active, .menu li:hover { background: #ededed; }
.menu li svg { width: 15px; height: 15px; visibility: hidden; }
.menu li[aria-selected=true] svg { visibility: visible; }

.share { display: flex; gap: 8px; margin-top: 10px; }
.share button { flex: 1; border: 1px solid #e4e4e4; border-radius: 10px; background: #fff; padding: 9px 10px; font-size: 14px; cursor: pointer; }
.share button:hover { background: #f6f6f6; }
.share button:disabled { opacity: .5; cursor: progress; }
.hint { font-size: 12px; color: #9a9a9a; margin-top: 10px; line-height: 1.45; }

.toast { position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); background: #111; color: #fff; font-size: 13px;
  padding: 8px 14px; border-radius: 999px; opacity: 0; transition: opacity .2s ease; pointer-events: none; }
.toast.show { opacity: .92; }

.share.export { flex-wrap: wrap; }
.share.export button { flex: 1 1 calc(50% - 4px); }

.dialog-backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.28); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 20; }
.dialog-backdrop[hidden] { display: none; }
.dialog { background: #fff; border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,.25); width: min(720px, 100%); max-height: calc(100% - 32px);
  display: flex; flex-direction: column; padding: 16px 18px 18px; gap: 12px; }
.dialog-head { display: flex; align-items: center; gap: 8px; }
.dialog-head h2 { flex: 1; margin: 0; font-size: 17px; font-weight: 600; }
.tabs { display: flex; gap: 4px; background: #f3f3f3; border-radius: 10px; padding: 3px; }
.tabs button { flex: 1; border: 0; background: none; border-radius: 8px; padding: 6px 8px; font-size: 13px; cursor: pointer; }
.tabs button[aria-selected="true"] { background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.dialog textarea { flex: 1; min-height: 220px; resize: none; border: 1px solid #e4e4e4; border-radius: 10px; padding: 12px;
  font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #222; background: #fafafa; white-space: pre; }
.dialog .share { margin-top: 0; }
.dialog .hint { margin-top: 0; }

@media (max-width: 520px) {
  .panel { left: 8px; right: 8px; top: auto; bottom: 8px; width: auto; max-height: 55%; }
}
@media (prefers-reduced-motion: reduce) {
  .title, .panel, .switch::after { transition: none; }
}
`;
