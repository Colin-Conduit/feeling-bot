// Assistant: make the bot the face of a chat assistant. A Controls group with
// state buttons, a message box the bot reacts to, a feeling tour, idle life and
// a scripted chat turn. The controller is also put on the element
// (el.behaviors) for app developers. Needs the Controls panel for its UI; the
// commands and el.behaviors work without it.
import { h } from '../dom.js';
import { attachBehaviors, feelingFromText } from '../../behaviors.js';

export const name = 'assistant';

const BUTTONS = [
  ['idle', 'Idle'],
  ['listening', 'Listening'],
  ['thinking', 'Thinking'],
  ['speaking', 'Speaking'],
  ['success', 'Success'],
  ['error', 'Error'],
];

const SAMPLE = 'Here is what I found. It looks great, and I hope it helps!';

export const css = `
.assistant-wrap { display: flex; flex-direction: column; gap: 12px; }
.assistant-label { font-size: 12px; color: var(--fb-muted); margin: 0 0 6px; }
.assistant-states { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.assistant-btn { border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface); color: var(--fb-text);
  padding: 8px 6px; font-size: 14px; line-height: 1.2; cursor: pointer; }
.assistant-btn:hover { background: var(--fb-surface-2); }
.assistant-btn[aria-pressed=true], .assistant-btn.assistant-primary { background: var(--fb-strong); color: var(--fb-on-strong); border-color: var(--fb-strong); }
.assistant-btn:focus-visible, .assistant-text:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; }
.assistant-text { display: block; width: 100%; box-sizing: border-box; resize: none; border: 1px solid var(--fb-border); border-radius: 10px;
  padding: 10px; font: inherit; font-size: 14px; line-height: 1.4; background: var(--fb-surface); color: var(--fb-text); }
.assistant-send { display: flex; gap: 8px; margin-top: 8px; }
.assistant-send .assistant-btn { flex: 1; }
.assistant-result { font-size: 13px; line-height: 1.4; color: var(--fb-muted); margin: 8px 0 6px; min-height: 18px; overflow-wrap: anywhere; }
.assistant-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 32px; }
.assistant-row label { font-size: 14px; color: var(--fb-text); }
.assistant-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
`;

const title = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function mount(ctx) {
  const { bot, commands } = ctx;
  const controller = attachBehaviors(bot);
  ctx.host.behaviors = controller;
  const offs = [];
  let typing = 0;

  const feelingName = (id) => bot.feelings.find((f) => f.id === id)?.name || title(id);
  const showResult = (read) => {
    result.textContent = `Felt: ${feelingName(read.id)} (${read.matches.length ? `matched: ${read.matches.join(', ')}` : 'nothing matched'})`;
  };

  // --- the group ---------------------------------------------------------------
  const stateBtns = BUTTONS.map(([key, label]) =>
    h('button', { type: 'button', class: 'assistant-btn', 'aria-pressed': 'false', 'data-state': key, onclick: () => controller.setState(key) }, label),
  );
  const syncStates = () => stateBtns.forEach((b) => b.setAttribute('aria-pressed', String(controller.state === b.dataset.state)));

  const text = h('textarea', { class: 'assistant-text', rows: '2', placeholder: 'Type what the bot should react to…', 'aria-label': 'Message for the bot to react to' });
  const result = h('p', { class: 'assistant-result', 'aria-live': 'polite' });
  const send = () => {
    const value = text.value.trim();
    if (!value) {
      result.textContent = 'Type something first.';
      return;
    }
    controller.say(value);
  };
  const react = h('button', { type: 'button', class: 'assistant-btn assistant-primary', onclick: send }, 'React');
  text.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing never reaches the shortcut keys
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send();
    }
  });

  // "React as I type": the feeling follows the words, without speaking.
  let live = false;
  const liveSwitch = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'false', id: 'assistant-live', 'aria-label': 'React as I type' });
  const feelNow = () => {
    const value = text.value.trim();
    if (!value) return;
    const read = feelingFromText(value, { ids: bot.feelings });
    controller.stop();
    bot.setFeeling(read.id);
    bot.setThinking(false);
    showResult(read);
  };
  liveSwitch.addEventListener('click', () => {
    live = liveSwitch.getAttribute('aria-checked') !== 'true';
    liveSwitch.setAttribute('aria-checked', String(live));
    clearTimeout(typing);
    if (live) feelNow();
  });
  text.addEventListener('input', () => {
    clearTimeout(typing);
    if (live) typing = setTimeout(feelNow, 300);
  });

  const tourBtn = h('button', { type: 'button', class: 'assistant-btn', onclick: () => toggleTour() }, 'Play tour');
  const syncTour = () => {
    tourBtn.textContent = controller.touring ? 'Stop tour' : 'Play tour';
    tourBtn.setAttribute('aria-pressed', String(controller.touring));
  };
  const demoBtn = h('button', { type: 'button', class: 'assistant-btn', onclick: () => demo() }, 'Play a chat turn');
  const idleSwitch = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'false', id: 'assistant-idle', 'aria-label': 'Idle life' });
  idleSwitch.addEventListener('click', () => {
    const on = idleSwitch.getAttribute('aria-checked') !== 'true';
    idleSwitch.setAttribute('aria-checked', String(on));
    controller.idle(on ? {} : false);
  });

  function toggleTour() {
    if (controller.touring) controller.stop();
    else controller.tour();
    syncTour();
  }
  function demo() {
    controller.play([
      { state: 'listening', seconds: 2 },
      { state: 'thinking', seconds: 3 },
      { state: 'speaking', seconds: 0 },
      { say: SAMPLE },
      { state: 'success' },
    ]);
  }

  const wrap = h(
    'div',
    { class: 'assistant-wrap' },
    h('div', {}, h('p', { class: 'assistant-label' }, 'State'), h('div', { class: 'assistant-states' }, ...stateBtns)),
    h(
      'div',
      {},
      text,
      h('div', { class: 'assistant-send' }, react),
      result,
      h('div', { class: 'assistant-row' }, h('label', { for: 'assistant-live' }, 'React as I type'), liveSwitch),
    ),
    h('div', { class: 'assistant-pair' }, tourBtn, demoBtn),
    h('div', { class: 'assistant-row' }, h('label', { for: 'assistant-idle' }, 'Idle life'), idleSwitch),
  );
  const section = ctx.addSection('Assistant', wrap);

  offs.push(
    controller.on('state', syncStates),
    controller.on('done', syncTour),
    controller.on('step', syncTour),
    controller.on('say', (read) => {
      showResult(read);
      syncTour();
    }),
  );

  // --- commands ------------------------------------------------------------------
  const hasUi = () => !!section;
  const reg = (cmd) => offs.push(commands.register(cmd));
  reg({
    id: 'assistant.focus',
    title: 'Type a message for the bot to react to',
    group: 'Assistant',
    key: 'a',
    when: hasUi,
    run: () => {
      ctx.controls?.open();
      section.open = true;
      text.focus();
      section.scrollIntoView?.({ block: 'nearest' });
    },
  });
  reg({ id: 'assistant.tour', title: 'Play or stop the feeling tour', group: 'Assistant', key: 'p', run: toggleTour });
  for (const state of Object.keys(controller.states)) {
    reg({ id: `assistant.state.${state}`, title: `Assistant: ${title(state)}`, group: 'Assistant', run: () => controller.setState(state) });
  }
  reg({ id: 'assistant.demo', title: 'Play a sample chat turn', group: 'Assistant', run: demo });

  return () => {
    clearTimeout(typing);
    offs.forEach((off) => off());
    controller.destroy();
    if (ctx.host.behaviors === controller) delete ctx.host.behaviors;
    section?.remove();
  };
}
