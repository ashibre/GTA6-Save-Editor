// Top speed, acceleration and braking of a car, as the classic Garage's bars give them (ui/app.js VEHICLE STATS, VS_*;
// engine/vehstats.py): where the model sits among the land vehicles of the game's data (ui/studio/studio-cars.json, the
// handling h of each model), from its handling and the upgrades fitted (the car's perf). An estimate: what an upgrade
// adds is Save Garage's guess. Keep it in step with VS_ADD, VS_POOL, vsScore and vsRank there.
import { useEffect, useState } from 'react';

type H = { torque: number; mass: number; drag: number; gears?: number; electric?: boolean; drive?: number; rpm?: number; brake?: number };
export type { H };
export type Levels = { engine?: number; transmission?: number; induction?: string | null };
export type Bar = { k: 'speed' | 'accel' | 'brake'; label: string; now: number };

const ADD = { engine: 0.05, induction: 0.10, transmission: 0.04 };
const BARS: [Bar['k'], string][] = [['speed', 'Top speed'], ['accel', 'Acceleration'], ['brake', 'Braking']];
const pool = (h?: H): h is H => !!h && h.torque > 0 && h.mass >= 150 && h.mass <= 5000 && h.drag > 0 && ((h.gears || 0) > 0 || !!h.electric) && typeof h.drive === 'number';
function score(h: H, L: Levels = {}) {
  const tq = h.torque * (1 + ADD.engine * (L.engine || 0)) * (L.induction ? 1 + ADD.induction : 1);
  return { speed: Math.cbrt(tq * (h.rpm && h.rpm > 0 ? h.rpm : 7000) / h.drag), accel: tq / h.mass * (1 + ADD.transmission * (L.transmission || 0)), brake: h.brake || 0 };
}

type Data = { h: Record<string, H>; rank: Record<Bar['k'], number[]> };
let data: Promise<Data | null> | null = null;
async function read(): Promise<Data | null> {
  const j = await (await fetch('../studio/studio-cars.json')).json();
  const h: Record<string, H> = {};
  for (const [m, c] of Object.entries((j?.cars || {}) as Record<string, { h?: H }>)) if (pool(c.h)) h[m] = c.h;
  const all = Object.values(h).map(x => score(x));
  const rank = Object.fromEntries(BARS.map(([k]) => [k, all.map(s => s[k]).sort((a, b) => a - b)])) as Data['rank'];
  return { h, rank };
}
function place(all: number[], v: number) {
  if (all.length < 2) return 50;
  let below = 0;
  while (below < all.length && all[below] < v) below++;
  return Math.max(2, Math.min(100, Math.round(below / (all.length - 1) * 100)));
}

// bars(model, levels, set): set is another drive set's own numbers in place of the model's; its three bars (0-100), or null while the data loads or when the model's handling isn't known
export function usePerf() {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => { (data ||= read().catch(() => null)).then(setD); }, []);
  return (model: string, lv?: Levels | null, set?: Partial<H> | null): Bar[] | null => {
    const own = d?.h[model], h = own && set ? { ...own, ...set } : own;
    if (!d || !h) return null;
    const s = score(h, lv || {});
    return BARS.map(([k, label]) => ({ k, label, now: place(d.rank[k], s[k]) }));
  };
}
