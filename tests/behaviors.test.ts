import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSISTANT_STATES, FEELING_FALLBACKS, attachBehaviors, feelingFromText } from '../src/behaviors.js';

const ORIGINAL = ['calm', 'warm', 'listening', 'curious', 'thinking', 'unsure', 'delighted', 'startled', 'angry', 'deflated'];
const ADDED = ['sleepy', 'sad', 'excited', 'loving', 'proud', 'shy', 'confused', 'bored', 'anxious', 'focused', 'playful', 'sick', 'grateful', 'mischievous', 'embarrassed', 'determined'];
const ALL = [...ORIGINAL, ...ADDED];

// A bot with the same surface as the real one, and a clock we move by hand.
function fakeBot(ids = ALL) {
  const handlers = { feeling: new Set<Function>(), thinking: new Set<Function>() };
  const log: string[] = [];
  let index = 0;
  let thinking = false;
  const bot = {
    energy: 0,
    energies: [] as number[],
    log,
    get feeling() {
      return { index, id: ids[index], name: ids[index] };
    },
    get feelings() {
      return ids.map((id, i) => ({ index: i, id, name: id }));
    },
    get thinking() {
      return thinking;
    },
    setFeeling(key: string) {
      const i = ids.indexOf(key);
      if (i < 0) throw new Error(`no feeling ${key}`);
      if (i !== index) {
        index = i;
        log.push(`feeling:${key}`);
        handlers.feeling.forEach((fn) => fn(bot.feeling));
      }
      return bot;
    },
    setThinking(on: boolean) {
      if (!!on !== thinking) {
        thinking = !!on;
        log.push(`thinking:${thinking}`);
        handlers.thinking.forEach((fn) => fn(thinking));
      }
      return bot;
    },
    setEnergy(v: number) {
      bot.energy = v;
      bot.energies.push(v);
      return bot;
    },
    on(name: 'feeling' | 'thinking', fn: Function) {
      handlers[name].add(fn);
      return () => handlers[name].delete(fn);
    },
  };
  return bot;
}

function fakeClock() {
  let time = 0;
  let nextId = 1;
  const pending = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimeout(fn: () => void, ms: number) {
      const id = nextId++;
      pending.set(id, { at: time + ms, fn });
      return id;
    },
    clearTimeout(id: number) {
      pending.delete(id);
    },
    now: () => time,
    get pending() {
      return pending.size;
    },
    // Move time forward, running timers (including ones they add) in order.
    tick(ms: number) {
      const end = time + ms;
      for (;;) {
        let first: [number, { at: number; fn: () => void }] | null = null;
        for (const entry of pending) if (entry[1].at <= end && (!first || entry[1].at < first[1].at)) first = entry;
        if (!first) break;
        pending.delete(first[0]);
        time = Math.max(time, first[1].at);
        first[1].fn();
      }
      time = end;
    },
  };
}

function setup(ids = ALL, options = {}) {
  const bot = fakeBot(ids);
  const clock = fakeClock();
  const b = attachBehaviors(bot, { setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, now: clock.now, ...options });
  return { bot, clock, b };
}

// --- feelingFromText -------------------------------------------------------------

const CASES: [string, string][] = [
  ['Everything is calm and peaceful today', 'calm'],
  ['Hello, welcome! Nice to meet you', 'warm'],
  ['Go ahead, I am listening', 'listening'],
  ['I wonder how this works', 'curious'],
  ['Hmm, let me think about it', 'thinking'],
  ['Maybe, I am not sure', 'unsure'],
  ['This is wonderful, I am so happy', 'delighted'],
  ['Whoa, that was sudden', 'startled'],
  ['I am furious, this is unacceptable', 'angry'],
  ['I failed and I am so disappointed', 'deflated'],
  ['I am so tired and sleepy', 'sleepy'],
  ['I feel sad and lonely tonight', 'sad'],
  ['I am so excited, I can\'t wait', 'excited'],
  ['I love you so much', 'loving'],
  ['I am proud, we nailed it', 'proud'],
  ['Um, sorry to bother you, I am a bit shy', 'shy'],
  ['I am confused, that makes no sense', 'confused'],
  ['This is boring, I am so bored', 'bored'],
  ['I am worried and nervous about the deadline', 'anxious'],
  ['I need to focus and concentrate', 'focused'],
  ['Haha, that joke was silly, just kidding', 'playful'],
  ['I feel sick, I have a fever and a cough', 'sick'],
  ['Thank you, I really appreciate it', 'grateful'],
  ['Hehe, I am up to something, sneaky plan', 'mischievous'],
  ['Oops, how embarrassing, my bad', 'embarrassed'],
  ['I will never give up, challenge accepted', 'determined'],
];

test('feelingFromText reads each of the 26 feelings from plain sentences', () => {
  for (const [text, want] of CASES) {
    const got = feelingFromText(text);
    assert.equal(got.id, want, `"${text}" gave ${got.id} (${got.matches.join(', ')})`);
    assert.ok(got.score > 0, `"${text}" should score above 0`);
    assert.ok(got.matches.length > 0, `"${text}" should say what matched`);
  }
  assert.deepEqual(new Set(CASES.map(([, id]) => id)), new Set(ALL));
});

test('feelingFromText: neutral and empty text is calm with no score', () => {
  for (const text of ['', '   ', 'The quick brown fox', null, undefined]) {
    assert.deepEqual(feelingFromText(text as string), { id: 'calm', score: 0, matches: [] });
  }
});

test('feelingFromText: negation', () => {
  assert.notEqual(feelingFromText('not happy').id, 'delighted');
  assert.equal(feelingFromText('I am not happy').id, 'sad');
  assert.equal(feelingFromText('not bad').id, 'warm');
  assert.equal(feelingFromText("it isn't terrible").id, 'warm');
  assert.equal(feelingFromText("I don't love this").id, 'sad');
  // A comma ends the reach of "not".
  assert.equal(feelingFromText('Not today, I am happy').id, 'delighted');
  assert.deepEqual(feelingFromText('not happy').matches, ['not happy']);
});

test('feelingFromText: intensifiers and exclamation marks raise the score', () => {
  const plain = feelingFromText('happy').score;
  assert.ok(feelingFromText('very happy').score > plain);
  assert.ok(feelingFromText('so happy').score > plain);
  assert.ok(feelingFromText('a bit happy').score < plain);
  assert.ok(feelingFromText('happy!!!').score > feelingFromText('happy!').score);
  assert.ok(feelingFromText('happy!').score > plain);
  assert.deepEqual(feelingFromText('great!').matches, ['great', '!']);
  const only = feelingFromText('!!!');
  assert.equal(only.id, 'excited');
  assert.deepEqual(only.matches, ['!']);
});

test('feelingFromText: questions, ALL CAPS and emoji', () => {
  assert.equal(feelingFromText('Is it ready?').id, 'curious');
  assert.equal(feelingFromText('Is it ready??').id, 'confused');
  assert.equal(feelingFromText('what?!').id, 'startled');
  assert.equal(feelingFromText('WHY IS THIS NOT WORKING').id, 'angry');
  assert.equal(feelingFromText('STOP').id, 'angry');
  assert.equal(feelingFromText('I LOVE THIS').id, 'loving');
  assert.equal(feelingFromText('😂').id, 'playful');
  assert.equal(feelingFromText('😴').id, 'sleepy');
  assert.equal(feelingFromText('😢').id, 'sad');
  assert.equal(feelingFromText('🙏').id, 'grateful');
  assert.equal(feelingFromText('❤️').id, 'loving');
  assert.equal(feelingFromText('see you :)').id, 'delighted');
  assert.equal(feelingFromText('>:(').id, 'angry');
  assert.deepEqual(feelingFromText('🤔').matches, ['🤔']);
});

test('feelingFromText: the example from the demo reads as a positive feeling', () => {
  const got = feelingFromText('This is amazing, thank you!!');
  assert.ok(['delighted', 'grateful'].includes(got.id), got.id);
  assert.ok(got.matches.includes('!'));
});

test('feelingFromText: ids limits the answer and falls back down the chain', () => {
  assert.equal(feelingFromText('I am so sad and lonely', { ids: ORIGINAL }).id, 'deflated');
  assert.equal(feelingFromText('I am so excited', { ids: ORIGINAL }).id, 'delighted');
  assert.equal(feelingFromText('I am so confused', { ids: ORIGINAL }).id, 'unsure');
  assert.equal(feelingFromText('Thank you so much', { ids: ORIGINAL }).id, 'warm');
  assert.equal(feelingFromText('I am so sleepy', { ids: ORIGINAL }).id, 'calm');
  assert.equal(feelingFromText('I am so sad', { ids: ['calm'] }).id, 'calm');
  assert.equal(feelingFromText('I am so sad', { ids: ALL.map((id) => ({ id })) }).id, 'sad');
  // Whatever the text says, the answer is always one of the ids.
  for (const [text] of CASES) assert.ok(ORIGINAL.includes(feelingFromText(text, { ids: ORIGINAL }).id), text);
});

test('FEELING_FALLBACKS only points at known ids and always reaches calm', () => {
  assert.equal(FEELING_FALLBACKS.sad, 'deflated');
  assert.equal(FEELING_FALLBACKS.excited, 'delighted');
  assert.equal(FEELING_FALLBACKS.confused, 'unsure');
  assert.equal(FEELING_FALLBACKS.grateful, 'warm');
  assert.ok(Object.isFrozen(FEELING_FALLBACKS));
  for (const id of ALL.filter((x) => x !== 'calm')) {
    let cur = id;
    for (let hops = 0; cur !== 'calm'; hops++) {
      assert.ok(hops < 10, `${id} never reaches calm`);
      cur = FEELING_FALLBACKS[cur];
      assert.ok(ALL.includes(cur), `${id} falls back to unknown ${cur}`);
    }
  }
});

// --- states ------------------------------------------------------------------------

test('ASSISTANT_STATES is frozen and has the eight states', () => {
  assert.deepEqual(Object.keys(ASSISTANT_STATES), ['idle', 'listening', 'thinking', 'speaking', 'success', 'error', 'confused', 'alert']);
  assert.ok(Object.isFrozen(ASSISTANT_STATES));
  for (const def of Object.values(ASSISTANT_STATES)) assert.ok(Object.isFrozen(def));
  assert.deepEqual(ASSISTANT_STATES.success, { feeling: 'delighted', thinking: false, returnAfter: 2.5 });
  assert.equal(ASSISTANT_STATES.error.returnAfter, 3);
  assert.equal(ASSISTANT_STATES.alert.returnAfter, 1.5);
});

test('setState applies every ASSISTANT_STATES entry', () => {
  for (const [name, def] of Object.entries(ASSISTANT_STATES)) {
    const { bot, b } = setup();
    bot.setFeeling('angry');
    b.setState(name);
    assert.equal(bot.feeling.id, def.feeling, name);
    assert.equal(bot.thinking, def.thinking, name);
    assert.equal(b.state, name);
    b.destroy();
  }
});

test('thinking turns the head into the ball and the next state turns it off', () => {
  const { bot, b } = setup();
  b.setState('thinking');
  assert.equal(bot.thinking, true);
  b.setState('speaking');
  assert.equal(bot.thinking, false);
  assert.equal(bot.feeling.id, 'warm');
});

test('setState throws a clear error for an unknown state', () => {
  const { b } = setup();
  assert.throws(() => b.setState('dancing'), /unknown assistant state "dancing".*idle/);
});

test('timed states return to idle, and not if something else was set meanwhile', () => {
  for (const [name, seconds] of [['success', 2.5], ['error', 3], ['alert', 1.5]] as const) {
    const { bot, clock, b } = setup();
    b.setState(name);
    clock.tick(seconds * 1000 - 10);
    assert.equal(b.state, name, `${name} still showing`);
    clock.tick(20);
    assert.equal(b.state, 'idle', `${name} back to idle`);
    assert.equal(bot.feeling.id, 'calm');
    assert.equal(clock.pending, 0);
  }
  const { bot, clock, b } = setup();
  b.setState('success');
  clock.tick(1000);
  b.setState('listening');
  clock.tick(5000);
  assert.equal(b.state, 'listening');
  assert.equal(bot.feeling.id, 'listening');
  // A change made from outside also wins.
  b.setState('error');
  clock.tick(500);
  bot.setFeeling('proud');
  assert.equal(b.state, null);
  clock.tick(5000);
  assert.equal(bot.feeling.id, 'proud');
});

test('custom states are merged and fall back when the bot lacks the feeling', () => {
  const { bot, b } = setup(ORIGINAL, { states: { cheer: { feeling: 'excited', thinking: false, returnAfter: 1 } } });
  b.setState('cheer');
  assert.equal(bot.feeling.id, 'delighted');
  assert.equal(b.states.cheer.returnAfter, 1);
  assert.ok('idle' in b.states);
  b.setState('thinking');
  assert.equal(bot.thinking, true);
});

test('state and done events fire; on() rejects unknown events', () => {
  const { clock, b } = setup();
  const seen: unknown[] = [];
  b.on('state', (s: unknown) => seen.push(s));
  b.setState('success');
  clock.tick(2600);
  assert.deepEqual(seen, ['success', 'idle']);
  assert.throws(() => b.on('nope', () => {}), /unknown behaviour event/);
  const off = b.on('state', (s: unknown) => seen.push(`late ${s}`));
  off();
  b.setState('error');
  assert.equal(seen.at(-1), 'error');
});

// --- react ---------------------------------------------------------------------------

test('react shows a feeling and then restores the feeling and thinking from before', async () => {
  const { bot, clock, b } = setup();
  bot.setFeeling('curious');
  bot.setThinking(true);
  let done = false;
  const p = b.react('delighted', { seconds: 2 }).then(() => (done = true));
  assert.equal(bot.feeling.id, 'delighted');
  assert.equal(bot.thinking, false);
  clock.tick(1900);
  assert.equal(bot.feeling.id, 'delighted');
  clock.tick(200);
  await p;
  assert.equal(done, true);
  assert.equal(bot.feeling.id, 'curious');
  assert.equal(bot.thinking, true);
  assert.equal(clock.pending, 0);
});

test('react can show the ball, and defaults to two seconds', () => {
  const { bot, clock, b } = setup();
  b.react('thinking', { thinking: true });
  assert.equal(bot.thinking, true);
  clock.tick(2001);
  assert.equal(bot.thinking, false);
  assert.equal(bot.feeling.id, 'calm');
});

test('nested reacts return to the original, not to each other', async () => {
  const { bot, clock, b } = setup();
  bot.setFeeling('warm');
  const a = b.react('delighted', { seconds: 3 });
  clock.tick(1000);
  const inner = b.react('startled', { seconds: 1 });
  assert.equal(bot.feeling.id, 'startled');
  clock.tick(1000);
  assert.equal(bot.feeling.id, 'warm', 'inner ended: back to the original');
  clock.tick(5000);
  await Promise.all([a, inner]);
  assert.equal(bot.feeling.id, 'warm');
  // The outer one ending first leaves the newer reaction alone until it ends.
  const outer = b.react('sad', { seconds: 1 });
  clock.tick(500);
  const second = b.react('proud', { seconds: 2 });
  clock.tick(600);
  assert.equal(bot.feeling.id, 'proud');
  clock.tick(2000);
  await Promise.all([outer, second]);
  assert.equal(bot.feeling.id, 'warm');
  assert.equal(clock.pending, 0);
});

test('stop() cancels a react without restoring, and resolves its promise', async () => {
  const { bot, clock, b } = setup();
  const p = b.react('proud', { seconds: 2 });
  b.stop();
  await p;
  clock.tick(5000);
  assert.equal(bot.feeling.id, 'proud');
  assert.equal(clock.pending, 0);
});

// --- play ----------------------------------------------------------------------------

test('play runs steps in order and resolves at the end', async () => {
  const { bot, clock, b } = setup();
  const steps: unknown[] = [];
  b.on('step', (s: { index: number }) => steps.push(s.index));
  const stateEvents: unknown[] = [];
  b.on('state', (s: unknown) => stateEvents.push(s));
  const p = b.play([
    { feeling: 'curious', seconds: 2 },
    { thinking: true, seconds: 3 },
    { state: 'success' },
    { say: 'All done!' },
    { wait: 1 },
  ]);
  assert.equal(bot.feeling.id, 'curious');
  assert.equal(bot.thinking, false);
  clock.tick(2000);
  assert.equal(bot.thinking, true);
  clock.tick(3000);
  assert.equal(bot.feeling.id, 'delighted');
  assert.equal(bot.thinking, false);
  clock.tick(2500);
  assert.deepEqual(stateEvents.slice(0, 2), ['success', 'idle'], 'the success state ended in idle');
  assert.deepEqual(steps, [0, 1, 2, 3]);
  clock.tick(10_000);
  await p;
  assert.deepEqual(steps, [0, 1, 2, 3, 4]);
  assert.equal(bot.energy, 0);
  assert.equal(clock.pending, 0);
});

test('play stop() cancels the rest of the script', async () => {
  const { bot, clock, b } = setup();
  const p = b.play([{ feeling: 'curious', seconds: 2 }, { feeling: 'proud', seconds: 2 }]);
  clock.tick(1000);
  b.stop();
  await p;
  clock.tick(10_000);
  assert.equal(bot.feeling.id, 'curious');
  assert.equal(clock.pending, 0);
});

test('play loops until stopped, and a zero-length loop ends instead of spinning', () => {
  const { bot, clock, b } = setup();
  b.play([{ feeling: 'curious', seconds: 1 }, { feeling: 'proud', seconds: 1 }], { loop: true });
  clock.tick(5000);
  assert.equal(bot.feeling.id, 'proud');
  clock.tick(1000);
  assert.equal(bot.feeling.id, 'curious');
  b.stop();
  assert.equal(clock.pending, 0);
  assert.doesNotThrow(() => b.play([{ wait: 0 }], { loop: true }));
  clock.tick(10);
});

test('play checks its steps up front', () => {
  const { b } = setup();
  assert.throws(() => b.play('nope' as unknown as []), /array of steps/);
  assert.throws(() => b.play([{ colour: 'red' }]), /step 0/);
  assert.throws(() => b.play([{ state: 'dancing' }]), /unknown assistant state/);
});

// --- say -----------------------------------------------------------------------------

test('say picks a feeling, pulses the energy, and ends at zero', async () => {
  const { bot, clock, b } = setup();
  const said: { id: string; seconds: number }[] = [];
  b.on('say', (s: { id: string; seconds: number }) => said.push(s));
  const p = b.say('Great, that is amazing news!', { wordsPerMinute: 170 });
  assert.equal(bot.feeling.id, 'delighted');
  assert.equal(bot.thinking, false);
  assert.equal(said.length, 1);
  clock.tick(500);
  assert.ok(bot.energy > 0 || bot.energies.length > 1, 'energy moves while speaking');
  clock.tick(30_000);
  await p;
  assert.equal(bot.energy, 0);
  assert.ok(bot.energies.some((v) => v > 0.4), 'energy pulses reach a clear level');
  assert.ok(bot.energies.every((v) => v >= 0 && v <= 1));
  assert.equal(clock.pending, 0);
});

test('say rhythm is deterministic and slower at a lower speed', () => {
  const run = (wpm: number) => {
    const { bot, clock, b } = setup();
    b.say('Hello there, my friend. How are you today?', { wordsPerMinute: wpm });
    let seconds = 0;
    while (clock.pending && seconds < 60) {
      clock.tick(100);
      seconds += 0.1;
    }
    return { energies: bot.energies, seconds };
  };
  const a = run(170);
  assert.deepEqual(run(170).energies, a.energies);
  assert.ok(run(100).seconds > a.seconds);
  assert.equal(a.energies.at(-1), 0);
  // Full stops and commas leave a pause: energy drops to 0 in the middle.
  assert.ok(a.energies.slice(1, -1).includes(0));
});

test('a new say cancels the previous one; empty text ends at once', async () => {
  const { bot, clock, b } = setup();
  const first = b.say('This is a rather long sentence that goes on and on for a while');
  clock.tick(300);
  const second = b.say('Hi');
  await first;
  clock.tick(60_000);
  await second;
  assert.equal(bot.energy, 0);
  assert.equal(clock.pending, 0);
  const energies = bot.energies.length;
  const empty = b.say('   ');
  clock.tick(1);
  await empty;
  assert.equal(bot.energy, 0);
  assert.ok(bot.energies.length >= energies);
});

test('stop() cancels a say and sets the energy to 0', async () => {
  const { bot, clock, b } = setup();
  const p = b.say('Some words to say out loud for a little while');
  clock.tick(400);
  b.stop();
  await p;
  assert.equal(bot.energy, 0);
  assert.equal(clock.pending, 0);
});

// --- tour and idle -----------------------------------------------------------------------

test('tour plays every feeling in turn and stops', async () => {
  const { bot, clock, b } = setup();
  const p = b.tour({ seconds: 1, loop: false });
  assert.equal(b.touring, true);
  const seen = [bot.feeling.id];
  for (let i = 0; i < 40; i++) {
    clock.tick(1000);
    if (seen.at(-1) !== bot.feeling.id) seen.push(bot.feeling.id);
  }
  await p;
  assert.equal(b.touring, false);
  assert.deepEqual(new Set(seen), new Set(ALL));
  assert.equal(clock.pending, 0);
});

test('a looping tour keeps going until stop(), and an outside change stops it', () => {
  const { bot, clock, b } = setup(ORIGINAL);
  b.tour({ seconds: 1 });
  clock.tick(25_000);
  assert.equal(b.touring, true);
  b.stop();
  assert.equal(b.touring, false);
  assert.equal(clock.pending, 0);
  b.tour({ seconds: 1 });
  bot.setFeeling('angry');
  assert.equal(b.touring, false);
});

test('idle life drifts after a quiet spell and any outside change resets the clock', () => {
  const { bot, clock, b } = setup();
  b.idle({ after: 10, every: 5 });
  assert.equal(b.idling, true);
  clock.tick(9000);
  assert.equal(bot.feeling.id, 'calm');
  bot.setFeeling('proud'); // outside change
  clock.tick(9000);
  assert.equal(bot.feeling.id, 'proud', 'the clock started again');
  clock.tick(1500);
  const first = bot.feeling.id;
  assert.ok(['calm', 'curious', 'sleepy', 'bored'].includes(first), first);
  clock.tick(5000);
  assert.notEqual(bot.feeling.id, first, 'drifts again after every');
  b.idle(false);
  assert.equal(b.idling, false);
  assert.equal(clock.pending, 0);
});

test('idle life only uses gentle feelings the bot has, or the ones you pass', () => {
  const { bot, clock, b } = setup(ORIGINAL);
  b.idle({ after: 1, every: 1 });
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    clock.tick(1000);
    seen.add(bot.feeling.id);
  }
  assert.deepEqual([...seen].sort(), ['calm', 'curious']);
  b.idle({ after: 1, every: 1, feelings: ['proud', 'warm'] });
  seen.clear();
  for (let i = 0; i < 12; i++) {
    clock.tick(1000);
    seen.add(bot.feeling.id);
  }
  assert.ok(seen.has('warm'));
  assert.ok([...seen].every((id) => ['warm', 'delighted'].includes(id)), [...seen].join());
});

test('idle life does not interrupt thinking or speaking', () => {
  const { bot, clock, b } = setup();
  b.setState('thinking');
  b.idle({ after: 1, every: 1 });
  clock.tick(10_000);
  assert.equal(bot.feeling.id, 'thinking');
  assert.equal(bot.thinking, true);
});

// --- destroy ---------------------------------------------------------------------------

test('destroy() leaves no timers or listeners, and later calls do nothing', async () => {
  const { bot, clock, b } = setup();
  b.idle({ after: 5, every: 2 });
  b.setState('success');
  b.react('proud', { seconds: 4 });
  b.play([{ feeling: 'curious', seconds: 10 }], { loop: true });
  b.say('A fairly long sentence to keep the timers busy');
  b.tour({ seconds: 3 });
  assert.ok(clock.pending > 0);
  const events: unknown[] = [];
  b.on('state', (s: unknown) => events.push(s));
  b.destroy();
  assert.equal(clock.pending, 0);
  const before = bot.log.length;
  clock.tick(120_000);
  assert.equal(bot.log.length, before);
  assert.equal(bot.energy, 0);
  assert.deepEqual(events, []);
  b.setState('error');
  await b.say('still quiet');
  await b.react('sad');
  assert.equal(clock.pending, 0);
  assert.doesNotThrow(() => b.destroy());
  // The bot no longer reports to the controller.
  bot.setFeeling('angry');
  assert.equal(clock.pending, 0);
});

test('stop() leaves no timers running (idle life aside)', () => {
  const { clock, b } = setup();
  b.setState('success');
  b.react('proud');
  b.play([{ feeling: 'curious', seconds: 5 }], { loop: true });
  b.say('Words words words');
  b.tour();
  b.stop();
  assert.equal(clock.pending, 0);
});

test('works with the real default timers', async () => {
  const bot = fakeBot();
  const b = attachBehaviors(bot);
  await b.react('proud', { seconds: 0.01 });
  assert.equal(bot.feeling.id, 'calm');
  b.destroy();
});
