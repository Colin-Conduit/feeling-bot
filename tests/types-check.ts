// Type-only check: proves the published types fit real use. Nothing in this package
// compiles it yet (no typecheck script or tsconfig); run tsc on it to check it.
import { createFeelingBot, embedCode, normalizeConfig, type FeelingBotConfig } from '../src/index.js';
import { attachBehaviors, createCommands, feelingFromText, chimeFor, EMBED_FORMATS, type BuiltInFeelingId, type Command, type EmbedFormat } from '../src/index.js';

const config: FeelingBotConfig = {
  feeling: 'warm',
  params: { colourFlow: 1.2, blink: false },
  feelings: ['calm', 'warm', { id: 'dreamy', name: 'Dreamy', colors: { base: '#9fb6d8' }, eyes: { lid: 0.2 } }],
};
const bot = createFeelingBot(document.createElement('div'), { ...config, framing: 'page' });
bot.setFeeling('delighted').setThinking(true);
const flow: number = bot.get('colourFlow');
const blink: boolean = bot.get('blink');
bot.set('spins', 2);
const off = bot.on('feeling', (f) => console.log(f.name, f.index, flow, blink));
off();
bot.applyConfig(bot.toConfig());
void bot.sheet({ size: 256 }).then((b: Blob) => b.size);
const html: string = embedCode(normalizeConfig(config), 'react');
const el = document.querySelector('feeling-bot');
el?.openExport('json');
void html;
const m: import('../src/index.js').Params['spikeMotion'] = 1; void m;

// Energy, feeling definitions and removal.
const energy: number = bot.energy;
bot.setEnergy(energy + 0.5).removeFeeling('dreamy');
const def = bot.feelingDef('sleepy');
const base: string | undefined = def?.colors.base;
const first: BuiltInFeelingId = 'determined';

// Commands.
const registry = createCommands();
const cmd: Command = { id: 'demo.hi', title: 'Say hi', key: 'h', run: () => console.log(first) };
registry.register(cmd);
const commandList: Command[] = registry.list();

// Assistant behaviours and text reading.
const read: { id: string; score: number } = feelingFromText('so happy, thanks!', { ids: bot.feelings });
const face = attachBehaviors(bot, { states: { busy: { feeling: 'thinking', thinking: true } } });
face.setState('busy');
const offDone = face.on('done', (d) => console.log(d.kind, d.cancelled));
offDone();
void face.say('Hello there');

// Sound helpers (types only: nothing here starts audio).
const notes: number[] = chimeFor('sad', 0).notes;

// Embed formats.
const fmt: EmbedFormat = 'vue';
const formats: string[] = EMBED_FORMATS.map(([id]) => id);
const tag: string = embedCode(normalizeConfig(config), fmt, { size: 320 });

void base; void read; void notes; void commandList; void formats; void tag;
