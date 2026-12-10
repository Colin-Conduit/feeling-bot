// Compiled by `npm run typecheck` only: proves the published types fit real use.
import { createFeelingBot, embedCode, normalizeConfig, type FeelingBotConfig } from '../src/index.js';

const config: FeelingBotConfig = {
  feeling: 'warm',
  params: { colourFlow: 1.2, blink: false },
  feelings: ['calm', 'warm', { id: 'sleepy', name: 'Sleepy', colors: { base: '#9fb6d8' }, eyes: { lid: 0.2 } }],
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
