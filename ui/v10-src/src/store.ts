// The page's one state, read by every component with useS(); set() changes it and redraws what reads it.
import { useSyncExternalStore } from 'react';
import type { EngineState, Pending, Slot, Who } from './types';
import type { View } from './classic';
import { t } from './i18n';

export interface S {
  state: EngineState | null;   // last GET /api/state
  lost: boolean;               // the engine stopped answering
  page: string;
  car: string | null;          // the car the Customize page shows (its record id)
  file: string | null;         // the save being edited
  who: Who;                    // whose pages a per-character page edits
  CL: Pending | null;          // what the classic page last said waits in its draft
  VW: View | null;             // the classic section behind the page shown, as it last said (classic.tsx)
  lang: string;
  side: boolean;               // menu shown (wide screens)
  sideOpen: boolean;           // menu opened (phones)
  rail: boolean;               // changes column shown
  toast: string;
}

const stored = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };   // private mode: nothing kept
export const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

let s: S = {
  state: null, lost: false, page: 'home', car: null, file: null, who: stored('v10-who') === 'jason' ? 'jason' : 'lucia', CL: null, VW: null, lang: 'en',
  side: stored('v10-side') !== 'off', sideOpen: false, rail: stored('v10-rail') !== 'off',
  toast: '',
};
const subs = new Set<() => void>();
export const get = () => s;
export function set(p: Partial<S>) { s = { ...s, ...p }; subs.forEach(f => f()); }
export const useS = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, get);

// what is open
export const isAuto = (x: Slot) => /sdmemory/.test(x.file);
export const slotOf = (st: S) => (st.state?.slots || []).find(x => x.file === st.file) || null;
export const pendingOf = (st: S) => st.CL && st.CL.file === st.file ? st.CL : null;
export const pendingN = (st: S) => (pendingOf(st)?.dirty ? pendingOf(st)!.n : 0);
// numbered as the game numbers them: SARC0000 is Manual save 1 (the classic page's label())
export function saveName(x: Slot | null) {
  if (!x) return t('No save');
  if (isAuto(x)) return t('Autosave');
  const m = /SARC([0-9]{4})$/.exec(x.inner || x.file || '');
  return m ? t('Manual save {0}', Number(m[1]) + 1) : t('Manual save');
}

let toastTimer = 0;
export function toast(m: string) { set({ toast: m }); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => set({ toast: '' }), 2400); }
