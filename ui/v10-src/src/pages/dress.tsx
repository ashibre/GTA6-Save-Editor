// The Wardrobe, as the Garage: a card per outfit, and a studio over the whole window that changes one, part of the body by
// part of the body, with the character in 3D. The clothes, their colours, what goes together, what a console refuses and
// every edit are the classic Outfit editor's, Barber's and Eye colour's (app.js w3ePicker, w3dDress, oeSet, onBarber), sent
// as plain data (embedDress).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useS } from '../store';
import { t, num } from '../i18n';
import { act, pressSel, sendEdit, Mx, Reading, type Node_ } from '../classic';
import { Icon } from '../blocks/blocks';
import { Person3D, undrawn } from './person3d';

interface Slot_ { slot: string; number: number; listed: boolean; name: string; empty: boolean; pieces: number; free: boolean; edited: boolean; staged: string | null; pics: string[] }
interface Worn { id: string; cat: string; name: string; sub: string; pic: string; off: boolean; warn: boolean; isNew: boolean; rm: boolean }
interface Cat { k: string; t: string; n: string; on: boolean; pic?: string; i?: string }
interface Sw { id: string; act: string; c: string; t: string; on: boolean; cur: boolean; x: boolean }
interface Tile { key: string; id: string; act: string; off: boolean; on: boolean; warn: string; name: string; cur: string; sub: string; pic: string; fav: boolean | null; tags: string[]; sw: Sw[]; all: boolean }
interface Kind { k: string; now: string; id: string; pick: string; why: string; list: { id: string; wears: string; name: string; model: string; src: string; pic: string; sw: string[] | null }[] }
interface Look { exp: boolean; why: string; kinds: Kind[]; rest: { id: string; slot: string; name: string; body: boolean; pic: string }[] }
export interface Dress { sel: string; slots: Slot_[]; now: { pieces: number; pics: string[]; free: boolean }; by: string; own: [number, number]; look: Look; undo: number; q: string; fav: boolean; worn: Worn[]; cats: Cat[]; subs: Cat[]; count: string; more: string; empty: string; tiles: Tile[] }

// where the camera goes for a part, as the game's shops do
const LOOK: Record<string, string> = { tops: 'upper', shoes: 'feet', hats: 'face', glasses: 'face', jewellery: 'upper' };
const KINDS: Record<string, [string, string]> = { style: ['Hairstyle', 'scissors'], colour: ['Hair colour', 'palette'], beard: ['Beard', 'scissors'], beardColour: ['Beard colour', 'palette'], brows: ['Brows', 'user'], lashes: ['Lashes', 'user'], eyes: ['Eye colour', 'glasses'] };
const outfitName = (s: Slot_) => s.name || t('Outfit {0}', s.number);

export const ExpGate = ({ on, why }: { on?: boolean; why: string }) => <div className={'card xp-bar' + (on ? ' on' : '')}><label className="chip sw"><input type="checkbox" role="switch" checked={!!on} onChange={e => pressSel('[data-wd-exp]', e.target.checked)} />{t('Experimental options')}</label><small>{t(why)}</small></div>;

function Card({ pics, name, line, chip, changed, children }: { pics: string[]; name: string; line: string; chip?: string; changed?: boolean; children: ReactNode }) {
  return <article className={'card gc' + (changed ? ' changed' : '')}>
    <div className={'gc-pic wo-pic n' + pics.length}>{pics.length ? pics.map(p => <img key={p} src={p} alt="" loading="lazy" />) : <Icon n="hanger" />}</div>
    <div className="gc-b"><div className="gc-top"><span className="gc-at">{line}</span>{chip ? <span className="gc-cls">{chip}</span> : null}</div><b>{name}</b></div>
    {children}</article>;
}

export function Dressing({ d, parts }: { d?: Dress | null; parts: Record<string, Node_[]> }) {
  // the outfit being changed: its slot, or (a copy of what is worn) the free one the classic page picks for it
  const [open, setOpen] = useState<{ slot?: string; from?: string } | null>(null);
  if (parts.import?.length) return <div className="card mx-card"><Mx nodes={parts.import} /></div>;
  if (!d) return <Reading />;
  const cur = d.slots.find(s => s.slot === d.sel), full = d.slots.filter(s => !s.empty), free = d.slots.find(s => s.empty && s.free);
  const ready = open && cur && (open.slot ? open.slot === d.sel : d.sel !== open.from);
  const change = (slot: string) => { act('oe-pick', { slot }); setOpen({ slot }); };
  const copy = () => { setOpen({ from: d.sel }); act('oe-pick', { slot: 'current' }); act('oe-from-current'); };
  return <>
    <h2 className="who-h">{t('Outfits')}<span className="num">{full.length}</span></h2>
    <div className="gc-grid wo-grid">
      <Card pics={d.now.pics} name={t('Worn now')} line={t('{0} pieces', d.now.pieces)} chip={t('In your save')}>
        <button className="gc-fix" disabled={!d.now.free} title={t(d.now.free ? 'What is worn right now is copied into a free outfit, where you change it. In the game, pick that outfit at a wardrobe.' : 'Every outfit is in use: pick one here to change it, or empty one.')} onClick={copy}><Icon n="copy" />{t('Copy and change it')}</button></Card>
      {full.map(s => <Card key={s.slot} pics={s.pics} name={outfitName(s)} line={s.pieces === 1 ? t('1 piece') : t('{0} pieces', s.pieces)} chip={s.edited || s.staged ? t('Changed') : num(s.number)} changed={s.edited || !!s.staged}>
        <button className="gc-fix" onClick={() => change(s.slot)} aria-label={t('Customize') + ' · ' + outfitName(s)}><Icon n="wrench" />{t('Customize')}</button></Card>)}
      {free ? <Card pics={[]} name={t('New outfit')} line={t('Empty')}><button className="gc-fix" onClick={() => change(free.slot)}><Icon n="plus" />{t('Create it')}</button></Card> : null}
    </div>
    {d.now.free ? null : <p className="s">{t('Every outfit is in use: pick one here to change it, or empty one.')}</p>}
    {ready ? <Room d={d} cur={cur} parts={parts} close={() => { setOpen(null); act('w3e-clear'); }} /> : null}
  </>;
}

const Pic = ({ src, i }: { src: string; i: string }) => src ? <img src={src} alt="" loading="lazy" /> : <Icon n={i} />;
function WornList({ list }: { list: Worn[] }) {
  const { who } = useS();
  return <ul className="wn">{list.map(w => <li key={w.id} className={(w.isNew ? 'changed' : '') + (w.warn ? ' is-warn' : '')}>
    <span className="wn-p"><Pic src={w.pic} i="shirt" /></span><span className="wn-t"><b>{w.name}</b><small>{w.sub}{undrawn(who, w.id) ? <i className="no3d"> · {t('Not drawn in 3D')}</i> : null}</small></span>
    {w.rm ? <button className="cc-undo" title={t('Take it off')} aria-label={`${t('Take it off')}: ${w.name}`} onClick={() => act('oe-remove', { id: w.id })}><Icon n="x" /></button> : null}</li>)}</ul>;
}

// the studio itself, over the whole window like the car's: the parts of the body, then what can go on the one picked
function Room({ d, cur, parts, close }: { d: Dress; cur: Slot_; parts: Record<string, Node_[]>; close: () => void }) {
  const { who } = useS(), [peek, setPeek] = useState<string | null>(null), [tab, setTab] = useState<'add' | 'on'>('add'), [q, setQ] = useState('');
  const [part, setPart] = useState<string | null>(null);                      // 'c:<category>', 'k:<kind>', 'rest', null: the list
  const [seen, setSeen] = useState<{ k: string; id: string } | null>(null);   // a hairstyle and the like shown, not picked
  const hover = useRef(0), top = useRef<HTMLDivElement>(null), asked = useRef(0);
  const catK = part?.startsWith('c:') ? part.slice(2) : '', kind = part?.startsWith('k:') ? d.look.kinds.find(x => x.k === part.slice(2)) : undefined;
  const go = (p: string | null) => { clearTimeout(hover.current); setPeek(null); setSeen(null); setPart(p); if (!p) setQ(''); if (p?.startsWith('c:')) sendEdit({ sg: 'dress-by', cat: p.slice(2), by: '' }); };
  const back = () => tab === 'on' ? setTab('add') : part ? go(null) : close();
  useEffect(() => { document.documentElement.classList.add('stx-on'); return () => { clearTimeout(hover.current); document.documentElement.classList.remove('stx-on'); }; }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); back(); } }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); });
  useEffect(() => { if (q === d.q || (part && !catK)) return; const h = setTimeout(() => pressSel('[data-w3e="q"]', q), 250); return () => clearTimeout(h); }, [q, d.q, part]);
  useEffect(() => { top.current?.scrollTo(0, 0); asked.current = 0; }, [part, tab, d.by, d.subs.find(s => s.on)?.k, d.q]);

  // drawn: the outfit, with the hairstyle and beard picked or in the save, and whatever is being looked at
  const model = (k: Kind) => { if (seen?.k === k.k) return seen.id; const x = k.list.find(y => k.pick ? y.id === k.pick : y.wears === k.id || y.id === k.id); return k.pick || k.k === 'style' || k.k === 'beard' ? x?.model : ''; };
  const ids = [...d.worn.filter(w => !w.off).map(w => w.id), ...d.look.kinds.map(model), seen?.k === 'rest' ? seen.id : ''].filter((x): x is string => !!x);
  const point = (id: string | null) => { clearTimeout(hover.current); hover.current = window.setTimeout(() => setPeek(id && !ids.includes(id) ? id : null), id ? 140 : 60); };
  const wear = (a: string, id: string) => { clearTimeout(hover.current); act(a, { id }); setPeek(null); };
  const bad = d.worn.filter(w => w.warn).length, lost = d.worn.filter(w => undrawn(who, w.id));
  const more = (e: React.UIEvent<HTMLDivElement>) => { const x = e.currentTarget; if (catK && d.more && asked.current !== d.tiles.length && x.scrollHeight - x.scrollTop - x.clientHeight < 600) { asked.current = d.tiles.length; act('w3e-more'); } };

  const row = (k: string, i: string, title: string, sub: string, n: string, pic?: string, changed?: boolean) => <li key={k}><button onClick={() => go(k)}>
    {pic ? <img className="dr-i" src={pic} alt="" /> : <span className="dr-i"><Icon n={i} /></span>}<span className="stx-sl"><span>{title}</span><small>{changed ? <i className="stu-dot" /> : null}<span className="dr-e">{sub}</span></small></span><span className="stu-n is-q">{n}</span><Icon n="chevron-right" /></button></li>;
  const search = <label className="stx-q" key="q"><Icon n="search" /><input type="search" value={q} onChange={e => { if (!part) go('c:all'); setQ(e.target.value); }} placeholder={t('Search clothes')} aria-label={t('Search clothes')} /></label>;
  const list = () => <>
    <ul className="stx-list">{d.cats.filter(c => c.k !== 'all').map(c => { const on = d.worn.filter(w => w.cat === c.k), n = c.n.replace(/\D/g, '');
      return row('c:' + c.k, c.i || 'shirt', c.t, c.k === 'npc' ? t('Forced: the game may not show them') : on.map(w => w.name).join(', ') || t('Nothing on'), n ? num(Number(n)) : c.n, c.pic, on.some(w => w.isNew)); })}</ul>
    <section><h3 className="stx-sec"><Icon n="scissors" />{t('Hair and face')}</h3><p className="stx-sub">{t('These go with every outfit, not only this one.')}</p>
      {d.look.why ? <p className="s">{d.look.why}</p> : null}
      <ul className="stx-list">{d.look.kinds.map(k => row('k:' + k.k, KINDS[k.k][1], t(KINDS[k.k][0]), k.pick ? k.list.find(x => x.id === k.pick)?.name || '' : k.now || t('Nothing on'), num(k.list.length), undefined, !!k.pick))}
        {d.look.rest.length ? row('rest', 'cube', t('Other 3D models'), t('To look at only'), num(d.look.rest.length)) : null}</ul></section>
  </>;
  const clothes = () => <>
    {d.own[0] && d.own[1] ? <div className="gc-filter dr-by">{([['', 'All', d.own[0] + d.own[1]], ['own', who === 'jason' ? 'Jason’s own' : 'Lucia’s own', d.own[0]], ['npc', 'Other characters', d.own[1]]] as [string, string, number][]).map(([k, l, n]) =>
      <button key={k} aria-pressed={d.by === k} onClick={() => sendEdit({ sg: 'dress-by', by: k })}>{t(l)} <small>{num(n)}</small></button>)}</div> : null}
    <div className="gc-filter"><button aria-pressed={d.fav} onClick={() => act('w3e-favs', { k: d.fav ? 'off' : 'on' })}><Icon n="heart" />{t('Favourites')}</button>
      {d.subs.map(s => <button key={s.k} aria-pressed={s.on} onClick={() => act('w3e-sub', { k: s.k })}>{s.t} <small>{s.n}</small></button>)}</div>
    <p className="s">{d.count}</p>
    {d.empty && !d.tiles.length ? <p className="s">{d.empty}</p> : null}
    <div className="stx-grid" onMouseLeave={() => point(null)}>{d.tiles.map(x => <div key={x.key} className={'stx-o dr-o' + (x.on ? ' is-sel' : '')} onMouseEnter={() => point(x.id)}>
      <button className="stx-pic" disabled={x.off} aria-pressed={x.on} aria-label={`${t(x.on ? 'Take it off' : 'Put it on')}: ${x.name}`} onFocus={() => point(x.id)} onBlur={() => point(null)} onClick={() => wear(x.act, x.id)}><Pic src={x.pic} i="shirt" /></button>
      {x.fav == null ? null : <button className={'dr-f' + (x.fav ? ' on' : '')} aria-pressed={x.fav} aria-label={`${t('Favourite')}: ${x.name}`} onClick={() => act('w3e-fav', { id: x.id })}><Icon n="heart" /></button>}
      <b>{x.name}</b><small className={x.warn ? 'stx-oth' : x.on ? 'is-on' : ''}>{x.warn || (x.on ? t('Worn') : x.cur || x.sub)}{x.id && undrawn(who, x.id) ? <i className="no3d"> · {t('Not drawn in 3D')}</i> : null}</small>
      {x.sw.length ? <span className="dr-s">{x.sw.map(s => <button key={s.id} className={(s.on ? 'on' : '') + (s.x ? ' x' : '')} style={{ background: s.c }} title={s.t} aria-label={s.t} aria-pressed={s.on} onMouseEnter={() => point(s.id)} onFocus={() => point(s.id)} onClick={() => wear(s.act, s.id)} />)}
        {x.all ? <button className="more" aria-label={t('Show all colours')} onClick={() => act('w3e-colours', { k: x.key })}>+</button> : null}</span> : null}</div>)}</div>
    {d.more ? <p className="mx-more-b"><button className="btn sec" onClick={() => act('w3e-more')}>{d.more}</button></p> : null}
  </>;
  // a hairstyle, colour, beard, brows, lashes or eyes: a click shows it, and picks it when the experimental options are on
  const looks = (k: Kind) => { const mine = (x: Kind['list'][0]) => x.wears === k.id || x.id === k.id;   // in the save: first
    const has = (x: Kind['list'][0]) => k.pick ? x.id === k.pick : x.wears === k.id || x.id === k.id;
    const pick = (x: Kind['list'][0]) => { setSeen(x.model ? { k: k.k, id: x.model } : null); if (d.look.exp) sendEdit({ sg: 'look-pick', kind: k.k, id: mine(x) ? '' : x.id }); };
    return <>
      <ExpGate on={d.look.exp} why={d.look.exp ? 'Not tested on a PS5 yet. Keep a backup of your save.' : 'Off: a click only shows it in 3D. Turn it on to put it in your save.'} />
      {k.why ? <p className="s">{k.why}</p> : null}
      {k.k === 'colour' || k.k === 'beardColour' || k.k === 'eyes' ? <p className="s">{t('The 3D view doesn’t show this colour.')}</p> : null}
      {k.pick ? <button className="chip dr-w" onClick={() => { setSeen(null); sendEdit({ sg: 'look-pick', kind: k.k, id: '' }); }}><Icon n="undo" />{t('Keep as it is')}: {k.now || t('Nothing on')}</button> : null}
      <div className="stx-grid">{[...k.list].sort((x, y) => +mine(y) - +mine(x)).map(x => <button key={x.id} className={'stx-o' + (seen?.k === k.k ? seen.id === x.model ? ' is-sel' : '' : has(x) ? ' is-sel' : '')} aria-pressed={has(x)} disabled={!x.model && !d.look.exp} onClick={() => pick(x)}>
        {x.model ? <span className="stx-pic dr-h"><Pic src={x.pic} i="scissors" /></span> : x.sw ? <span className="stx-sw" style={{ background: x.sw[1] ? `linear-gradient(135deg, ${x.sw[0]} 50%, ${x.sw[1]} 50%)` : x.sw[0] }} /> : null}
        <b>{x.name}</b><small className={has(x) && k.pick ? 'is-on' : ''}>{x.id === k.pick ? t('Picked') : mine(x) ? t('In your save') : x.src === 'story' ? t('Story') : x.src === 'npc' ? t('Other characters') : x.src === 'barber' ? t('Barber') : ''}</small></button>)}</div></>; };
  const rest = () => <><p className="s">{t('The game’s other models for this character. No save holds them as a choice, so they can’t be put in yours.')}</p>
    <div className="stx-grid">{d.look.rest.map(x => <button key={x.id} className={'stx-o' + (seen?.id === x.id ? ' is-sel' : '')} disabled={x.body} aria-pressed={seen?.id === x.id} onClick={() => setSeen(seen?.id === x.id ? null : { k: x.slot === 'hair' ? 'style' : x.slot === 'beard' ? 'beard' : 'rest', id: x.id })}>
      <span className="stx-pic dr-h"><Pic src={x.pic} i={x.body ? 'user' : 'scissors'} /></span><b>{x.name.replace(/^[a-z]+_s01_/, '').replace(/_/g, ' ')}</b><small>{x.body ? t('The body itself, already drawn') : x.id}</small></button>)}</div></>;
  const title = kind ? t(KINDS[kind.k][0]) : part === 'rest' ? t('Other 3D models') : catK ? (catK === 'all' ? t('Clothes') : d.cats.find(c => c.k === catK)?.t || '') : t('What do you want to change?');
  return <div className="stx" role="dialog" aria-modal="true" aria-label={t('3D fitting room')}>
    <header className="stx-top"><span className="stx-car"><small>{who === 'jason' ? 'Jason' : 'Lucia'}</small><b>{outfitName(cur)}</b></span>
      <button className="chip" disabled={!d.undo} onClick={() => act('oe-undo')}><Icon n="undo" />{t('Undo')}</button>
      <button className="btn pri sm" onClick={close}><Icon n="check" />{t('Done')}</button></header>
    <div className="stx-b"><div className="stx-3d"><Person3D who={who} ids={ids} peek={peek} cam={kind || part === 'rest' ? 'face' : LOOK[catK] || 'full'} label={outfitName(cur)} />
      {lost.length ? <p className="p3d-m">{t('Worn but not drawn here, for want of a 3D model: {0}.', lost.map(w => w.name).join(', '))}</p> : null}</div>
      <aside className="stx-p">
        <div className="stx-h">{part && tab === 'add' ? <button className="stx-bk" aria-label={t('Back to the list')} onClick={back}><Icon n="chevron-right" className="flip" /></button> : null}<h2>{tab === 'on' ? t('Worn') : title}</h2>
          <button className="chip dr-on" aria-pressed={tab === 'on'} onClick={() => setTab(tab === 'on' ? 'add' : 'on')}><Icon n="hanger" />{t('Worn')} {d.worn.length}{bad ? ' !' : ''}</button></div>
        {tab === 'on' ? <div className="stx-scroll" ref={top}><Mx nodes={parts.save || []} /><Mx nodes={parts.notes || []} />{d.worn.length ? <WornList list={d.worn} /> : <p className="s">{t('Nothing on yet.')}</p>}
          <div className="presets"><button className="chip" onClick={() => act('oe-restore')} disabled={!cur.edited}><Icon n="undo" />{t('As in the save')}</button><button className="chip" onClick={() => act('oe-clear')} disabled={!d.worn.length}><Icon n="trash" />{t('Take everything off')}</button></div>
          <Mx nodes={parts.adv || []} /></div>
        : <div className="stx-scroll" ref={top} onScroll={more}>
          {!part || catK ? search : null}
          {bad ? <button className="mx-call is-warn dr-w" onClick={() => setTab('on')}>{t('A piece worn can’t be saved in this outfit. See why.')}</button> : null}
          {kind ? looks(kind) : part === 'rest' ? rest() : catK ? clothes() : list()}
        </div>}
      </aside></div>
  </div>;
}
