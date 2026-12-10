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
  | 'deflated';

/** Plain JSON that rebuilds a bot: from toConfig(), the Export panel or by hand. */
export interface FeelingBotConfig {
  version?: 1;
  /** Starting feeling: id, name or index. */
  feeling?: string | number;
  /** Start as the small ball. */
  thinking?: boolean;
  /** Controls values; missing ones use the defaults. */
  params?: Partial<Params>;
  /** Replace the list: built-in ids and/or definitions. Left out = the built-in ten. */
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
  addFeeling(def: FeelingDefinition | BuiltInFeelingId, at?: number): FeelingBot;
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

export class FeelingBotElement extends HTMLElement {
  readonly bot: FeelingBot | null;
  feeling: string | null;
  thinking: boolean;
  toConfig(): FeelingBotConfig | null;
  importConfig(input: FeelingBotConfig | string | Blob): Promise<void>;
  downloadConfig(): void;
  saveSheet(options?: Parameters<FeelingBot['sheet']>[0]): Promise<void>;
  openExport(format?: 'html' | 'react' | 'js' | 'json'): void;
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
export function embedCode(config: FeelingBotConfig, format?: 'html' | 'react' | 'js' | 'json', options?: { version?: string; size?: number }): string;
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
export const BASE_FEELING: FeelingShape & { id: string; name: string };
export function sanitizeFeeling(def: unknown): FeelingDefinition & { id: string };
export function resolveFeeling(def: FeelingDefinition): unknown;
export function blendFeelings(a: unknown, b: unknown, t: number): unknown;
export function findFeeling(list: Array<{ id: string; name: string }>, key: string | number): number;
