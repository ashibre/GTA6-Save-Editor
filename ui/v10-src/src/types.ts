// What the engine's GET /api/state reports (docs/API.md), only the parts this page reads.
export type Who = 'lucia' | 'jason';

export interface Saved { inv: number; idx: number; newValue: number }
// maxStacks: the limit past the maximum (bank, BuckMe pending); stuck: bank money that can't be spent; foreignBoxes and
// extraLimit: Family Savings boxes an older version put under the bank, and the BuckMe limit they add
export interface MoneyItem { inv: number; idx: number; kind: string; value: number; max: number; maxStacks?: number; stackCap?: number;
  stuck?: number; foreignBoxes?: number; extraLimit?: number; maxEntries?: number;
  tiers?: { tier: string; max: number }[] }                                // bank: the higher BuckMe limits it can be raised to

export interface Slot {
  file: string;
  inner?: string;
  subtitle?: string;
  savedAt?: string;
  items?: MoneyItem[];
  applied?: { money?: Saved[]; ammo?: Saved[]; consumables?: Partial<Record<Who, Record<string, ConsPick> | string[]>> };   // edits saved earlier
  modified?: boolean;
  decrypt?: unknown;                                                       // set while the save is not decrypted yet
}

export interface EngineState {
  slots?: Slot[];
  hasSession?: boolean;
  localEdit?: unknown;
  console?: { name?: string; host?: string } | null;
  paired?: boolean;
  garlic?: { signedIn?: boolean } | null;
}

// what the classic page in the frame last said waits in its draft of a save (ui/app.js embedPost)
export interface Change { label: string; change: string; money?: string }
export interface Pending {
  file: string;
  keep?: { key: string; n: number; at: number } | null;       // changes left unsaved last time, to keep or drop
  n: number;
  dirty: boolean;
  modified: boolean;
  busy: boolean;
  saving: boolean;
  groups: [string, Change[]][];
  msg: string;
  money: Record<string, { newValue: number; tier?: string }> | null;
  ammo?: Record<string, { newValue: number }> | null;
  stacksOn?: Record<string, true>;                            // Money: past the maximum, per "inv:idx"
  repairOn?: Record<string, true>;                            // Money: the BuckMe limit fix, per "inv:idx"
  cons?: Partial<Record<Who, Record<string, ConsPick>>>;      // consumables picks
  ammoRows?: Partial<Record<Who, number>>;                   // inventory rows Missing ammo's picks add
  garage?: { plates?: Record<string, string>; upgrades?: Record<string, string[]>;   // a car's edits, by record id: plate, upgrades,
    mods?: Record<string, Record<string, string | null>>; finish?: Record<string, string>;   // parts {slot: part}, paint finish
    drives?: Record<string, string | null>; condition?: Record<string, { fuel?: number }> };   // drive set (null: its own), fuel level 0-1
  house?: { homes: string[] } | null;                        // Jason's house brought back, with the other story homes
  garageExp?: boolean;                                       // the Garage's Experimental switch
}

// GET /api/slot?file=: what the Ammo, Consumables and Stats pages read of one save (engine/app.py slot_detail)
export type ConsPick = 'max' | number;
export interface Consumable { id: string; key: string; label: string; value: number; max: number; state: 'add' | 'raise' | 'full' | 'over'; experimental: boolean }
export interface ConsChar { key: Who; name: string; problem: string | null; itemsFree: number | null; consumables: Consumable[] }
export interface AmmoItem { inv: number; idx: number; type: string; label: string; value: number; full: number | null; max: number }
export interface SlotDetail { file: string; ammo?: AmmoItem[]; consumables?: { characters: ConsChar[] } | null; errors?: Record<string, string>; failed?: string }
