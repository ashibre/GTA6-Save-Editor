// Ctrl+K: the pages, a few actions, and every option of the classic page (find.json, built from its own search by
// tools/v10_find_index.mjs), in the chosen language. An Edit section opens here, in the frame, at its place; a step or a
// Help answer opens the classic page (#find=).
import { useEffect, useRef, useState } from 'react';
import { get, set, useS } from './store';
import { t, tr, money } from './i18n';
import { tell } from './bridge';
import { P, NATIVE, WORLD } from './menu';
import { Icon } from './blocks/blocks';
import { go } from './pages/pages';
import { addBank, maxAll, moneyItems } from './money';

interface Hit { g: string; i: string; t: string; k?: string; w?: string; run: () => void }
interface FindEntry { t: string; w: string[]; k?: string; line?: string; help?: boolean; go: { tab?: string; find?: string; open?: string } }

let FIND: FindEntry[] = [];
fetch('find.json').then(r => r.json()).then(d => { FIND = d; }).catch(() => {});
const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function findAll(words: string[]): Hit[] {
  const scored: [number, FindEntry][] = [];
  for (const e of FIND) {
    const title = norm(tr(e.t)) + ' ' + norm(e.t);
    const hay = `${title} ${e.w.map(x => norm(tr(x)) + ' ' + norm(x)).join(' ')} ${norm(e.k || '')} ${norm(tr(e.k || ''))} ${norm(tr(e.line || ''))}`;
    if (!words.every(w => hay.includes(w))) continue;
    scored.push([(norm(tr(e.t)).startsWith(words[0]) || norm(e.t).startsWith(words[0]) ? 0 : title.includes(words[0]) ? 1 : 2) + (e.help ? .5 : 0), e]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, 40).map(([, e]) => {
    const here = !!(e.go.tab && P[e.go.tab]);
    return { g: here ? t('Options') : t('Options (classic interface)'), i: e.help ? 'help' : here ? P[e.go.tab!].i : 'external', t: tr(e.t), w: e.w.map(tr).join(' › '),
      run: () => {
        if (!here) { location.href = '../index.html#find=' + encodeURIComponent(e.t); return; }
        // a page rebuilt here opens here; an option inside it opens the classic section where it has one (money, ammo)
        const tab = e.go.tab === 'world' && !WORLD.includes(e.t) ? 'skills' : e.go.tab!, classic = tab + '-classic';
        if (NATIVE.has(tab) && (!(e.go.find || e.go.open) || !P[classic])) return go(tab);
        set({ page: P[classic] ? classic : tab });
        const { who, file } = get();
        tell({ sg: 'find', title: e.t, who, slot: file });
      } };
  });
}

function hits(q: string): Hit[] {
  const bank = moneyItems().find(x => x.kind === 'bank'), G = t('Pages'), A = t('Actions');
  const all: Hit[] = [...Object.entries(P).filter(([id]) => !id.endsWith('-classic') && id !== 'car').map(([id, p]) => ({ g: G, i: p.i, t: t(p.t), k: p.t, run: () => go(id) })),
    ...(bank ? [{ g: A, i: 'cash', t: t('+1 million in the bank'), k: 'bank money million', run: () => { addBank(1e6); go('money'); } },
      { g: A, i: 'cash', t: t('Money to the maximum'), k: 'money max', run: () => { maxAll(); go('money'); } }] : []),
    { g: A, i: 'grid', t: t('Open the classic interface'), k: 'classic', run: () => { location.href = '../index.html'; } }];
  const words = norm(q).split(/\s+/).filter(Boolean);
  let list = all.filter(it => words.every(w => norm(it.t + ' ' + it.g + ' ' + (it.k || '')).includes(w)));
  const m = bank && q.match(/(\d+(?:[.,]\d+)?)\s*(m\b|million)/i);       // "2 m", "1.5 million": that much into the bank
  if (m) { const v = Math.round(parseFloat(m[1].replace(',', '.')) * 1e6); list.unshift({ g: A, i: 'cash', t: t('+{0} in the bank', money(v)), run: () => { addBank(v); go('money'); } }); }
  return list.slice(0, 8).concat(words.length ? findAll(words) : []);
}

export function Search({ open, onClose }: { open: boolean; onClose: () => void }) {
  useS();                                                   // the language and the save
  const [q, setQ] = useState(''), [sel, setSel] = useState(0), input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(''); setSel(0); input.current?.focus(); } }, [open]);
  if (!open) return null;
  const list = hits(q);
  const run = (i: number) => { const it = list[i]; onClose(); it?.run(); };
  let lastG = '';
  return <div className="kbar" id="kbar" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="kbox" role="dialog" aria-label={t('Search or do…')}>
      <label className="kin"><Icon n="search" /><input id="kq" ref={input} value={q} placeholder={t('A page or an action: “money”, “1 million”, “garage”…')}
        onChange={e => { setQ(e.target.value); setSel(0); }}
        onKeyDown={e => {
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length) { e.preventDefault(); setSel((sel + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length); }
          if (e.key === 'Enter') run(sel);
        }} /></label>
      <div className="kres" id="kres">{list.length ? list.map((it, i) => <div key={i} style={{ display: 'contents' }}>
          {it.g !== lastG ? <p>{lastG = it.g}</p> : null}
          <button className={i === sel ? 'hl' : undefined} onClick={() => run(i)}><Icon n={it.i} /><span>{it.t}{it.w ? <small>{it.w}</small> : null}</span></button>
        </div>) : <p>{t('Nothing found.')}</p>}</div>
      <div className="kfoot"><span><kbd>↑</kbd> <kbd>↓</kbd> {t('choose')}</span><span><kbd>Enter</kbd> {t('confirm')}</span><span><kbd>Esc</kbd> {t('close')}</span></div>
    </div>
  </div>;
}
