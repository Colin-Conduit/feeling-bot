// Types for feeling-bot. The library itself is plain JavaScript.

export type ParamKey =
  | 'bodySpikes'
  | 'colourFlow'
  | 'followPointer'
  | 'blink'
  | 'ballSize'
  | 'spikeSize'
  | 'spikeHeight'
  | 'waveLength'
  | 'spins'
  | 'headWidth'
  | 'headHeight'
  | 'neckWidth'
  | 'shoulderWidth'
  | 'spikeMotion'
  | 'accents';

export type Params = {
  bodySpikes: number;
  colourFlow: number;
  followPointer: boolean;
  blink: boolean;
  ballSize: number;
  spikeSize: number;
  spikeHeight: number;
  waveLength: number;
  spins: number;
  headWidth: number;
  headHeight: number;
  neckWidth: number;
  shoulderWidth: number;
  spikeMotion: number;
  accents: number;
};

export type Vec3 = [number, number, number];
type DeepPartial<T> = { [K in keyof T]?: T[K] extends Array<infer U> ? Array<DeepPartial<U>> | T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

export interface FeelingLayer {
  color: string;
  scale: number;
  threshold: number;
  softness: number;
  speed: number;
  bias: Vec3;
}

export interface FeelingShape {
  colors: {
    base: string;
    layers: FeelingLayer[];
    band: { color: string; amount: number; level: number; width: number; wave: number; scale: number; direction: Vec3 };
    saturation: number;
    wash: number;
    dots: number;
    shade: number;
  };
  eyes: {
    width: number;
    height: number;
    x: number;
    y: number;
    tilt: number;
    lid: number;
    lidSlope: number;
    lower: number;
    lowerSlope: number;
    smile: number;
    left: number;
    right: number;
    gazeX: number;
    gazeY: number;
    glow: number;
  };
  spikes: {
    fuzz: number;
    jitter: number;
    ball: number;
    crown: { length: number; density: number; spread: number; thickness: number; lean: number };
    jaw: { length: number; density: number; thickness: number; lean: number };
    neck: { length: number; density: number; thickness: number };
    shoulders: { length: number; density: number; thickness: number };
    flicker: number;
    beads: number;
    /** Living motion: wave bends spikes, pulse breathes their length, bristle makes them twitch. */
    motion: { wave: number; pulse: number; bristle: number; speed: number };
  };
  pose: {
    roll: number;
    pitch: number;
    yaw: number;
    lift: number;
    sway: number;
    swaySpeed: number;
    wobble: number;
    bounce: number;
    tremble: number;
  };
  /** Particles around the bot. Each kind is 0 to 1. */
  accents: {
    color: string;
    color2: string;
    orbit: number;
    sparkle: number;
    rings: number;
    rise: number;
    fall: number;
    burst: number;
    halo: number;
    size: number;
    speed: number;
  };
}

/** A feeling lists only what differs from BASE_FEELING. Colours are "#rrggbb". */
export interface FeelingDefinition extends DeepPartial<FeelingShape> {
  id?: string;
  name: string;
}

/** The 26 built-in feelings: the original ten, then sixteen more. */
export type BuiltInFeelingId =
  | 'calm'
  | 'warm'
  | 'listening'
  | 'curious'
  | 'thinking'
  | 'unsure'
  | 'delighted'
  | 'startled'
  | 'angry'
  | 'deflated'
  | 'sleepy'
  | 'sad'
  | 'excited'
  | 'loving'
  | 'proud'
  | 'shy'
  | 'confused'
  | 'bored'
  | 'anxious'
  | 'focused'
  | 'playful'
  | 'sick'
  | 'grateful'
  | 'mischievous'
  | 'embarrassed'
  | 'determined';

/** Plain JSON that rebuilds a bot: from toConfig(), the Export panel or by hand. */
export interface FeelingBotConfig {
  version?: 1;
  /** Starting feeling: id, name or index. */
  feeling?: string | number;
  /** Start as the small ball. */
  thinking?: boolean;
  /** Controls values; missing ones use the defaults. */
  params?: Partial<Params>;
  /** Replace the list: built-in ids and/or definitions. Left out = all 26 built-in feelings. */
  feelings?: Array<BuiltInFeelingId | FeelingDefinition>;
}

export interface FeelingBotOptions extends FeelingBotConfig {
  framing?: 'portrait' | 'page';
  /** Canvas colour; transparent when left out. */
  background?: string | null;
  trackWindowPointer?: boolean;
  /** Defaults to the prefers-reduced-motion setting. */
  reducedMotion?: boolean;
  timeScale?: number;
}

export interface FeelingRef {
  index: number;
  id: string;
  name: string;
}

export interface Layout {
  headX: number;
  headY: number;
  unit: number;
  width: number;
  height: number;
  inset: number;
  compact: boolean;
  scale: number;
}

export type Overlay = (ctx: CanvasRenderingContext2D, width: number, height: number, layout: Layout & { pixelRatio: number }) => void;

export interface FeelingBotEvents {
  feeling: FeelingRef;
  thinking: boolean;
  param: { key: ParamKey; value: number | boolean };
  layout: Layout;
  feelings: FeelingRef[];
  recording: boolean;
  /** true when the browser takes the GPU away, false when it gives it back. */
  contextlost: boolean;
}

export interface FeelingBot {
  readonly canvas: HTMLCanvasElement;
  readonly feeling: FeelingRef;
  readonly feelings: FeelingRef[];
  readonly thinking: boolean;
  readonly params: Params;
  readonly layout: Layout;
  /** The 0 to 1 level last set with setEnergy(). */
  readonly energy: number;
  paused: boolean;
  timeScale: number;
  setFeeling(feeling: string | number): FeelingBot;
  next(): FeelingBot;
  prev(): FeelingBot;
  setThinking(on: boolean): FeelingBot;
  toggleThinking(): FeelingBot;
  set<K extends ParamKey>(key: K, value: Params[K] | string): FeelingBot;
  set(key: 'feeling', value: string | number): FeelingBot;
  set(key: 'thinking', value: boolean): FeelingBot;
  get<K extends ParamKey>(key: K): Params[K];
  get(key: 'feeling'): string;
  get(key: 'thinking'): boolean;
  /** A 0 to 1 level from outside (a microphone, speech). Clamped. The bot eases towards it; set 0 to settle. */
  setEnergy(level: number): FeelingBot;
  /** The full definition of a feeling (every field, hex colours), as you would pass to addFeeling. Defaults to the current feeling. Null if missing. */
  feelingDef(key?: string | number): (FeelingShape & { id: string; name: string }) | null;
  addFeeling(def: FeelingDefinition | BuiltInFeelingId, at?: number): FeelingBot;
  /** Remove a feeling. The last one cannot be removed. */
  removeFeeling(key: string | number): FeelingBot;
  toConfig(): FeelingBotConfig & { version: 1; feeling: string; thinking: boolean; params: Partial<Params> };
  /** Throws, changing nothing, when the config is not valid. */
  applyConfig(config: FeelingBotConfig | string): FeelingBot;
  sheet(options?: { size?: number; columns?: number; background?: string | null; ids?: Array<string | number> }): Promise<Blob>;
  snapshot(options?: { background?: string | null; overlay?: Overlay | null; type?: string }): Promise<Blob>;
  record(options?: { seconds?: number; background?: string | null; overlay?: Overlay | null; fps?: number; mimeType?: string }): Promise<Blob>;
  setInset(px: number): FeelingBot;
  advance(seconds: number): FeelingBot;
  on<E extends keyof FeelingBotEvents>(event: E, fn: (detail: FeelingBotEvents[E]) => void): () => FeelingBot;
  off<E extends keyof FeelingBotEvents>(event: E, fn: (detail: FeelingBotEvents[E]) => void): FeelingBot;
  destroy(): void;
}

export function createFeelingBot(container: HTMLElement, options?: FeelingBotOptions): FeelingBot;

/** One action in the command registry (see createCommands). */
export interface Command {
  /** Unique, like "gallery.open". */
  id: string;
  /** What the palette shows, like "Open the feeling gallery". */
  title: string;
  /** Palette heading, like "Feelings". Defaults to "General". */
  group?: string;
  /** The one key that runs it, like "g". Stored in lower case. */
  key?: string;
  /** Label for a shortcut that is not one key, like "1 to 0". */
  keys?: string;
  run(): void;
  /** Hides and disables the command while this returns false. */
  when?(): boolean;
}

/** Every action the UI can run. The element and the features register into one of these. */
export interface CommandRegistry {
  /** Add or replace a command. Returns a function that removes it. */
  register(command: Command): () => void;
  /** Commands that can run now, in the order they were added. */
  list(): Command[];
  get(id: string): Command | null;
  /** Run a command by id. False if it is missing or disabled. */
  run(id: string): boolean;
  /** The live command bound to a key ("g", "?"), or null. */
  byKey(key: string): Command | null;
  /** Call fn whenever the list changes. Returns an unsubscribe function. */
  onChange(fn: () => void): () => boolean;
}

export function createCommands(): CommandRegistry;

/** The embed formats: html, react, js, json, vue, svelte, iframe, web-component (attributes) and ts. */
export type EmbedFormat = 'html' | 'react' | 'js' | 'json' | 'vue' | 'svelte' | 'iframe' | 'web-component' | 'ts';

/** A reading of a piece of text: the nearest feeling, its score and the words that matched. */
export interface FeelingRead {
  id: string;
  score: number;
  matches: string[];
}

export type AssistantStateName = 'idle' | 'listening' | 'thinking' | 'speaking' | 'success' | 'error' | 'confused' | 'alert';

export interface AssistantState {
  feeling: string;
  thinking: boolean;
  /** Seconds, after which a timed state goes back to idle by itself. */
  returnAfter?: number;
}

/** One step of play(). Give at least one of feeling, thinking, state, say or wait. */
export interface PlayStep {
  feeling?: string | number;
  thinking?: boolean;
  state?: string;
  say?: string;
  wordsPerMinute?: number;
  /** Seconds to wait (a step on its own). */
  wait?: number;
  /** Seconds to hold a feeling or state. */
  seconds?: number;
}

export interface BehaviorIdleOptions {
  /** Quiet seconds before the drift starts. */
  after?: number;
  /** Seconds between drifts. */
  every?: number;
  feelings?: Array<string | number>;
}

export interface SayEvent {
  text: string;
  id: string;
  score: number;
  matches: string[];
  seconds: number;
}

export interface StepEvent {
  index: number;
  step: PlayStep;
}

export interface DoneEvent {
  kind: 'say' | 'play' | 'react' | 'tour';
  cancelled: boolean;
}

/** What attachBehaviors returns. */
export interface BehaviorController {
  /** The assistant state last set, or null when something else changed the bot. */
  readonly state: string | null;
  /** All states: the built-in ones plus any passed in options.states. */
  readonly states: Readonly<Record<string, AssistantState>>;
  readonly touring: boolean;
  readonly idling: boolean;
  /** Show an assistant state. Timed states return to idle on their own. Throws for an unknown name. */
  setState(name: string): BehaviorController;
  /** Show a feeling briefly, then go back to what was showing. Resolves once it has. */
  react(feeling: string | number, options?: { seconds?: number; thinking?: boolean }): Promise<void>;
  /** Speak: pick a feeling from the text and pulse the energy like speech. Resolves at the end. */
  say(text: string, options?: { wordsPerMinute?: number }): Promise<void>;
  /** Run steps in order. Resolves when they end or are stopped. */
  play(steps: PlayStep[], options?: { loop?: boolean }): Promise<void>;
  /** Show every feeling in turn. Loops by default, so it resolves only when stopped (loop: false ends after one lap). */
  tour(options?: { seconds?: number; loop?: boolean }): Promise<void>;
  /** Turn idle life on, or off with false. */
  idle(options?: BehaviorIdleOptions | false): BehaviorController;
  /** Cancel any say, script, tour or reaction, and every pending return. Idle life stays as it is. */
  stop(): BehaviorController;
  on(event: 'state', fn: (name: string | null) => void): () => void;
  on(event: 'say', fn: (detail: SayEvent) => void): () => void;
  on(event: 'step', fn: (detail: StepEvent) => void): () => void;
  on(event: 'done', fn: (detail: DoneEvent) => void): () => void;
  /** Clear every timer and listener. The bot is left as it is. */
  destroy(): void;
}

export interface AttachBehaviorsOptions {
  states?: Record<string, { feeling?: string; thinking?: boolean; returnAfter?: number }>;
  setTimeout?(fn: () => void, ms: number): unknown;
  clearTimeout?(id: unknown): void;
  now?(): number;
}

/** Give a bot assistant behaviours: states, speech, scripts, a tour and idle life. */
export function attachBehaviors(bot: FeelingBot, options?: AttachBehaviorsOptions): BehaviorController;

/** Read a feeling out of text with a small offline word list. `ids` limits the answer to feelings the bot has. */
export function feelingFromText(text: string | null | undefined, options?: { ids?: Iterable<string | { id: string }> }): FeelingRead;

/** Where to go when the bot does not have a feeling: each id points at a nearby one. */
export const FEELING_FALLBACKS: Readonly<Record<string, string>>;

export const ASSISTANT_STATES: Readonly<Record<AssistantStateName, AssistantState>>;

/** Root mean square of samples (-1 to 1). Silence is 0. */
export function rms(samples: ArrayLike<number> | null | undefined): number;

export interface LevelMeterOptions {
  attack?: number;
  release?: number;
  floor?: number;
  gain?: number;
}

export interface LevelMeter {
  /** Feed a frame of samples; returns the level from 0 to 1. */
  push(samples: ArrayLike<number>): number;
  readonly level: number;
  /** Change gain, floor, attack or release while running. */
  set(options: LevelMeterOptions): void;
  reset(): void;
}

export function createLevelMeter(options?: LevelMeterOptions): LevelMeter;

export type AudioSource = MediaStream | HTMLMediaElement | AudioNode;

export interface ListenOptions extends LevelMeterOptions {
  context?: AudioContext;
  onLevel?: (level: number) => void;
  /** Keep the sound going to the speakers. Default: true for a media element, false otherwise. */
  monitor?: boolean;
}

export interface ListenHandle {
  readonly analyser: AnalyserNode;
  readonly context: AudioContext;
  readonly meter: LevelMeter;
  readonly level: number;
  /** Stop, and set the bot's energy back to 0. */
  stop(): void;
}

export interface MicrophoneHandle extends ListenHandle {
  readonly stream: MediaStream;
}

/** Drive bot.setEnergy() from a sound: a microphone stream, a media element or an AudioNode. */
export function listen(bot: FeelingBot, source: AudioSource, options?: ListenOptions): ListenHandle;

/** Ask for the microphone and react to it. stop() also releases the microphone. */
export function listenToMicrophone(bot: FeelingBot, options?: ListenOptions): Promise<MicrophoneHandle>;

export interface Chime {
  /** Notes in Hz. */
  notes: number[];
  type: OscillatorType;
  /** Seconds. */
  duration: number;
}

/** The notes of the chime for a feeling, so each one has its own. */
export function chimeFor(id: string, index?: number): Chime;

export type SoundName = 'chime' | 'whoosh' | 'whoosh-off' | 'pop' | 'tick' | 'success' | 'error';

export interface Sounds {
  /** Off until set to true. When on, a chime plays on each feeling change and a whoosh on thinking changes. */
  enabled: boolean;
  volume: number;
  /** Play a sound now. False when the audio context is not running yet. */
  play(name: SoundName, detail?: { id?: string; index?: number }): boolean;
  /** Silence anything still playing. */
  stop(): void;
  destroy(): void;
}

export function createSounds(bot: FeelingBot, options?: { volume?: number; context?: AudioContext }): Sounds;

/** el.audio, present while the audio feature is on. */
export interface AudioFeature {
  listen(source: AudioSource, options?: ListenOptions): ListenHandle;
  listenToMicrophone(options?: ListenOptions): Promise<MicrophoneHandle>;
  /** Null when this browser has no Web Audio. */
  sounds: Sounds | null;
}

export class FeelingBotElement extends HTMLElement {
  readonly bot: FeelingBot | null;
  feeling: string | null;
  thinking: boolean;
  /** The command registry (see createCommands). Null until connected. */
  readonly commands: CommandRegistry | null;
  /** The assistant controller, present while the assistant feature is on. */
  behaviors?: BehaviorController;
  /** Listen and sound helpers, present while the audio feature is on. */
  audio?: AudioFeature;
  toConfig(): FeelingBotConfig | null;
  importConfig(input: FeelingBotConfig | string | Blob): Promise<void>;
  downloadConfig(): void;
  saveSheet(options?: Parameters<FeelingBot['sheet']>[0]): Promise<void>;
  openExport(format?: EmbedFormat): void;
  closeExport(): void;
  savePng(): Promise<void>;
  recordClip(seconds?: number): Promise<void>;
}

declare global {
  interface HTMLElementTagNameMap {
    'feeling-bot': FeelingBotElement;
  }
}

export function download(blob: Blob, name: string): void;

export const CONFIG_VERSION: 1;
export function normalizeConfig(config: FeelingBotConfig | string): FeelingBotConfig & { version: 1 };
export function embedCode(config: FeelingBotConfig, format?: EmbedFormat, options?: { version?: string; size?: number }): string;
/** [id, label, file name, MIME type] for each embed format. */
export const EMBED_FORMATS: Array<[EmbedFormat, string, string, string]>;
export function toSafeJson(value: unknown, space?: number): string;

export interface ParamInfo {
  key: ParamKey;
  label: string;
  section: 'feeling' | 'ball' | 'shape';
  type: 'range' | 'toggle';
  min?: number;
  max?: number;
  step?: number;
  value: number | boolean;
  unit?: string;
}

export const PARAMS: ParamInfo[];
export const SECTIONS: Array<{ id: string; label: string }>;
export function defaultParams(): Params;
export function coerceParam<K extends ParamKey>(key: K, value: unknown): Params[K];
export function formatParam(key: ParamKey, value: number | boolean): string;

export const FEELINGS: Array<FeelingDefinition & { id: BuiltInFeelingId }>;
/** The 16 feelings added after the original ten. */
export const EXTRA_FEELINGS: Array<FeelingDefinition & { id: BuiltInFeelingId }>;
export const BASE_FEELING: FeelingShape & { id: string; name: string };
export function sanitizeFeeling(def: unknown): FeelingDefinition & { id: string };
export function resolveFeeling(def: FeelingDefinition): unknown;
export function blendFeelings(a: unknown, b: unknown, t: number): unknown;
export function findFeeling(list: Array<{ id: string; name: string }>, key: string | number): number;

/** A config as a URL fragment: "fb=<url-safe base64>". */
export function configToHash(config: FeelingBotConfig): string;
/** The config in a URL fragment, or null when it holds none. Throws on bad data. */
export function configFromHash(hash: string): FeelingBotConfig | null;
/** baseUrl (without its old fragment) + "#fb=…". Throws when the link would pass 8000 characters. */
export function configToUrl(config: FeelingBotConfig, baseUrl: string): string;

export interface ConfigDiff {
  feeling?: [string | number, string | number];
  thinking?: [boolean, boolean];
  params: { [K in ParamKey]?: [Params[K], Params[K]] };
  feelings: { added: string[]; removed: string[]; changed: string[] };
}
/** How config b differs from config a. */
export function diffConfig(a: FeelingBotConfig, b: FeelingBotConfig): ConfigDiff;
