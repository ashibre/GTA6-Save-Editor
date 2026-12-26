// The Wardrobe's 3D fitting room: the character in 3D, one of the outfits kept in the wardrobe, and the clothes to put
// on it, tried on as they are pointed at. The clothes, their colours, what goes together, what a console refuses and
// every edit are the classic Outfit editor's (app.js w3ePicker, w3dDress, oeSet), sent as plain data (embedDress).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useS } from '../store';
import { t, num } from '../i18n';
import { act, pressSel, Mx, Reading, type Node_ } from '../classic';
import { Icon } from '../blocks/blocks';
import { Person3D, undrawn } from './person3d';

interface Slot_ { slot: string; number: number; listed: boolean; name: string; empty: boolean; pieces: number; free: boolean; edited: boolean; staged: string | null }
interface Worn { id: string; name: string; sub: string; pic: string; off: boolean; warn: boolean; isNew: boolean; rm: boolean }
interface Cat { k: string; t: string; n: string; on: boolean; pic?: string; i?: string }
interface Sw { id: string; act: string; c: string; t: string; on: boolean; cur: boolean; x: boolean }
interface Tile { key: string; id: string; act: string; off: boolean; on: boolean; warn: string; name: string; cur: string; sub: string; pic: string; fav: boolean | null; tags: string[]; sw: Sw[]; all: boolean }
export interface Dress { sel: string; slots: Slot_[]; undo: number; q: string; fav: boolean; copy: boolean; worn: Worn[]; cats: Cat[]; subs: Cat[]; count: string; more: string; empty: string; tiles: Tile[] }

// where the camera goes for a category, as the game's shops do
const LOOK: Record<string, string> = { tops: 'upper', bottoms: 'full', shoes: 'feet', hats: 'face', glasses: 'face', jewellery: 'upper', full: 'full', all: 'full' };
const outfitName = (s: Slot_) => s.name || t('Outfit {0}', s.number);

export function Dressing({ d, parts }: { d?: Dress | null; parts: Record<string, Node_[]> }) {
  const { who } = useS(), [open, setOpen] = useState(false), ids = useMemo(() => (d?.worn || []).filter(w => !w.off).map(w => w.id), [d?.worn]);
  if (parts.import?.length) return <div className="card mx-card"><Mx nodes={parts.import} /></div>;
  if (!d) return <Reading />;
  const cur = d.slots.find(s => s.slot === d.sel), me = who === 'jason' ? 'Jason' : 'Lucia';
  const pick = (slot: string) => act('oe-pick', { slot });
  return <>
    <div className="p3-w"><div className="p3-two is-dress">
      <div className="p3-l">{open ? <div className="p3d" /> : <Person3D who={who} ids={ids} label={cur ? outfitName(cur) : t('Worn now')} />}
        <div className="card np-now"><div><small>{t(cur ? 'Outfit {0}' : 'In your save', cur?.number || 0)}</small><b>{cur ? outfitName(cur) : t('Worn now')}</b></div>
          {cur ? <button className="btn pri" onClick={() => setOpen(true)}><Icon n="hanger" />{t(cur.empty ? 'Dress {0}' : 'Change the clothes', me)}</button>
            : <button className="btn pri" disabled={!d.copy} onClick={() => { act('oe-from-current'); setOpen(true); }}><Icon n="copy" />{t('Copy and change it')}</button>}</div>
        {cur ? null : <p className="s">{t(d.copy ? 'What is worn right now is copied into a free outfit, where you change it. In the game, pick that outfit at a wardrobe.' : 'Every outfit is in use: pick one here to change it, or empty one.')}</p>}</div>
      <div><h2 className="who-h">{t('Outfits in the wardrobe')}<span className="num">{d.slots.filter(s => !s.empty).length} / {d.slots.length}</span></h2>
        <div className="of-grid">
          <button className="card of" aria-pressed={d.sel === 'current'} onClick={() => pick('current')}><Icon n="user" /><b>{t('Worn now')}</b><small>{t('In your save')}</small></button>
          {d.slots.map(s => <button key={s.slot} className={'card of' + (s.edited || s.staged ? ' changed' : '') + (s.empty ? ' is-empty' : '')} aria-pressed={d.sel === s.slot} onClick={() => pick(s.slot)}>
            <Icon n={s.empty ? 'plus' : 'hanger'} /><b>{s.empty ? t('Empty outfit') : outfitName(s)}</b><small>{num(s.number)}{s.empty ? '' : ` · ${t('{0} pieces', s.pieces)}`}{s.edited ? ` · ${t('Changed')}` : ''}</small></button>)}
        </div>
        {d.worn.length ? <><h2 className="who-h">{t('Pieces')}<span className="num">{d.worn.length}</span></h2><WornList list={d.worn} /></> : null}
        <Mx nodes={parts.notes || []} />
      </div>
    </div></div>
    {parts.adv?.length ? <div className="mx-stack"><Mx nodes={parts.adv} /></div> : null}
    {open && cur ? <Room d={d} cur={cur} ids={ids} parts={parts} close={() => setOpen(false)} /> : null}
  </>;
}

const Pic = ({ src, i }: { src: string; i: string }) => src ? <img src={src} alt="" loading="lazy" /> : <Icon n={i} />;
function WornList({ list }: { list: Worn[] }) {
  const { who } = useS();
  return <ul className="wn">{list.map(w => <li key={w.id} className={(w.isNew ? 'changed' : '') + (w.warn ? ' is-warn' : '')}>
    <span className="wn-p"><Pic src={w.pic} i="shirt" /></span><span className="wn-t"><b>{w.name}</b><small>{w.sub}{undrawn(who, w.id) ? <i className="no3d"> · {t('Not drawn in 3D')}</i> : null}</small></span>
    {w.rm ? <button className="cc-undo" title={t('Take it off')} aria-label={`${t('Take it off')}: ${w.name}`} onClick={() => act('oe-remove', { id: w.id })}><Icon n="x" /></button> : null}</li>)}</ul>;
}

// the room itself, over the whole window like the car Studio
function Room({ d, cur, ids, parts, close }: { d: Dress; cur: Slot_; ids: string[]; parts: Record<string, Node_[]>; close: () => void }) {
  const { who } = useS(), [peek, setPeek] = useState<string | null>(null), [tab, setTab] = useState<'add' | 'on'>('add'), [q, setQ] = useState(d.q);
  const cat = d.cats.find(c => c.on), hover = useRef(0), top = useRef<HTMLDivElement>(null);
  useEffect(() => { document.documentElement.classList.add('stx-on'); return () => { clearTimeout(hover.current); document.documentElement.classList.remove('stx-on'); }; }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); });
  useEffect(() => { if (q === d.q) return; const h = setTimeout(() => pressSel('[data-w3e="q"]', q), 250); return () => clearTimeout(h); }, [q]);
  useEffect(() => { top.current?.scrollTo(0, 0); }, [cat?.k, d.subs.find(s => s.on)?.k]);
  const point = (id: string | null) => { clearTimeout(hover.current); hover.current = window.setTimeout(() => setPeek(id && !ids.includes(id) ? id : null), id ? 140 : 60); };
  const wear = (a: string, id: string) => { clearTimeout(hover.current); act(a, { id }); setPeek(null); };
  const bad = d.worn.filter(w => w.warn).length, lost = d.worn.filter(w => undrawn(who, w.id)).length;
  return <div className="stx" role="dialog" aria-modal="true" aria-label={t('3D fitting room')}>
    <header className="stx-top"><span className="stx-car"><small>{who === 'jason' ? 'Jason' : 'Lucia'}</small><b>{outfitName(cur)}</b></span>
      <button className="chip" disabled={!d.undo} onClick={() => act('oe-undo')}><Icon n="undo" />{t('Undo')}</button>
      <button className="btn pri sm" onClick={close}><Icon n="check" />{t('Done')}</button></header>
    <div className="stx-b"><div className="stx-3d"><Person3D who={who} ids={ids} peek={peek} cam={LOOK[cat?.k || 'all']} label={outfitName(cur)} />
      {lost ? <p className="p3d-m">{t('Worn but not drawn here, for want of a 3D model: {0}.', d.worn.filter(w => undrawn(who, w.id)).map(w => w.name).join(', '))}</p> : null}</div>
      <aside className="stx-p">
        <div className="gc-filter dr-t"><button aria-pressed={tab === 'add'} onClick={() => setTab('add')}>{t('Clothes')}</button>
          <button aria-pressed={tab === 'on'} onClick={() => setTab('on')}>{t('Worn')} <small>{d.worn.length}{bad ? ' !' : ''}</small></button></div>
        {tab === 'on' ? <div className="stx-scroll"><Mx nodes={parts.save || []} /><Mx nodes={parts.notes || []} />{d.worn.length ? <WornList list={d.worn} /> : <p className="s">{t('Nothing on yet.')}</p>}
          <div className="presets"><button className="chip" onClick={() => act('oe-restore')} disabled={!cur.edited}><Icon n="undo" />{t('As in the save')}</button><button className="chip" onClick={() => act('oe-clear')} disabled={!d.worn.length}><Icon n="trash" />{t('Take everything off')}</button></div></div>
        : <div className="stx-scroll" ref={top}>
          <label className="stx-q"><Icon n="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search clothes')} aria-label={t('Search clothes')} /></label>
          <div className="dr-c">{d.cats.map(c => <button key={c.k} aria-pressed={c.on} onClick={() => act('w3e-cat', { k: c.k })}><span>{c.pic ? <img src={c.pic} alt="" /> : <Icon n={c.i || 'shirt'} />}</span>{c.t}</button>)}</div>
          <div className="gc-filter">{<button aria-pressed={d.fav} onClick={() => act('w3e-favs', { k: d.fav ? 'off' : 'on' })}><Icon n="heart" />{t('Favourites')}</button>}
            {d.subs.map(s => <button key={s.k} aria-pressed={s.on} onClick={() => act('w3e-sub', { k: s.k })}>{s.t} <small>{s.n}</small></button>)}</div>
          {bad ? <button className="mx-call is-warn dr-w" onClick={() => setTab('on')}>{t('A piece worn can’t be saved in this outfit. See why.')}</button> : null}
          <p className="s">{d.count}</p>
          {d.empty && !d.tiles.length ? <p className="s">{d.empty}</p> : null}
          <div className="stx-grid" onMouseLeave={() => point(null)}>{d.tiles.map(x => <div key={x.key} className={'stx-o dr-o' + (x.on ? ' is-sel' : '')} onMouseEnter={() => point(x.id)}>
            <button className="stx-pic" disabled={x.off} aria-pressed={x.on} aria-label={`${t(x.on ? 'Take it off' : 'Put it on')}: ${x.name}`} onFocus={() => point(x.id)} onBlur={() => point(null)} onClick={() => wear(x.act, x.id)}><Pic src={x.pic} i="shirt" /></button>
            {x.fav == null ? null : <button className={'dr-f' + (x.fav ? ' on' : '')} aria-pressed={x.fav} aria-label={`${t('Favourite')}: ${x.name}`} onClick={() => act('w3e-fav', { id: x.id })}><Icon n="heart" /></button>}
            <b>{x.name}</b><small className={x.warn ? 'stx-oth' : x.on ? 'is-on' : ''}>{x.warn || (x.on ? t('Worn') : x.cur || x.sub)}{x.id && undrawn(who, x.id) ? <i className="no3d"> · {t('Not drawn in 3D')}</i> : null}</small>
            {x.sw.length ? <span className="dr-s">{x.sw.map(s => <button key={s.id} className={(s.on ? 'on' : '') + (s.x ? ' x' : '')} style={{ background: s.c }} title={s.t} aria-label={s.t} aria-pressed={s.on} onMouseEnter={() => point(s.id)} onFocus={() => point(s.id)} onClick={() => wear(s.act, s.id)} />)}
              {x.all ? <button className="more" aria-label={t('Show all colours')} onClick={() => act('w3e-colours', { k: x.key })}>+</button> : null}</span> : null}</div>)}</div>
          {d.more ? <p className="mx-more-b"><button className="btn sec" onClick={() => act('w3e-more')}>{d.more}</button></p> : null}
        </div>}
      </aside></div>
  </div>;
}
