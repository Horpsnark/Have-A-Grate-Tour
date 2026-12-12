export type ItemKey = 'bracelet' | 'dye' | 'food' | 'party' | 'tape';

export type Phase =
  | 'shop'
  | 'emerg'
  | 'lot'
  | 'result'
  | 'show'
  | 'after'
  | 'end';

export type ActiveTab = 'tour' | 'stamps' | 'songbook' | 'scores';

export type UpgradeKey = 'tires' | 'engine' | 'ext';

export type CraftType = 'dye' | 'brace';

export interface SongDef {
  n: string;
  t: 1 | 2 | 3 | 4;
  y: number;
}

export interface RealShow {
  d: string;
  s: [string, string[]][];
}

export interface VenueState {
  i: number;
  m: Record<ItemKey, number>;
  crowd: number;
  ticket: number;
}

export interface Stamp {
  i: number;
  v: string;
  y: number;
  all: string[];
  nw: string[];
  d: string;
  real: boolean;
}

export interface LogEntry {
  text: string;
  tone?: 'normal' | 'good' | 'bad' | 'event';
  link?: { label: string; url: string };
}

export interface EmergencyOption {
  label: string;
  baseCost: number;
  apply: (state: GameState, inf: number) => { message: string; endReason?: string };
  cannotAfford?: (state: GameState) => { message: string; endReason?: string };
}

export interface EmergencyDef {
  id: string;
  w: number;
  carTrouble?: boolean;
  yearRange?: [number, number];
  babyEvent?: boolean;
  requiresTape?: boolean;
  emoji: string;
  title: string;
  desc: string;
  options: EmergencyOption[];
}

export interface LocalScore {
  id: string;
  name: string;
  score: number;
  years: number;
  shows: number;
  songs: number;
  endedYear: number;
  date: string;
}

export interface GameState {
  i: number;
  cash: number;
  vibes: number;
  shows: number;
  inv: Record<ItemKey, number>;
  buy: Record<ItemKey, number>;
  st: Record<ItemKey, number>;
  ph: Phase;
  log: LogEntry[];
  roadLog: LogEntry[];
  free: boolean;
  v: VenueState;
  why: string;
  heard: Record<string, 1>;
  stamps: Stamp[];
  last: { all: string[]; nw: string[] };
  skip: boolean;
  baby: boolean;
  van: number;
  up: Partial<Record<UpgradeKey, boolean>>;
  tix: number;
  saved: boolean;
  score: number;
  cr: Partial<Record<CraftType, boolean>>;
  em: EmergencyDef | null;
}
