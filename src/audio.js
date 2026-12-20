// Sound for the bot, all opt-in. Nothing here touches the microphone or makes
// a noise until you call it. No files, no network: sounds are synthesised
// with the Web Audio API. Importing this module is safe in Node.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const audioCtor = () => globalThis.AudioContext || globalThis.webkitAudioContext || null;

function needAudio() {
  const Ctor = audioCtor();
  if (!Ctor) throw new Error('feeling-bot: this browser has no Web Audio (AudioContext), so sound is not available here.');
  return Ctor;
}

// --- level meter (pure) -------------------------------------------------------

/** Root mean square of time-domain samples (-1..1). Silence is 0. */
export function rms(samples) {
  const n = samples ? samples.length : 0;
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const s = Number(samples[i]) || 0;
    sum += s * s;
  }
  return Math.sqrt(sum / n);
}

// Where "full" is: speech seldom exceeds an RMS of 0.3, so that fills the meter.
const CEILING = 0.3;

/**
 * Turns frames of samples into a calm 0..1 level: noise floor, gain, a curve
 * that lifts quiet sounds a little, then a fast attack and slower release so
 * the bot snaps up with a syllable and settles after it.
 */
export function createLevelMeter({ attack = 0.5, release = 0.08, floor = 0.02, gain = 1 } = {}) {
  const opts = { attack, release, floor, gain };
  let level = 0;
  return {
    push(samples) {
      const raw = rms(samples) * Math.max(0, Number(opts.gain) || 0);
      const fl = Math.min(0.9 * CEILING, Math.max(0, Number(opts.floor) || 0));
      const target = raw <= fl ? 0 : clamp01(Math.pow(clamp01((raw - fl) / (CEILING - fl)), 0.6));
      const k = clamp01(target > level ? opts.attack : opts.release);
      level += (target - level) * k;
      if (level < 0.001) level = 0;
      return level;
    },
    get level() {
      return level;
    },
    /** Change gain, floor, attack or release while running. */
    set(next) {
      Object.assign(opts, next);
    },
    reset() {
      level = 0;
    },
  };
}

// --- listening ----------------------------------------------------------------

// createMediaElementSource() throws the second time for the same element, and
// the node only works with the context that made it, so both are kept here.
const mediaSources = new WeakMap();

const isMediaElement = (s) => typeof HTMLMediaElement !== 'undefined' && s instanceof HTMLMediaElement;
const isStream = (s) => typeof MediaStream !== 'undefined' && s instanceof MediaStream;
const isNode = (s) => !!s && typeof s.connect === 'function' && !!s.context;

/**
 * Drive bot.setEnergy() from a sound.
 * @param bot a feeling bot
 * @param source MediaStream (microphone), HTMLMediaElement (<audio>/<video>) or AudioNode
 * @param options { attack, release, floor, gain, context, onLevel(level), monitor }
 * @returns {{ stop(): void, level: number, analyser: AnalyserNode, context: AudioContext, meter }}
 */
export function listen(bot, source, options = {}) {
  if (!bot || typeof bot.setEnergy !== 'function') throw new Error('feeling-bot: listen() needs a bot with setEnergy().');
  const { context: given, onLevel, monitor, ...meterOptions } = options || {};
  const media = isMediaElement(source);
  const stream = !media && isStream(source);
  if (!media && !stream && !isNode(source)) {
    throw new Error('feeling-bot: listen() takes a MediaStream, an <audio> or <video> element, or an AudioNode.');
  }

  let context = given || (isNode(source) ? source.context : null);
  let ownsContext = false;
  let entry = null;
  if (media) {
    entry = mediaSources.get(source);
    if (entry) context = entry.context;
  }
  if (!context) {
    const Ctor = needAudio();
    context = new Ctor();
    ownsContext = true;
  }
  if (context.state === 'suspended') context.resume?.().catch?.(() => {});

  // The graph: source -> analyser (-> speakers when monitoring).
  let node;
  if (media) {
    if (!entry) {
      entry = { context, node: context.createMediaElementSource(source) };
      mediaSources.set(source, entry);
    }
    node = entry.node;
  } else if (stream) {
    node = context.createMediaStreamSource(source);
  } else {
    node = source;
  }
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0;
  node.connect(analyser);
  const toSpeakers = monitor ?? media;
  if (toSpeakers) node.connect(context.destination);

  const meter = createLevelMeter(meterOptions);
  const floats = typeof analyser.getFloatTimeDomainData === 'function' ? new Float32Array(analyser.fftSize) : null;
  const bytes = floats ? null : new Uint8Array(analyser.fftSize);
  let level = 0;
  let stopped = false;
  let timer = 0;
  const raf = typeof requestAnimationFrame === 'function';

  const tick = () => {
    if (stopped) return;
    let data = floats;
    if (floats) analyser.getFloatTimeDomainData(floats);
    else {
      analyser.getByteTimeDomainData(bytes);
      data = Array.from(bytes, (b) => (b - 128) / 128);
    }
    level = meter.push(data);
    bot.setEnergy(level);
    if (onLevel) onLevel(level);
    timer = raf ? requestAnimationFrame(tick) : setTimeout(tick, 16);
  };
  timer = raf ? requestAnimationFrame(tick) : setTimeout(tick, 16);

  const handle = {
    analyser,
    context,
    meter,
    get level() {
      return level;
    },
    stop() {
      if (stopped) return;
      stopped = true;
      if (raf) cancelAnimationFrame(timer);
      else clearTimeout(timer);
      try {
        if (media) {
          // The element can only ever play through its source node, so leave it
          // connected to the speakers and keep its context open for next time.
          node.disconnect();
          node.connect(context.destination);
        } else if (stream) {
          node.disconnect();
        } else {
          node.disconnect(analyser);
          if (toSpeakers) node.disconnect(context.destination);
        }
        analyser.disconnect();
      } catch {
        /* already disconnected */
      }
      meter.reset();
      bot.setEnergy(0);
      if (onLevel) onLevel(0);
      if (ownsContext && !media) context.close?.().catch?.(() => {});
    },
  };
  return handle;
}

/**
 * Ask for the microphone and react to it. Resolves with the listen() handle
 * plus `stream`; stop() also releases the microphone.
 */
export async function listenToMicrophone(bot, options = {}) {
  const md = globalThis.navigator?.mediaDevices;
  if (!md || typeof md.getUserMedia !== 'function') {
    throw new Error('feeling-bot: the microphone is not available here. Browsers only allow it on secure pages (https or localhost).');
  }
  let stream;
  try {
    stream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') {
      throw new Error("feeling-bot: the microphone is blocked. Allow it in the browser's site settings.");
    }
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') {
      throw new Error('feeling-bot: no microphone was found. Plug one in and try again.');
    }
    throw new Error(`feeling-bot: the microphone could not start (${(e && e.message) || n || 'unknown error'}).`);
  }
  const release = () => stream.getTracks().forEach((t) => t.stop());
  let handle;
  try {
    handle = listen(bot, stream, options);
  } catch (e) {
    release();
    throw e;
  }
  const stopListening = handle.stop;
  return {
    stream,
    analyser: handle.analyser,
    context: handle.context,
    meter: handle.meter,
    get level() {
      return handle.level;
    },
    stop() {
      stopListening();
      release();
    },
  };
}

// --- sound effects ------------------------------------------------------------

const UPBEAT = new Set(['delighted', 'excited', 'loving', 'proud', 'grateful', 'playful']);
const LOW = new Set(['sad', 'deflated', 'sleepy', 'bored', 'sick']);
const BLIP = new Set(['startled', 'curious']);
// C major pentatonic, in semitones over two octaves.
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const hz = (base, semitones) => Math.min(2000, Math.max(100, base * Math.pow(2, semitones / 12)));

function hash(id) {
  let h = 5381;
  for (const ch of String(id)) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * The notes of the chime for a feeling, so each one has its own.
 * @returns {{ notes: number[], type: OscillatorType, duration: number }} notes in Hz, duration in seconds
 */
export function chimeFor(id, index = 0) {
  const step = PENTATONIC[(hash(id) + (Number(index) || 0)) % PENTATONIC.length];
  const key = String(id).toLowerCase();
  if (key === 'angry') {
    // a short rough minor second
    return { notes: [hz(146.83, 0), hz(146.83, 1)], type: 'sawtooth', duration: 0.2 };
  }
  if (LOW.has(key)) {
    // low and falling
    const top = hz(196, step % 7);
    return { notes: [top, hz(top, -4)], type: 'triangle', duration: 0.3 };
  }
  if (UPBEAT.has(key)) {
    // bright major arpeggio, rising
    const root = hz(329.63, step % 12);
    return { notes: [root, hz(root, 4), hz(root, 7)], type: 'sine', duration: 0.24 };
  }
  if (BLIP.has(key)) {
    const root = hz(392, step % 9);
    return { notes: [root, hz(root, 7)], type: 'square', duration: 0.12 };
  }
  // everything else: two pentatonic notes, gently rising
  const root = hz(261.63, step);
  return { notes: [root, hz(root, 5)], type: 'sine', duration: 0.28 };
}

const ONE_SHOTS = ['pop', 'tick', 'success', 'error'];

/**
 * Tiny synthesised UI sounds. Off until you set `enabled = true` or call play().
 * @returns {{ enabled: boolean, volume: number, play(name: string): boolean, stop(): void, destroy(): void }}
 */
export function createSounds(bot, { volume = 0.25, context } = {}) {
  if (!context) needAudio();
  let ctx = context || null;
  let ownsContext = false;
  let master = null;
  let vol = clamp01(Number(volume));
  let enabled = false;
  const live = new Set();
  const offs = [];
  let noise = null;

  const ensure = () => {
    if (!ctx) {
      const Ctor = needAudio();
      ctx = new Ctor();
      ownsContext = true;
    }
    if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
    if (!master) {
      master = ctx.createGain();
      master.gain.value = vol;
      master.connect(ctx.destination);
    }
    return ctx;
  };

  // One soft note: a short attack and an exponential fade so it never clicks.
  const tone = (c, at, freq, dur, type, peak = 0.8, freqEnd = null) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
    live.add(osc);
    osc.onended = () => {
      live.delete(osc);
      osc.disconnect();
      g.disconnect();
    };
  };

  const whoosh = (c, at, up) => {
    if (!noise) {
      noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.4), c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    const [from, to] = up ? [300, 2400] : [2400, 300];
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + 0.32);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.5, at + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
    src.connect(filter).connect(g).connect(master);
    src.start(at);
    src.stop(at + 0.36);
    live.add(src);
    src.onended = () => {
      live.delete(src);
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  };

  const chime = (c, at, id, index) => {
    const { notes, type, duration } = chimeFor(id, index);
    // Notes overlap a little; the whole chime stays under 400ms.
    notes.forEach((f, i) => tone(c, at + i * 0.07, f, duration, type, type === 'sine' || type === 'triangle' ? 0.7 : 0.35));
  };

  const play = (name, detail) => {
    let c;
    try {
      c = ensure();
    } catch {
      return false;
    }
    // Browsers keep a context suspended until the user has interacted. Skip
    // the sound instead of letting it queue up and burst out later.
    if (c.state !== 'running') return false;
    const at = c.currentTime + 0.01;
    switch (name) {
      case 'chime':
        chime(c, at, detail?.id ?? bot.feeling?.id ?? '', detail?.index ?? bot.feeling?.index ?? 0);
        break;
      case 'whoosh':
        whoosh(c, at, true);
        break;
      case 'whoosh-off':
        whoosh(c, at, false);
        break;
      case 'pop':
        tone(c, at, 620, 0.09, 'sine', 0.9, 260);
        break;
      case 'tick':
        tone(c, at, 1800, 0.04, 'triangle', 0.5);
        break;
      case 'success':
        [523.25, 659.25, 783.99].forEach((f, i) => tone(c, at + i * 0.07, f, 0.2, 'sine', 0.7));
        break;
      case 'error':
        tone(c, at, 196, 0.14, 'sawtooth', 0.35);
        tone(c, at + 0.12, 147, 0.2, 'sawtooth', 0.35);
        break;
      default:
        throw new Error(`feeling-bot: unknown sound "${name}". Try ${['chime', 'whoosh', 'whoosh-off', ...ONE_SHOTS].join(', ')}.`);
    }
    return true;
  };

  const subscribe = () => {
    if (offs.length || !bot || typeof bot.on !== 'function') return;
    offs.push(
      bot.on('feeling', (f) => enabled && play('chime', f)),
      bot.on('thinking', (on) => enabled && play(on ? 'whoosh' : 'whoosh-off')),
    );
  };
  const unsubscribe = () => offs.splice(0).forEach((off) => off());

  const api = {
    get enabled() {
      return enabled;
    },
    set enabled(v) {
      enabled = !!v;
      if (enabled) subscribe();
      else unsubscribe();
    },
    get volume() {
      return vol;
    },
    set volume(v) {
      vol = clamp01(Number(v) || 0);
      if (master) master.gain.value = vol;
    },
    play,
    /** Silence anything still playing. */
    stop() {
      for (const n of [...live]) {
        try {
          n.stop();
        } catch {
          /* not started or already stopped */
        }
      }
      live.clear();
    },
    destroy() {
      unsubscribe();
      enabled = false;
      api.stop();
      if (master) master.disconnect();
      master = null;
      if (ownsContext && ctx) ctx.close?.().catch?.(() => {});
      if (ownsContext) ctx = null;
    },
  };
  return api;
}
