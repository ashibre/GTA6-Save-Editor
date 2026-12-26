// The engine, and the classic page (../index.html?embed=1) loaded once in a frame of this page.
// Every edit is kept, and saved, by the classic page: it holds the one draft of each save, and its Save sends every edit
// of that save (POST /api/patch writes all of them again from the save's original, docs/API.md). So an edit made here and
// one made in a classic section are never saved apart. The classic side of these messages is in ui/app.js (EMBED).
import { get, set, isAuto, toast } from './store';
import { NATIVE, DRIVEN } from './menu';
import { t } from './i18n';
import type { EngineState, Pending } from './types';
import type { View } from './classic';

let FR: HTMLIFrameElement | null = null;
export const setFrame = (el: HTMLIFrameElement | null) => { FR = el; };
export const tell = (m: Record<string, unknown>) => { try { FR?.contentWindow?.postMessage(m, location.origin); } catch { /* not loaded yet */ } };
// the section the frame shows: the page's own ('ammo-classic': the classic Ammo section, from More guns and ammo options)
export const frameTab = (page: string) => NATIVE.has(page) && !DRIVEN.has(page) ? undefined : page === 'skills' ? 'world' : page.replace(/-classic$/, '');
export function frameGo() {
  const { page, who, file } = get();
  tell({ sg: 'go', tab: frameTab(page), who, slot: file });
}
// what a page drawn here asks of its classic section (classic.tsx), asked again when the frame loads anew
let WATCH: { parts: Record<string, string>; only: string } | null = null;
export function watch(parts: Record<string, string> | null, only = '') { WATCH = parts && { parts, only }; rewatch(); }
export const rewatch = () => tell({ sg: 'watch', live: !!WATCH, parts: WATCH?.parts, only: WATCH?.only });
export const reloadFrame = () => FR?.contentWindow?.location.reload();   // its drafts are kept for a reload

addEventListener('message', e => {
  if (e.origin !== location.origin || !FR || e.source !== FR.contentWindow) return;
  if (e.data?.sg === 'view') return set({ VW: e.data as View });
  if (e.data?.sg === 'toast' && e.data.t) return toast(String(e.data.t));
  if (e.data?.sg === 'modal') { document.body.classList.toggle('modal-frame', !!e.data.on); return; }   // a dialog of the classic page: its frame over everything while it is open
  if (e.data?.sg !== 'pending') return;
  const was = get().CL, now = e.data as Pending;
  set({ CL: now });
  if (was?.saving && !now.saving && !now.dirty && !now.msg) toast(t('Saved. You can send it back to the PS5.'));
});

// GET /api/state once a second, as the classic page does
let last = '';
export async function poll() {
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw new Error(String(r.status));
    const text = await r.text();
    if (text !== last || get().lost) {
      last = text;
      const st = JSON.parse(text) as EngineState, slots = st.slots || [];
      const keepFile = slots.some(x => x.file === get().file);
      set({ state: st, lost: false, ...(keepFile ? {} : { file: (slots.find(x => !isAuto(x)) || slots[0])?.file || null }) });
      if (!keepFile) frameGo();
    }
  } catch { if (!get().lost) set({ lost: true }); }
  setTimeout(poll, 1000);
}
