// Money: the accounts the engine reports in slots[].items (engine/money.py). Edits go into the classic page's draft.
import { get, slotOf, pendingOf } from './store';
import { tell } from './bridge';
import type { MoneyItem } from './types';

export const KIND: Record<string, [string, string]> = { bank: ['Bank account', 'bank'], savings: ['Family Savings', 'savings'],
  pending: ['BuckMe pending', 'cash'], stash: ['Bed stash', 'cash'], cash: ['Cash', 'cash'] };
const ORDER = ['bank', 'savings', 'pending', 'stash', 'cash'];
export const key = (x: MoneyItem) => x.inv + ':' + x.idx;
// cash is per character, inventory 0 Lucia's
export const kindEn = (x: MoneyItem) => x.kind === 'cash' ? (x.inv === 0 ? 'Cash, Lucia' : 'Cash, Jason') : KIND[x.kind][0];

export const moneyItems = () => (slotOf(get())?.items || []).filter(x => KIND[x.kind])
  .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.inv - b.inv);
// what the save holds now: the edit saved earlier (slots[].applied), else the value it came with
export const moneySaved = (x: MoneyItem) => (slotOf(get())?.applied?.money || []).find(e => e.inv === x.inv && e.idx === x.idx)?.newValue ?? x.value;
// what the classic page's draft has for it, else what the save holds
export const moneyNow = (x: MoneyItem) => pendingOf(get())?.money?.[key(x)]?.newValue ?? moneySaved(x);

// the two options of the classic Money section, kept in its draft: past the maximum (extra stacks) and the BuckMe limit fix
type Flags = Record<string, true>;
const flags = () => ({ stacksOn: { ...pendingOf(get())?.stacksOn }, repairOn: { ...pendingOf(get())?.repairOn } });
// a BuckMe queue already past the default cap was queued with the option: it stays on, so an edit isn't cut back
export const stacksOn = (x: MoneyItem, f = flags().stacksOn) => !!f[key(x)] || (x.kind === 'pending' && x.value > x.max);
export const repairOn = (x: MoneyItem, f = flags().repairOn) => !!f[key(x)];
// a higher BuckMe limit picked with this save's bank change: its boxes raise the maximum
export const tierOf = (x: MoneyItem) => { const k = pendingOf(get())?.money?.[key(x)]?.tier; return x.tiers?.find(y => y.tier === k && y.max > x.max); };
export const maxOf = (x: MoneyItem, tier = tierOf(x)) => tier?.max ?? x.max;
export const limit = (x: MoneyItem, f?: Flags, tier = tierOf(x)) => stacksOn(x, f) && x.maxStacks ? x.maxStacks + maxOf(x, tier) - x.max : maxOf(x, tier);

// above its limit, an amount is brought down to it (the engine would write the limit)
export function setMoney(list: [MoneyItem, number | string][], fl = flags(), label?: string, keep?: true, tier?: string | null) {
  const s = slotOf(get()); if (!s) return;
  const edits = list.map(([x, v]) => {
    const up = tier === undefined ? tierOf(x) : x.tiers?.find(y => y.tier === tier);
    return { inv: x.inv, idx: x.idx, value: x.value, newValue: Math.max(0, Math.min(Math.max(limit(x, fl.stacksOn, up), tier === null ? x.value : 0), Math.round(Number(v) || 0))), tier: up?.tier,
    label: label || kindEn(x), stacks: stacksOn(x, fl.stacksOn) && x.maxStacks ? true : undefined, repair: repairOn(x, fl.repairOn) || undefined, keep };
  });
  tell({ sg: 'money', file: s.file, edits, ...fl });
}
// past the maximum on or off; off brings an amount above the maximum back to it
export function setStacks(x: MoneyItem, on: boolean) {
  const fl = flags();
  if (on) fl.stacksOn[key(x)] = true; else delete fl.stacksOn[key(x)];
  setMoney([[x, moneyNow(x)]], fl);
}
// a higher BuckMe limit, or back to the save's own (null): an amount only that limit allowed comes down with it
export const setTier = (x: MoneyItem, tier: string | null) => setMoney([[x, moneyNow(x)]], flags(), undefined, undefined, tier);
// the BuckMe limit fix on or off: the bank's amount stays as it is
export function setRepair(x: MoneyItem, on: boolean) {
  const fl = flags();
  if (on) fl.repairOn[key(x)] = true; else delete fl.repairOn[key(x)];
  setMoney([[x, moneyNow(x)]], fl, on ? 'Bank account (BuckMe limit fixed)' : undefined);
}
// stuck bank money moved into the bank's own boxes: as much as fits, and the Savings boxes go too when there are some
export function unstick(x: MoneyItem) {
  const fl = flags();
  delete fl.stacksOn[key(x)];
  if (x.foreignBoxes) fl.repairOn[key(x)] = true;
  setMoney([[x, Math.min(x.value, x.max)]], fl, 'Bank account (made spendable)', true);
}
export const addBank = (v: number) => { const b = moneyItems().find(x => x.kind === 'bank'); if (b) setMoney([[b, moneyNow(b) + v]]); };
export const maxAll = () => setMoney(moneyItems().filter(x => ['bank', 'savings', 'cash'].includes(x.kind)).map(x => [x, maxOf(x)]));
export const resetMoney = () => setMoney(moneyItems().map(x => [x, x.value]), flags(), undefined, undefined, null);
export const undoMoney = (k: string) => { const x = moneyItems().find(i => key(i) === k); if (x) setMoney([[x, x.value]], flags(), undefined, undefined, null); };
