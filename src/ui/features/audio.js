// Sound group in the Controls panel: react to the microphone, play a voice
// file, a test burst, and little sound effects. Everything is off until the
// user switches it on.
import { h } from '../dom.js';
import { listen, listenToMicrophone, createSounds } from '../../audio.js';

export const name = 'audio';

export const css = `
.audio-body { display: grid; gap: 14px; padding: 2px 0 6px; }
.audio-group { display: grid; gap: 8px; }
.audio-group[hidden] { display: none; }
.audio-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; }
.audio-row label { font-size: 16px; color: var(--fb-ink); }
.audio-sep { border: 0; border-top: 1px solid var(--fb-border); margin: 0; }
.audio-title { font-size: 13px; color: var(--fb-muted); text-transform: uppercase; letter-spacing: .03em; }
.audio-meter { height: 8px; border-radius: 4px; background: var(--fb-border); overflow: hidden; }
.audio-meter-fill { height: 100%; width: 100%; background: var(--fb-accent, var(--fb-strong)); transform-origin: left center; transform: scaleX(0); }
.audio-group .slider { padding: 0 0 4px; }
.audio-group .hint { margin-top: 0; }
.audio-file { display: block; width: 100%; box-sizing: border-box; font-size: 14px; color: var(--fb-text); }
.audio-file::file-selector-button { border: 1px solid var(--fb-border); border-radius: 10px; background: var(--fb-surface); color: var(--fb-ink);
  padding: 8px 12px; margin-right: 10px; font-size: 14px; cursor: pointer; }
.audio-file:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; border-radius: 6px; }
.audio-name { font-size: 13px; color: var(--fb-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.audio-body .share { margin-top: 0; }
.audio-body .share button { color: var(--fb-ink); background: var(--fb-surface); border-color: var(--fb-border); }
.audio-body .share button:hover:not(:disabled) { background: var(--fb-surface-2); }
.audio-body .share button:focus-visible { outline: 2px solid var(--fb-strong); outline-offset: 2px; }
`;

export function mount(ctx) {
  const { bot, host, store } = ctx;
  const cleanups = [];
  const id = (s) => `audio-${s}`;

  // --- state -------------------------------------------------------------------
  let mic = null; // listen handle while the microphone is on
  let micBusy = false;
  let testRun = null; // { handle, osc, context }
  let gain = Number(store.get('gain', 1)) || 1;
  let player = null; // { audio, url, handle }

  let sounds = null;
  try {
    sounds = createSounds(bot, { volume: Number(store.get('volume', 0.25)) });
  } catch {
    /* no Web Audio here: the sound effects switch will say so */
  }

  // --- small builders ------------------------------------------------------------
  const sw = (key, label) => {
    const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': 'false', id: id(key), 'aria-label': label });
    return b;
  };
  const setSw = (b, on) => b.setAttribute('aria-checked', String(!!on));
  const isOn = (b) => b.getAttribute('aria-checked') === 'true';
  const row = (b, label) => h('div', { class: 'audio-row' }, h('label', { for: b.id }, label), b);

  const slider = (key, label, min, max, step, value, fmt, onInput) => {
    const input = h('input', { type: 'range', min, max, step, value, id: id(key) });
    const val = h('span', { class: 'val' }, fmt(value));
    const paint = () => {
      input.style.setProperty('--p', `${((input.value - min) / (max - min)) * 100}%`);
      val.textContent = fmt(Number(input.value));
    };
    input.addEventListener('input', () => {
      paint();
      onInput(Number(input.value));
    });
    paint();
    return { el: h('div', { class: 'slider' }, h('div', { class: 'top' }, h('label', { for: input.id }, label), val), input), input, paint };
  };

  // --- microphone ------------------------------------------------------------------
  const micSwitch = sw('mic', 'React to my microphone');
  const meterFill = h('div', { class: 'audio-meter-fill' });
  const meter = h('div', { class: 'audio-meter', role: 'meter', 'aria-label': 'Microphone level', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, meterFill);
  let shown = -1;
  const showLevel = (v) => {
    meterFill.style.transform = `scaleX(${v.toFixed(3)})`;
    const pct = Math.round(v * 20) * 5;
    if (pct !== shown) {
      shown = pct;
      meter.setAttribute('aria-valuenow', String(pct));
    }
  };
  const sens = slider('gain', 'Sensitivity', 0.5, 4, 0.1, Math.min(4, Math.max(0.5, gain)), (v) => `${v.toFixed(1)}x`, (v) => {
    gain = v;
    store.set('gain', v);
    mic?.meter.set({ gain: v });
  });
  const micLive = h(
    'div',
    { class: 'audio-group', hidden: true },
    meter,
    sens.el,
    h('p', { class: 'hint' }, 'Sound stays on this device. Nothing is recorded or sent.'),
  );

  const stopMic = () => {
    if (mic) mic.stop();
    mic = null;
    setSw(micSwitch, false);
    micLive.hidden = true;
    showLevel(0);
  };

  const startMic = async () => {
    if (micBusy || mic) return;
    micBusy = true;
    micSwitch.disabled = true;
    stopTest();
    try {
      const handle = await listenToMicrophone(bot, { gain, onLevel: showLevel });
      if (!cleanups.length) {
        handle.stop(); // the panel went away while the browser was asking
        return;
      }
      mic = handle;
      setSw(micSwitch, true);
      micLive.hidden = false;
    } catch (e) {
      setSw(micSwitch, false);
      const text = e && e.message ? e.message.replace(/^feeling-bot: /, '') : 'the microphone could not start.';
      ctx.toast(text.charAt(0).toUpperCase() + text.slice(1));
    } finally {
      micBusy = false;
      micSwitch.disabled = false;
    }
  };
  const toggleMic = () => (mic ? stopMic() : startMic());
  micSwitch.addEventListener('click', toggleMic);

  // --- sound effects -----------------------------------------------------------------
  const soundSwitch = sw('sounds', 'Sound effects');
  const setSounds = (on, { say = false } = {}) => {
    if (on && !sounds) {
      setSw(soundSwitch, false);
      ctx.toast('Sound effects need Web Audio, which this browser does not have.');
      return;
    }
    setSw(soundSwitch, on);
    if (sounds) sounds.enabled = on;
    store.set('sounds', !!on);
    if (on && say) sounds.play('pop');
  };
  const vol = slider('volume', 'Volume', 0, 1, 0.05, sounds ? sounds.volume : 0.25, (v) => `${Math.round(v * 100)}%`, (v) => {
    if (sounds) sounds.volume = v;
    store.set('volume', v);
  });
  vol.input.addEventListener('change', () => sounds?.enabled && sounds.play('tick'));
  soundSwitch.addEventListener('click', () => setSounds(!isOn(soundSwitch), { say: true }));
  setSounds(!!store.get('sounds', false));

  // --- a voice file --------------------------------------------------------------------
  const fileInput = h('input', { type: 'file', accept: 'audio/*', class: 'audio-file', id: id('file'), 'aria-label': 'Choose an audio file to play' });
  const fileName = h('div', { class: 'audio-name' });
  const playBtn = h('button', { type: 'button', disabled: true }, 'Play');
  const stopBtn = h('button', { type: 'button', disabled: true }, 'Stop');

  const dropPlayer = () => {
    if (!player) return;
    player.audio.pause();
    player.handle.stop();
    URL.revokeObjectURL(player.url);
    player.audio.removeAttribute('src');
    player = null;
  };
  const paintPlayer = () => {
    const playing = !!player && !player.audio.paused;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.disabled = !player;
    stopBtn.disabled = !player;
  };

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    dropPlayer();
    fileName.textContent = '';
    if (!file) return paintPlayer();
    if (mic) stopMic();
    stopTest();
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.src = url;
    audio.preload = 'auto';
    fileName.textContent = file.name;
    try {
      const handle = listen(bot, audio, { gain });
      player = { audio, url, handle };
    } catch (e) {
      URL.revokeObjectURL(url);
      ctx.toast(e.message.replace(/^feeling-bot: /, ''));
      return paintPlayer();
    }
    for (const ev of ['play', 'pause', 'ended']) audio.addEventListener(ev, paintPlayer);
    audio.addEventListener('error', () => ctx.toast('That file could not be played.'));
    paintPlayer();
  });
  playBtn.addEventListener('click', () => {
    if (!player) return;
    if (player.audio.paused) player.audio.play().catch(() => ctx.toast('That file could not be played.'));
    else player.audio.pause();
  });
  stopBtn.addEventListener('click', () => {
    if (!player) return;
    player.audio.pause();
    player.audio.currentTime = 0;
    paintPlayer();
  });

  // --- the test burst ------------------------------------------------------------------
  function stopTest() {
    if (!testRun) return;
    const run = testRun;
    testRun = null;
    try {
      run.osc.stop();
    } catch {
      /* already stopped */
    }
    run.handle.stop();
    run.context.close?.().catch?.(() => {});
    testBtn.disabled = false;
  }

  // 1.5 seconds of "speech": a buzzing voice whose volume rises and falls
  // like syllables, with a little pitch wobble. Only fed to the analyser.
  const runTest = () => {
    if (testRun) return;
    if (mic) stopMic();
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) {
      ctx.toast('The test needs Web Audio, which this browser does not have.');
      return;
    }
    const context = new Ctor();
    context.resume?.().catch?.(() => {});
    const osc = context.createOscillator();
    osc.type = 'sawtooth';
    const out = context.createGain();
    out.gain.value = 0;
    const t0 = context.currentTime + 0.05;
    const syllables = [0.0, 0.22, 0.45, 0.62, 0.9, 1.1];
    osc.frequency.setValueAtTime(130, t0);
    syllables.forEach((s, i) => {
      out.gain.setValueAtTime(0.0001, t0 + s);
      out.gain.linearRampToValueAtTime(0.5, t0 + s + 0.05);
      out.gain.linearRampToValueAtTime(0.0001, t0 + s + 0.17);
      osc.frequency.linearRampToValueAtTime(110 + 18 * ((i * 5) % 4), t0 + s + 0.17);
    });
    osc.connect(out);
    const handle = listen(bot, out, { context, gain: 1 });
    testRun = { handle, osc, context };
    testBtn.disabled = true;
    osc.start(t0);
    osc.stop(t0 + 1.5);
    osc.onended = () => testRun && testRun.osc === osc && stopTest();
  };
  const testBtn = h('button', { type: 'button', 'data-audio': 'test' }, 'Test');
  testBtn.addEventListener('click', runTest);

  // --- assemble -------------------------------------------------------------------------
  const body = h(
    'div',
    { class: 'audio-body' },
    h('div', { class: 'audio-group' }, row(micSwitch, 'React to my microphone'), micLive),
    h('hr', { class: 'audio-sep' }),
    h('div', { class: 'audio-group' }, row(soundSwitch, 'Sound effects'), vol.el),
    h('hr', { class: 'audio-sep' }),
    h('div', { class: 'audio-group' }, h('div', { class: 'audio-title' }, 'Play a file'), fileInput, fileName, h('div', { class: 'share' }, playBtn, stopBtn)),
    h('hr', { class: 'audio-sep' }),
    h('div', { class: 'audio-group' }, h('div', { class: 'share' }, testBtn), h('p', { class: 'hint' }, 'Test makes the bot react to a short synthesised voice, no microphone needed.')),
  );
  const section = ctx.addSection('Sound', body);
  if (section) cleanups.push(() => section.remove());

  // --- commands and the app developer handle -----------------------------------------
  cleanups.push(
    ctx.commands.register({ id: 'audio.mic', title: 'Turn the microphone on or off', group: 'Sound', key: 'm', run: toggleMic }),
    ctx.commands.register({ id: 'audio.sounds', title: 'Turn sound effects on or off', group: 'Sound', run: () => setSounds(!isOn(soundSwitch), { say: true }) }),
  );
  host.audio = {
    listen: (source, options) => listen(bot, source, options),
    listenToMicrophone: (options) => listenToMicrophone(bot, options),
    sounds,
  };

  return () => {
    cleanups.splice(0).reverse().forEach((f) => f());
    if (mic) mic.stop();
    mic = null;
    stopTest();
    dropPlayer();
    if (sounds) sounds.destroy();
    delete host.audio;
  };
}
