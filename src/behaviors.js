// Behaviours on top of a bot: read a feeling out of text, show assistant states
// (listening, thinking, speaking...), speak with a rhythm, play scripts, tour
// every feeling and drift gently when nothing is happening.
//
// Pure logic over the public bot API (setFeeling, setThinking, setEnergy,
// feeling, feelings, thinking, on). No DOM and no import from bot.js, so it
// runs in Node tests against a fake bot. Everything is local and deterministic.

const ORIGINAL = ['calm', 'warm', 'listening', 'curious', 'thinking', 'unsure', 'delighted', 'startled', 'angry', 'deflated'];
const ADDED = ['sleepy', 'sad', 'excited', 'loving', 'proud', 'shy', 'confused', 'bored', 'anxious', 'focused', 'playful', 'sick', 'grateful', 'mischievous', 'embarrassed', 'determined'];
const ALL = [...ORIGINAL, ...ADDED];
// Ties go to the earlier feeling; plain calm never wins a tie.
const RANK = new Map(ALL.map((id, i) => [id, id === 'calm' ? 99 : i]));

/**
 * Where to go when the bot does not have a feeling. Each id points at one
 * nearby id; the chain is followed until a feeling the bot has, then calm.
 */
export const FEELING_FALLBACKS = Object.freeze({
  sad: 'deflated',
  excited: 'delighted',
  confused: 'unsure',
  grateful: 'warm',
  loving: 'warm',
  proud: 'delighted',
  playful: 'delighted',
  shy: 'unsure',
  embarrassed: 'unsure',
  anxious: 'unsure',
  sick: 'deflated',
  bored: 'calm',
  sleepy: 'calm',
  focused: 'thinking',
  determined: 'focused',
  mischievous: 'curious',
  delighted: 'warm',
  startled: 'curious',
  angry: 'deflated',
  warm: 'calm',
  listening: 'calm',
  curious: 'calm',
  thinking: 'calm',
  unsure: 'calm',
  deflated: 'calm',
});

// --- the word list ----------------------------------------------------------
// [feeling, weight, 'words and phrases, separated by commas']. A word may
// appear under several feelings. Weights run from 0.4 (a hint) to about 2.

const WORDS = [
  ['calm', 0.8, "calm, calmly, relax, relaxed, relaxing, peaceful, serene, steady, quiet, gentle, breathe, breathing, fine, okay, ok, alright, no worries, no problem, all good, take it easy, chill, chilled, easy, mellow, tranquil, zen, content, no thank you, no thanks"],
  ['warm', 0.9, "hello, hi, hey, hiya, welcome, friendly, kind, kindly, nice, sweet, cozy, cosy, comfortable, pleasant, glad, pleased, good, good morning, good evening, good afternoon, cheerful, thoughtful, caring, generous, lovely, take care, nice to meet you, pleasure, my pleasure, welcome back, happy to help, here to help, of course, certainly, gladly, how are you"],
  ['listening', 1.0, "listen, listening, listens, hear, hearing, heard, tell me, go on, go ahead, continue, mhm, i see, understood, noted, got it, all ears, say more, please continue, carry on"],
  ['curious', 1.0, "wonder, wondering, curious, curiosity, interesting, interested, intrigued, fascinating, fascinated, tell me more, what if, explore, exploring, discover, how come, i wonder, investigate, find out, show me"],
  ['curious', 0.5, "why, how, what, which, question, questions"],
  ['curious', 0.4, "who, where, when"],
  ['thinking', 1.0, "think, thinking, ponder, pondering, consider, considering, analyse, analyze, analysing, analyzing, calculate, calculating, compute, computing, processing, loading, reasoning, searching, reflect, reflecting, brainstorm, brainstorming, mulling, figure out, figuring, looking into, let me see, one moment, let me check, bear with me, hold on, stand by"],
  ['thinking', 1.4, "hmm, hmmm, hmmmm, hm, let me think"],
  ['thinking', 0.6, "wait, thoughts"],
  ['unsure', 1.0, "possibly, hesitate, hesitating, iffy, sceptical, skeptical, doubt, i guess, i suppose, who knows, it depends, ambiguous, questionable, dunno"],
  ['unsure', 1.3, "maybe, perhaps, unsure, uncertain, uncertainty, not sure, not certain, hard to say, i don't know, don't know, doubtful, hesitant"],
  ['unsure', 0.6, "probably, might, depends, kind of, sort of, kinda, seems, apparently"],
  ['confused', 1.4, "confused, confusing, confusion, puzzled, puzzling, baffled, bewildered, perplexed, makes no sense, doesn't make sense, does not make sense, don't understand, do not understand, didn't understand, don't get it, what do you mean, wait what, i'm lost, not following"],
  ['confused', 1.0, "huh, no idea, what does that mean, mixed up, come again, say what, unclear, scratching my head"],
  ['confused', 0.7, "lost, weird, strange, odd"],
  ['delighted', 1.3, "happy, delighted, delight, joy, joyful, joyous, great, awesome, wonderful, brilliant, excellent, perfect, yay, hooray, hurray, yippee, congrats, superb, terrific, outstanding, splendid, marvelous, marvellous, magnificent, glorious, good news, great news, enjoy, enjoyed, enjoying, smile, smiling"],
  ['delighted', 1.5, "amazing, fantastic, congratulations, ecstatic, overjoyed, elated"],
  ['delighted', 0.8, "yes, won, win, cool, success, successful, succeeded, best"],
  ['delighted', 0.5, "finished, completed, all done, better"],
  ['startled', 1.2, "whoa, woah, surprise, surprised, surprising, shocked, shock, shocking, suddenly, sudden, omg, oh my god, oh my gosh, yikes, gasp, unexpected, unexpectedly, no way, can't believe, cannot believe, unbelievable, jumped, eek, aah, ahh, holy, bang, out of nowhere, didn't see that coming"],
  ['startled', 1.6, "startled, startle"],
  ['startled', 1.0, "wow, oh no, what the"],
  ['angry', 1.4, "angry, anger, furious, hate, hated, hating, rage, raging, livid, pissed, shut up, unacceptable, wtf, what the hell, fed up, frustrated, frustrating, frustration, outrageous, grr, grrr, argh, damn, disrespect"],
  ['angry', 1.0, "mad, annoyed, annoying, irritated, irritating, stupid, idiot, idiots, ridiculous, crap, garbage, useless, sucks, offended, insulting, disgusting, sick of, worst"],
  ['angry', 0.8, "terrible, awful, ugh, trash, suck"],
  ['deflated', 1.3, "fail, failed, failure, disappointed, disappointing, disappointment, let down, defeat, defeated, gave up, give up, giving up, bummer, no luck, ruined, ruin, went wrong, didn't work, doesn't work, not working, isn't working, won't work, does not work, did not work, hopeless, helpless, unfortunately, flopped, rejected, rejection, bad day"],
  ['deflated', 1.0, "lose, oh well, sigh, too bad, never mind, nevermind, wasted, broken, broke, pointless, regret, too late, denied, crashed, failing"],
  ['deflated', 0.8, "error, errors, wrong, bad, crash, sadly"],
  ['sleepy', 1.5, "sleepy, tired, asleep, yawn, yawning, drowsy, exhausted, nap, napping, bedtime, good night, goodnight, night night, zzz, zzzz, fatigued, fatigue, weary, worn out, burned out, burnt out, doze, dozing, groggy, up all night, sleep deprived"],
  ['sleepy', 1.0, "sleep, sleeping, snooze, sluggish, lethargic, insomnia, overslept"],
  ['sleepy', 0.6, "bed, rest, dream, dreaming, coffee"],
  ['sad', 1.5, "sad, sadness, unhappy, cry, crying, cried, lonely, loneliness, grief, grieving, heartbroken, heartbreak, depressed, depression, sorrow, miserable, mourn, mourning, devastated, sobbing, weeping, tragic, feel down, feeling blue"],
  ['sad', 1.2, "tears, hurt, hurts, hurting, gloomy, died, death, funeral, loss, upset, passed away, rough day, tough day, hard time, broke up, breakup, sob, weep"],
  ['sad', 0.7, "alone, miss, missing, down, sadly, blue"],
  ['excited', 1.5, "excited, exciting, excitement, thrilled, pumped, stoked, hyped, eager, eagerly, celebrate, celebrating, celebration, can't wait, cannot wait, let's go, lets go, woohoo, woo, psyched, enthusiastic, enthusiasm, buzzing, game on, confetti"],
  ['excited', 1.1, "party, hype, incredible, epic, insane, adrenaline, fireworks"],
  ['excited', 0.7, "finally, holiday, vacation"],
  ['loving', 1.5, "love, loved, loving, loves, adore, adorable, darling, sweetheart, hug, hugs, hugging, kiss, kisses, xoxo, cherish, affection, affectionate, beloved, cuddle, cuddles, snuggle, soulmate, romantic, romance, mean the world, my love, luv"],
  ['loving', 2.0, "i love you, love you, in love"],
  ['loving', 1.0, "cute, fond, dear, heart, hearts, miss you, crush"],
  ['delighted', 0.5, "love, loved, loves"],
  ['proud', 1.5, "proud, pride, accomplished, accomplishment, achievement, achieved, achieve, nailed, did it, we did it, victory, victorious, triumph, triumphant, mastered, good job, great job, nice job, nice work, good work, great work, well done, level up, levelled up, leveled up, crushed it, nailed it, smashed it, killed it, graduated, graduation, promoted, personal best, hard work paid off"],
  ['proud', 1.1, "champion, winner, milestone, shipped, launched, award, trophy, medal, promotion, worked hard, i built, i finished"],
  ['delighted', 0.5, "well done, good job, great job"],
  ['shy', 1.5, "shy, shyly, timid, timidly, bashful, introvert, introverted, sorry to bother, if it's okay, if that's okay, if that's ok, if you don't mind, excuse me, small voice, tiny voice"],
  ['shy', 0.9, "um, umm, ummm, uh, uhh, erm, hide, hiding, reserved, whisper, whispers, whispering, mumble, new here, quietly"],
  ['shy', 0.6, "blush, blushing"],
  ['playful', 1.3, "play, playing, played, playful, playfully, fun, funny, joke, jokes, joking, haha, hahaha, hehe, lol, lmao, rofl, silly, tease, teasing, giggle, giggling, goofy, just kidding, jk, kidding, wanna play, let's play, banter, whee, wheee, hilarious, peekaboo, tickle, tickles, bleh"],
  ['playful', 0.8, "game, games, wink, bounce, bouncy, dance, dancing, laugh, laughing, laughed, humor, humour, toy, toys"],
  ['delighted', 0.4, "laugh, laughing, laughed"],
  ['sick', 1.5, "sick, ill, illness, nausea, nauseous, nauseated, vomit, vomiting, puke, flu, fever, cough, coughing, queasy, unwell, dizzy, headache, migraine, under the weather, throwing up, food poisoning, poisoned, sore throat, stomach ache, stomachache, not feeling well, don't feel well, feel awful, feel ill, chills, symptoms"],
  ['sick', 1.0, "sneeze, sneezing, feel off, ache, aching, virus, infection, infected, covid, pain, painful, injured, injury"],
  ['sick', 0.7, "doctor, hospital, medicine, contagious, shivering"],
  ['grateful', 1.5, "thank, thanks, thankful, grateful, gratitude, appreciate, appreciated, appreciation, thx, tysm, blessed, much obliged, i owe you, bless you, you're the best, lifesaver, life saver, means a lot, kind of you, you rock"],
  ['grateful', 1.9, "thank you, much appreciated, thank you so much, can't thank you enough"],
  ['grateful', 1.0, "cheers, ty"],
  ['mischievous', 1.5, "sneaky, sneak, sneaking, mischief, mischievous, scheme, scheming, plotting, trick, tricks, trickster, naughty, devious, cunning, evil grin, evil plan, evil laugh, smirk, smirking, up to something, just between us, muahaha, mwahaha, bwahaha, cheeky, sly, hehehe, hee hee, gotcha"],
  ['mischievous', 0.9, "prank, plot, grin, grinning, secret, secrets, shh, shhh, heh, wicked, villain, winking"],
  ['mischievous', 0.6, "hehe, wink"],
  ['embarrassed', 1.5, "embarrassed, embarrassing, embarrassment, cringe, cringey, oops, oopsie, whoopsie, whoops, my bad, humiliated, humiliating, humiliation, ashamed, shameful, facepalm, silly me, my mistake, forgive me, i messed up, messed up, so awkward, blunder"],
  ['embarrassed', 1.0, "awkward, awkwardly, shame, apologise, apologize, apologies, apology, red face, goof, oh dear"],
  ['embarrassed', 0.8, "sorry, mistake, mistakes, pardon, typo, forgot, i forgot"],
  ['determined', 1.7, "determined, determination, won't give up, will not give up, never give up, never giving up, not giving up, don't give up, i can do this, we can do this, whatever it takes, challenge accepted, bring it on, on a mission, won't stop, unstoppable, relentless"],
  ['determined', 1.4, "resolve, persevere, perseverance, persistent, persistence, keep going, push through, push on, get it done, stay strong, no matter what, no excuses, grit, gritty, try harder, resilient, resilience, dig deep, let's do this, lets do this, committed"],
  ['determined', 1.0, "fight, fighting, mission, commitment, try again, hustle, grind, grinding, tough, again and again"],
  ['focused', 1.5, "focus, focused, focusing, concentrate, concentrating, concentration, locked in, in the zone, attentive, heads down, head down, deep work, pay attention, zero in, on task, dialed in, dialled in, laser focus, no distractions, step by step, diligent, diligently, methodical"],
  ['focused', 1.0, "attention, careful, carefully, precise, precisely, studying, on it, working on, work on, get to work, productive, productivity, thorough, thoroughly"],
  ['focused', 0.8, "study, task, tasks, goal, goals, detail, details, efficient, organised, organized"],
  ['bored', 1.5, "bored, boring, boredom, tedious, monotonous, blah, ho hum, hohum, snoozefest, uninteresting, uninterested, nothing to do, waiting forever, nothing happening, nothing new, couldn't care less, meh"],
  ['bored', 1.1, "dull, same old, repetitive, dragging, drags, still waiting, who cares, don't care, lame, so what, whatever"],
  ['bored', 0.6, "same thing, forever"],
  ['bored', 0.3, "yawn"],
  ['anxious', 1.5, "anxious, anxiety, worried, worry, worrying, worries, nervous, nervously, afraid, fearful, panic, panicking, stressed, stressful, stressing, uneasy, dread, dreading, freaking out, freak out, overwhelmed, terrified, frightened, on edge, hyperventilating, paranoid, apprehensive, emergency, cold feet, butterflies"],
  ['anxious', 1.2, "scared, fear, stress, tense, urgent, urgently, danger, jittery, trembling, unsafe, overwhelming, terrifying"],
  ['anxious', 0.8, "deadline, deadlines, hurry, hurried, rushing, rush, risky, shaky, threat, restless, dangerous, sweating, please help"],
  ['anxious', 0.4, "help, risk"],
  ['startled', 0.3, "scared, terrified"],
  ['sad', 0.3, "sorry, miss you"],
  ['loving', 0.5, "miss"],
  ['playful', 0.5, "hehe, prank"],
];

const LEX = new Map();
let MAX_PHRASE = 1;
for (const [feeling, weight, list] of WORDS) {
  for (const w of list.split(',')) {
    const key = w.trim();
    if (!key) continue;
    MAX_PHRASE = Math.max(MAX_PHRASE, key.split(' ').length);
    if (!LEX.has(key)) LEX.set(key, []);
    LEX.get(key).push([feeling, weight]);
  }
}

const EMOJI_SPEC = [
  ['delighted', 1.2, '😀😃😄😁😊🙂😺👍'],
  ['warm', 0.7, '🙂😊🤗😇👋'],
  ['playful', 1.3, '😆😂🤣😜😝🤪😛😉'],
  ['delighted', 0.4, '😆😂🤣'],
  ['loving', 1.4, '😍🥰😘❤💕💖💗💞💓♥😻'],
  ['sad', 1.3, '😢😭😞😔☹🙁💔'],
  ['deflated', 0.8, '😞😩😫👎'],
  ['angry', 1.4, '😡😠🤬👿'],
  ['startled', 1.3, '😱😲😮😯'],
  ['thinking', 1.2, '🤔'],
  ['curious', 0.8, '🤔🧐'],
  ['confused', 1.2, '😕🤨😵'],
  ['unsure', 0.8, '😟😕'],
  ['sleepy', 1.4, '😴💤🥱'],
  ['sick', 1.4, '🤢🤒🤮😷'],
  ['grateful', 1.3, '🙏'],
  ['mischievous', 1.3, '😏😈'],
  ['embarrassed', 1.3, '😳🤦😅'],
  ['anxious', 1.3, '😬😰😨😧'],
  ['calm', 0.9, '😌🧘'],
  ['excited', 1.4, '🎉🥳🤩🎊'],
  ['proud', 1.3, '🏆🎖🥇'],
  ['determined', 1.3, '💪🔥'],
  ['shy', 1.3, '🙈'],
  ['bored', 1.2, '😐😑🙄😒'],
  ['listening', 1.0, '👂'],
];
const EMOJI = new Map();
for (const [feeling, weight, chars] of EMOJI_SPEC) {
  for (const ch of Array.from(chars)) {
    if (!EMOJI.has(ch)) EMOJI.set(ch, []);
    EMOJI.get(ch).push([feeling, weight]);
  }
}

// Text faces, longest first. Each hit is blanked so ">:(" is not also ":(".
const EMOTICONS = [
  [/(?<!\w)>:-?\(+(?!\w)/g, [['angry', 1.2]]],
  [/(?<!\w)(?::'-?\(|;_;|T_T|T\.T)(?!\w)/g, [['sad', 1.2]]],
  [/(?<!\w)<\/3(?!\w)/g, [['sad', 1.2]]],
  [/<3/g, [['loving', 1.3]]],
  [/(?<!\w)(?::-?D+|=D)(?!\w)/g, [['delighted', 1.2]]],
  [/(?<!\w)xD+(?!\w)/gi, [['playful', 1.2]]],
  [/(?<!\w)(?::-?\)+|=\)|\(:)(?!\w)/g, [['delighted', 0.8], ['warm', 0.4]]],
  [/(?<!\w)(?::-?\(+|=\()(?!\w)/g, [['sad', 1.0]]],
  [/(?<!\w);-?[)D](?!\w)/g, [['mischievous', 0.8], ['playful', 0.5]]],
  [/(?<!\w):-?[Pp](?!\w)/g, [['playful', 1.0]]],
  [/(?<!\w):-?[\/\\](?!\w)/g, [['unsure', 0.8], ['confused', 0.3]]],
  [/(?<!\w)(?::-?[Oo]|o_O|O_o)(?!\w)/g, [['startled', 1.0]]],
  [/\^_\^/g, [['delighted', 1.0]]],
  [/(?<!\w)-_-(?!\w)/g, [['bored', 1.0]]],
  [/(?<!\w):3(?!\w)/g, [['playful', 0.7], ['loving', 0.5]]],
];

const INTENSIFIERS = new Map(Object.entries({
  very: 1.5, really: 1.5, so: 1.5, extremely: 1.8, super: 1.6, totally: 1.4, absolutely: 1.6,
  incredibly: 1.7, utterly: 1.6, truly: 1.4, completely: 1.5, deeply: 1.5, terribly: 1.5,
  too: 1.3, quite: 1.2, such: 1.3, pretty: 1.1, insanely: 1.7, mega: 1.6,
  slightly: 0.6, somewhat: 0.7, bit: 0.6, little: 0.6, kinda: 0.6, mildly: 0.6, moderately: 0.8, fairly: 0.8,
}));
const NEGATORS = new Set(['not', 'no', 'never', 'without', 'cannot', 'hardly', 'barely', 'neither', 'nor',
  'dont', 'doesnt', 'didnt', 'isnt', 'arent', 'wasnt', 'werent', 'cant', 'wont', 'wouldnt', 'couldnt',
  'shouldnt', 'havent', 'hasnt', 'hadnt', 'aint']);
const isNegator = (t) => NEGATORS.has(t) || /n't$/.test(t);
const isBreak = (t) => !/^[\p{L}\p{N}]/u.test(t);

const POSITIVE = new Set(['warm', 'delighted', 'excited', 'loving', 'proud', 'grateful', 'playful']);
const NEGATIVE = new Set(['sad', 'angry', 'deflated', 'anxious', 'sick', 'embarrassed', 'bored', 'confused']);
// What a negated word turns into: "not happy" is sad-ish, "not bad" is warm-ish.
const FLIPS = { calm: ['anxious', 0.6], curious: ['bored', 0.7], unsure: ['calm', 0.5], determined: ['deflated', 0.7], focused: ['bored', 0.5] };
const flipOf = (f) => FLIPS[f] || (POSITIVE.has(f) ? ['sad', 0.8] : NEGATIVE.has(f) ? ['warm', 0.7] : null);

const CAPS_SKIP = new Set(['API', 'URL', 'USA', 'FAQ', 'CSS', 'HTML', 'PDF', 'GPS', 'SQL', 'CEO', 'FYI', 'USB', 'RSS', 'SMS', 'DIY', 'NASA']);

// A light stem lookup for single words: "tired" "tires" "winning" "proudly".
function lookupWord(w) {
  if (LEX.has(w)) return LEX.get(w);
  if (w.length < 5) return null;
  const tries = [];
  if (w.endsWith('ing')) tries.push(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4));
  if (w.endsWith('ed')) tries.push(w.slice(0, -2), w.slice(0, -1), w.slice(0, -3));
  if (w.endsWith('es')) tries.push(w.slice(0, -2));
  if (w.endsWith('s')) tries.push(w.slice(0, -1));
  if (w.endsWith('ly')) tries.push(w.slice(0, -2));
  for (const t of tries) if (t.length >= 3 && LEX.has(t)) return LEX.get(t);
  return null;
}

function idSet(ids) {
  if (!ids) return null;
  return new Set(Array.from(ids, (f) => (f && typeof f === 'object' ? f.id : f)).filter((id) => typeof id === 'string'));
}

// Follow FEELING_FALLBACKS from `id` until a feeling in `allowed`, then calm.
function resolveId(id, allowed) {
  if (!allowed) return id;
  const seen = new Set();
  for (let cur = id; cur && !seen.has(cur); cur = FEELING_FALLBACKS[cur]) {
    if (allowed.has(cur)) return cur;
    seen.add(cur);
  }
  if (allowed.has('calm')) return 'calm';
  return allowed.values().next().value || 'calm';
}

/**
 * Read a feeling out of text with a small offline word list: words, phrases,
 * emoji and punctuation, with simple negation and intensifiers.
 * `ids` limits the answer to feelings the bot has (it falls back along
 * FEELING_FALLBACKS). Neutral text gives { id: 'calm', score: 0, matches: [] }.
 * @param {string} text
 * @param {{ ids?: Iterable<string | { id: string }> }} [options]
 * @returns {{ id: string, score: number, matches: string[] }}
 */
export function feelingFromText(text, { ids } = {}) {
  const allowed = idSet(ids);
  const raw = (text == null ? '' : String(text)).replace(/[’‘`]/g, "'").replace(/\uFE0F/g, '').replace(/uh[- ]huh/gi, 'mhm');
  const neutral = () => ({ id: resolveId('calm', allowed), score: 0, matches: [] });
  if (!raw.trim()) return neutral();

  const scores = new Map();
  const why = new Map();
  const add = (feeling, weight, label) => {
    scores.set(feeling, (scores.get(feeling) || 0) + weight);
    if (!why.has(feeling)) why.set(feeling, []);
    why.get(feeling).push(label);
  };

  // Words and phrases (longest phrase first), with negation and intensifiers.
  const toks = raw.toLowerCase().match(/[\p{L}\p{N}]+(?:'[\p{L}]+)*|[,.;:!?…]+/gu) || [];
  const seen = new Map();
  for (let i = 0; i < toks.length; ) {
    if (isBreak(toks[i])) {
      i++;
      continue;
    }
    let hit = null;
    let n = Math.min(MAX_PHRASE, toks.length - i);
    for (; n >= 1; n--) {
      const part = toks.slice(i, i + n);
      if (part.some(isBreak)) continue;
      const key = part.join(' ');
      hit = n === 1 ? lookupWord(key) : LEX.get(key);
      if (hit) {
        const repeat = seen.get(key) || 0;
        seen.set(key, repeat + 1);
        hit = { entries: hit, rep: repeat ? 0.5 : 1 };
        break;
      }
    }
    if (!hit) {
      i++;
      continue;
    }
    let mult = 1;
    let from = i;
    if (i > 0 && !isBreak(toks[i - 1]) && INTENSIFIERS.has(toks[i - 1])) {
      mult = INTENSIFIERS.get(toks[i - 1]);
      from = i - 1;
    }
    let negated = false;
    for (let j = i - 1; j >= Math.max(0, i - 3) && !isBreak(toks[j]); j--) {
      if (isNegator(toks[j])) {
        negated = true;
        from = Math.min(from, j);
        break;
      }
    }
    const label = toks.slice(from, i + n).filter((t) => !isBreak(t)).join(' ');
    for (const [feeling, weight] of hit.entries) {
      let f = feeling;
      let w = weight * mult * hit.rep;
      if (negated) {
        const flip = flipOf(feeling);
        if (!flip) continue;
        f = flip[0];
        w *= flip[1];
      }
      add(f, w, label);
    }
    i += n;
  }

  // Emoji (a repeated one counts less) and text faces.
  const emojiSeen = new Map();
  for (const ch of Array.from(raw)) {
    const entries = EMOJI.get(ch);
    if (!entries) continue;
    const c = emojiSeen.get(ch) || 0;
    emojiSeen.set(ch, c + 1);
    if (c >= 3) continue;
    for (const [f, w] of entries) add(f, w * (c ? 0.5 : 1), ch);
  }
  let faces = raw;
  for (const [re, entries] of EMOTICONS) {
    faces = faces.replace(re, (m) => {
      for (const [f, w] of entries) add(f, w, m);
      return ' ';
    });
  }
  if (/\.{3,}|…/.test(raw)) add('thinking', 0.5, '…');

  // Question marks and exclamation marks.
  let bangs = 0;
  let qSeen = false;
  for (const run of raw.match(/[?!]+/g) || []) {
    const q = run.includes('?');
    const e = run.includes('!');
    if (q && e) {
      add('startled', 1.2, run);
      add('confused', 0.8, run);
    } else if (q && run.length > 1) add('confused', 1.4, run);
    else if (q) {
      if (!qSeen) add('curious', 0.8, '?');
      qSeen = true;
    } else bangs += run.length;
  }

  // ALL CAPS: shouting at someone is angry, shouting good news is excited.
  const words = raw.match(/[\p{L}][\p{L}']*/gu) || [];
  const shouted = (raw.match(/\b[A-Z][A-Z']{2,}\b/g) || []).filter((w) => !CAPS_SKIP.has(w));
  if (shouted.length >= 2 || (shouted.length === 1 && words.length === 1)) {
    let top = null;
    for (const [f, s] of scores) if (!top || s > scores.get(top)) top = f;
    if (top && POSITIVE.has(top)) add('excited', 1.0, 'ALL CAPS');
    else add('angry', 1.6, 'ALL CAPS');
  }

  if (!scores.size && bangs) {
    add('excited', 0.5 * Math.min(bangs, 3), '!');
    bangs = 0;
  }
  if (!scores.size) return neutral();

  // Fold feelings the bot lacks into the nearest one it has, then pick.
  const folded = new Map();
  for (const [f, s] of scores) {
    const id = resolveId(f, allowed);
    const slot = folded.get(id) || { score: 0, matches: [] };
    slot.score += s;
    slot.matches.push(...why.get(f));
    folded.set(id, slot);
  }
  let best = null;
  for (const [id, slot] of folded) {
    if (!best || slot.score > best.slot.score || (slot.score === best.slot.score && (RANK.get(id) ?? 50) < (RANK.get(best.id) ?? 50))) best = { id, slot };
  }
  let score = best.slot.score;
  const matches = [...new Set(best.slot.matches)];
  if (bangs) {
    score *= 1 + 0.2 * Math.min(bangs, 4);
    matches.push('!');
  }
  return { id: best.id, score: Math.round(score * 100) / 100, matches };
}

/**
 * What the bot does in each assistant state. `returnAfter` is in seconds: the
 * state falls back to idle by itself.
 */
export const ASSISTANT_STATES = Object.freeze({
  idle: Object.freeze({ feeling: 'calm', thinking: false }),
  listening: Object.freeze({ feeling: 'listening', thinking: false }),
  thinking: Object.freeze({ feeling: 'thinking', thinking: true }),
  speaking: Object.freeze({ feeling: 'warm', thinking: false }),
  success: Object.freeze({ feeling: 'delighted', thinking: false, returnAfter: 2.5 }),
  error: Object.freeze({ feeling: 'deflated', thinking: false, returnAfter: 3 }),
  confused: Object.freeze({ feeling: 'unsure', thinking: false }),
  alert: Object.freeze({ feeling: 'startled', thinking: false, returnAfter: 1.5 }),
});

// --- speech rhythm ------------------------------------------------------------
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return /\p{L}/u.test(word) ? Math.min(4, Math.ceil(word.length / 2)) : /\d/.test(word) ? 2 : 1;
  if (w.length <= 3) return 1;
  const stripped = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  return Math.max(1, (stripped.match(/[aeiouy]{1,2}/g) || []).length);
}

/** A list of { t, v } (seconds, energy 0..1) that mimics speech. Same text, same rhythm. */
function speechPlan(text, wordsPerMinute) {
  const wpm = Math.min(400, Math.max(60, Number(wordsPerMinute) || 170));
  const syl = 60 / wpm / 1.5; // an average word is about 1.5 syllables
  const events = [];
  let t = 0;
  for (const chunk of String(text).split(/\s+/)) {
    const word = chunk.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (word) {
      const n = syllables(word);
      for (let k = 0; k < n; k++) {
        const h = (hash(`${word.toLowerCase()}:${k}`) % 1000) / 1000;
        const v = Math.min(1, 0.45 + 0.5 * h + (k === 0 ? 0.08 : 0));
        events.push({ t, v: Math.round(v * 1000) / 1000 });
        events.push({ t: t + syl * 0.6, v: Math.round(v * 300) / 1000 });
        t += syl;
      }
    }
    const tail = word ? chunk.slice(chunk.lastIndexOf(word) + word.length) : chunk;
    const pause = /\.\.\.|…/.test(tail) ? 0.45 : /[.!?]/.test(tail) ? 0.38 : /[,;:]/.test(tail) ? 0.18 : 0;
    if (pause) {
      events.push({ t, v: 0 });
      t += pause;
    }
  }
  return { events, seconds: t };
}

// --- the controller -------------------------------------------------------------
const EVENTS = new Set(['state', 'say', 'step', 'done']);
const secs = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);

function cleanStates(extra) {
  const out = { ...ASSISTANT_STATES };
  for (const [name, def] of Object.entries(extra || {})) {
    if (!def || typeof def !== 'object') throw new Error(`feeling-bot: state "${name}" must be an object like { feeling, thinking }`);
    const ra = def.returnAfter == null ? undefined : secs(def.returnAfter, undefined);
    out[name] = Object.freeze({ feeling: typeof def.feeling === 'string' ? def.feeling : 'calm', thinking: !!def.thinking, ...(ra ? { returnAfter: ra } : {}) });
  }
  return Object.freeze(out);
}

/**
 * Give a bot assistant behaviours. Works with anything that has the bot API
 * (setFeeling, setThinking, setEnergy, feeling, feelings, thinking, on).
 * @param {object} bot
 * @param {{ states?: object, setTimeout?: Function, clearTimeout?: Function, now?: () => number }} [options]
 */
export function attachBehaviors(bot, options = {}) {
  const setT = options.setTimeout || ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearT = options.clearTimeout || ((id) => globalThis.clearTimeout(id));
  const now = options.now || (() => (globalThis.performance?.now ? globalThis.performance.now() : Date.now()));
  const states = cleanStates(options.states);

  const timers = new Set();
  const listeners = { state: new Set(), say: new Set(), step: new Set(), done: new Set() };
  let destroyed = false;
  let applying = 0; // > 0 while this controller is the one changing the bot
  let state = null;
  let returnTimer = null;
  let returnDue = 0;
  let sayTask = null;
  let playTask = null;
  let tourTask = null;
  let reacts = [];
  let reactBase = null;
  let idleCfg = null;
  let idleTimer = null;
  let idleCursor = 0;

  const later = (fn, seconds) => {
    const id = setT(() => {
      timers.delete(id);
      fn();
    }, Math.max(0, seconds) * 1000);
    timers.add(id);
    return id;
  };
  const unlater = (id) => {
    if (id == null) return;
    timers.delete(id);
    clearT(id);
  };
  const emit = (name, payload) => {
    if (destroyed) return;
    for (const fn of [...listeners[name]]) {
      try {
        fn(payload);
      } catch (err) {
        globalThis.console?.error?.('feeling-bot: a behaviour listener threw', err);
      }
    }
  };
  const internal = (fn) => {
    applying++;
    try {
      return fn();
    } finally {
      applying--;
    }
  };

  // A task is something with a clock: a say, a script, a tour or one react.
  const createTask = (kind) => {
    const task = { kind, cancelled: false, ended: false, timers: new Set(), kids: new Set(), hooks: [] };
    task.promise = new Promise((resolve) => task.hooks.push(resolve));
    task.after = (seconds, fn) => {
      if (task.ended) return;
      const id = later(() => {
        task.timers.delete(id);
        fn();
      }, seconds);
      task.timers.add(id);
    };
    task.end = (cancelled) => {
      if (task.ended) return;
      task.ended = true;
      task.cancelled = cancelled;
      for (const id of task.timers) unlater(id);
      task.timers.clear();
      for (const kid of task.kids) kid.cancel();
      for (const fn of task.hooks) fn(cancelled);
    };
    task.cancel = () => task.end(true);
    task.onEnd = (fn) => task.hooks.push(fn);
    return task;
  };

  // --- reading and writing the bot --------------------------------------------
  const feelingList = () => (Array.isArray(bot.feelings) ? bot.feelings : []);
  const pick = (key) => {
    const list = feelingList();
    if (!list.length) return null;
    if (typeof key === 'number') return list[key]?.id ?? null;
    const k = String(key);
    const exact = list.find((f) => f.id === k) || list.find((f) => String(f.name).toLowerCase() === k.toLowerCase());
    if (exact) return exact.id;
    return resolveId(k.toLowerCase(), new Set(list.map((f) => f.id)));
  };
  const showFeeling = (key) =>
    internal(() => {
      const id = pick(key);
      if (id != null && bot.feeling?.id !== id) bot.setFeeling(id);
      return id;
    });
  const showThinking = (on) => internal(() => typeof bot.setThinking === 'function' && bot.setThinking(!!on));
  const setEnergy = (v) => internal(() => typeof bot.setEnergy === 'function' && bot.setEnergy(v));
  const setStateName = (name) => {
    if (state === name) return;
    state = name;
    emit('state', name);
  };

  // --- timed return to idle ---------------------------------------------------
  const clearReturn = () => {
    unlater(returnTimer);
    returnTimer = null;
  };
  const armReturn = (name, seconds) => {
    clearReturn();
    returnDue = now() + seconds * 1000;
    returnTimer = later(() => {
      returnTimer = null;
      if (state === name) applyState('idle', false);
    }, seconds);
  };
  function applyState(name, auto) {
    const def = states[name];
    showFeeling(def.feeling);
    showThinking(def.thinking);
    setStateName(name);
    if (auto && def.returnAfter) armReturn(name, def.returnAfter);
    else clearReturn();
  }

  // --- stopping things ----------------------------------------------------------
  const cancelReacts = () => {
    const list = reacts;
    reacts = [];
    reactBase = null;
    for (const r of list) r.live = false;
    for (const r of list) r.task.cancel();
  };
  const halt = () => {
    clearReturn();
    cancelReacts();
    for (const task of [sayTask, playTask, tourTask]) task?.cancel();
  };

  // --- idle life ----------------------------------------------------------------
  const busy = () => !!(sayTask || playTask || tourTask || reacts.length);
  const armIdle = (seconds) => {
    unlater(idleTimer);
    idleTimer = null;
    if (idleCfg && !destroyed) idleTimer = later(idleTick, seconds);
  };
  function idleTick() {
    idleTimer = null;
    if (!idleCfg) return;
    if (!busy() && !bot.thinking) drift();
    armIdle(idleCfg.every);
  }
  function drift() {
    const have = new Set(feelingList().map((f) => f.id));
    const want = idleCfg.feelings ? idleCfg.feelings.map((k) => pick(k)).filter((id) => id != null) : ['calm', 'curious', 'sleepy', 'bored'].filter((id) => have.has(id));
    const pool = [...new Set(want)];
    if (!pool.length) return;
    const current = bot.feeling?.id;
    for (let k = 0; k < pool.length; k++) {
      const id = pool[idleCursor++ % pool.length];
      if (id !== current || pool.length === 1) {
        showFeeling(id);
        return;
      }
    }
  }
  // Something other than the idle drift happened: restart the idle clock.
  const touch = () => {
    if (idleCfg) armIdle(idleCfg.after);
  };

  // A change that did not come from here: the person took over.
  const onOutside = () => {
    if (applying || destroyed) return;
    clearReturn();
    cancelReacts();
    playTask?.cancel();
    tourTask?.cancel();
    setStateName(null);
    touch();
  };
  const offs = [];
  for (const ev of ['feeling', 'thinking']) {
    const off = typeof bot.on === 'function' ? bot.on(ev, onOutside) : null;
    if (typeof off === 'function') offs.push(off);
  }

  // --- speaking -----------------------------------------------------------------
  function runSay(text, wordsPerMinute, parent) {
    sayTask?.cancel();
    const task = createTask('say');
    sayTask = task;
    parent?.kids.add(task);
    const read = feelingFromText(text, { ids: feelingList() });
    const plan = speechPlan(text, wordsPerMinute);
    showFeeling(read.id);
    showThinking(false);
    setStateName(null);
    task.onEnd((cancelled) => {
      if (sayTask === task) sayTask = null;
      setEnergy(0);
      emit('done', { kind: 'say', cancelled });
    });
    emit('say', { text: String(text), id: read.id, score: read.score, matches: read.matches, seconds: Math.round(plan.seconds * 100) / 100 });
    let i = 0;
    let last = 0;
    const pulse = () => {
      if (task.ended) return;
      if (i >= plan.events.length) {
        task.after(Math.max(0, plan.seconds - last), () => task.end(false));
        return;
      }
      const ev = plan.events[i++];
      task.after(Math.max(0, ev.t - last), () => {
        last = ev.t;
        setEnergy(ev.v);
        pulse();
      });
    };
    pulse();
    task.seconds = plan.seconds;
    return task;
  }

  // --- scripts -------------------------------------------------------------------
  const STEP_KEYS = ['feeling', 'thinking', 'state', 'say', 'wait'];
  function checkSteps(steps) {
    if (!Array.isArray(steps)) throw new TypeError('feeling-bot: play() needs an array of steps');
    steps.forEach((s, i) => {
      if (!s || typeof s !== 'object' || !STEP_KEYS.some((k) => s[k] !== undefined)) throw new Error(`feeling-bot: step ${i} needs one of ${STEP_KEYS.join(', ')}`);
      if (s.state !== undefined && !states[s.state]) throw new Error(unknownState(s.state));
    });
  }
  const unknownState = (name) => `feeling-bot: unknown assistant state "${name}" (known: ${Object.keys(states).join(', ')})`;

  function runPlay(steps, loop) {
    const task = createTask('play');
    playTask = task;
    task.onEnd((cancelled) => {
      if (playTask === task) playTask = null;
      emit('done', { kind: 'play', cancelled });
    });
    let i = 0;
    let lap = 0;
    const next = () => {
      if (task.ended) return;
      if (i >= steps.length) {
        if (!loop || lap <= 0) return task.end(false);
        i = 0;
        lap = 0;
      }
      const step = steps[i];
      emit('step', { index: i, step });
      i++;
      const go = (seconds) => {
        lap += seconds;
        task.after(seconds, next);
      };
      if (step.say !== undefined) {
        const say = runSay(step.say, step.wordsPerMinute, task);
        lap += say.seconds;
        say.onEnd((cancelled) => {
          if (!cancelled) next();
        });
        return;
      }
      let def = null;
      if (step.state !== undefined) {
        def = states[step.state];
        applyState(step.state, false);
      }
      if (step.feeling !== undefined) {
        showFeeling(step.feeling);
        showThinking(step.thinking ?? false);
        setStateName(null);
      } else if (step.thinking !== undefined && step.state === undefined) {
        showThinking(step.thinking);
        setStateName(null);
      }
      if (step.wait !== undefined && step.state === undefined && step.feeling === undefined && step.thinking === undefined) return go(secs(step.wait, 1));
      const hold = secs(step.seconds, def?.returnAfter ?? 1);
      task.after(hold, () => {
        if (def?.returnAfter && state === step.state) applyState('idle', false);
      });
      go(hold);
    };
    next();
    return task;
  }

  // --- the public controller -------------------------------------------------------
  const api = {
    /** The assistant state last set, or null when something else changed the bot. */
    get state() {
      return state;
    },
    /** All states, built-in plus any passed in options.states. */
    get states() {
      return states;
    },
    get touring() {
      return !!tourTask;
    },
    get idling() {
      return !!idleCfg;
    },

    /** Show an assistant state. Timed states return to idle on their own. */
    setState(name) {
      if (!Object.hasOwn(states, name)) throw new Error(unknownState(name));
      if (destroyed) return api;
      touch();
      halt();
      applyState(name, true);
      return api;
    },

    /** Show a feeling briefly, then go back to what was showing. Resolves once it has. */
    react(feeling, { seconds = 2, thinking } = {}) {
      if (destroyed) return Promise.resolve();
      touch();
      if (!reacts.length) {
        reactBase = { feeling: bot.feeling?.id, thinking: !!bot.thinking, state, left: returnTimer != null ? Math.max(0, (returnDue - now()) / 1000) : null };
        clearReturn();
      }
      const entry = { live: true, task: createTask('react') };
      reacts.push(entry);
      showFeeling(feeling);
      showThinking(thinking ?? false);
      entry.task.after(secs(seconds, 2), () => {
        if (entry.live) {
          const top = reacts[reacts.length - 1] === entry;
          reacts = reacts.filter((r) => r !== entry);
          entry.live = false;
          if (top) {
            // The newest one ended: back to the original, whatever else is pending.
            const base = reactBase;
            for (const r of reacts) r.live = false;
            reacts = [];
            reactBase = null;
            if (base) {
              if (base.feeling != null) showFeeling(base.feeling);
              showThinking(base.thinking);
              setStateName(base.state);
              if (base.left != null && base.state && states[base.state]?.returnAfter) armReturn(base.state, base.left);
            }
          }
        }
        entry.task.end(false);
      });
      entry.task.onEnd((cancelled) => emit('done', { kind: 'react', cancelled }));
      return entry.task.promise.then(() => undefined);
    },

    /** Speak: pick a feeling from the text, pulse the energy like speech, end at 0. */
    say(text, { wordsPerMinute = 170 } = {}) {
      if (destroyed) return Promise.resolve();
      touch();
      halt();
      return runSay(text, wordsPerMinute).promise.then(() => undefined);
    },

    /**
     * Run steps in order: { feeling, seconds, thinking }, { thinking, seconds },
     * { state }, { say }, { wait }. Resolves when it ends or is stopped.
     */
    play(steps, { loop = false } = {}) {
      checkSteps(steps);
      if (destroyed) return Promise.resolve();
      touch();
      halt();
      if (!steps.length) return Promise.resolve();
      return runPlay(steps, !!loop).promise.then(() => undefined);
    },

    /** Show every feeling in turn, starting after the current one. */
    tour({ seconds = 2.5, loop = true } = {}) {
      if (destroyed) return Promise.resolve();
      touch();
      halt();
      const hold = secs(seconds, 2.5) || 2.5;
      const task = createTask('tour');
      tourTask = task;
      task.onEnd((cancelled) => {
        if (tourTask === task) tourTask = null;
        emit('done', { kind: 'tour', cancelled });
      });
      const start = feelingList().findIndex((f) => f.id === bot.feeling?.id) + 1;
      let shown = 0;
      const step = () => {
        if (task.ended) return;
        const list = feelingList();
        if (!list.length || (!loop && shown >= list.length)) return task.end(false);
        const f = list[(start + shown++) % list.length];
        emit('step', { index: f.index, step: { feeling: f.id } });
        showFeeling(f.id);
        showThinking(false);
        setStateName(null);
        task.after(hold, step);
      };
      step();
      return task.promise.then(() => undefined);
    },

    /** Turn idle life on (after N quiet seconds, drift every M seconds) or off with false. */
    idle(opts = {}) {
      unlater(idleTimer);
      idleTimer = null;
      if (opts === false || destroyed) {
        idleCfg = null;
        return api;
      }
      const o = opts && typeof opts === 'object' ? opts : {};
      idleCfg = {
        after: secs(o.after, 20) || 20,
        every: secs(o.every, 8) || 8,
        feelings: Array.isArray(o.feelings) && o.feelings.length ? o.feelings : null,
      };
      idleCursor = 0;
      armIdle(idleCfg.after);
      return api;
    },

    /** Cancel any say, script, tour or reaction, and every pending return. Idle life stays as it is. */
    stop() {
      halt();
      return api;
    },

    /** Listen for 'state', 'say', 'step' or 'done'. Returns an unsubscribe function. */
    on(event, fn) {
      if (!EVENTS.has(event)) throw new Error(`feeling-bot: unknown behaviour event "${event}" (use ${[...EVENTS].join(', ')})`);
      listeners[event].add(fn);
      return () => listeners[event].delete(fn);
    },

    /** Clear every timer and listener. The bot is left as it is. */
    destroy() {
      if (destroyed) return;
      destroyed = true; // first, so cancelled tasks stay quiet
      halt();
      idleCfg = null;
      for (const id of [...timers]) unlater(id);
      for (const off of offs) off();
      offs.length = 0;
      for (const set of Object.values(listeners)) set.clear();
    },
  };
  return api;
}
