// Body sliders, Another character and the Wardrobe. What can be worn, bought or picked, and every edit, is the classic
// sections' (app.js panelBodySliders, panelNpcSwap, panelWardrobe); the 3D views are theirs too, shown in place.
import { useEffect, useState } from 'react';
import { useS } from '../store';
import { t, num } from '../i18n';
import { useClassic, act, press, pressSel, Mx, SearchBox, Reading, Tone, Long, type Node_ } from '../classic';
import { PageHead, Icon, Empty } from '../blocks/blocks';
import { Person3D } from './person3d';
import { Dressing, ExpGate, type Dress } from './dress';


interface Slider { id: string; g: string; t: string; help: string; v: number; max: number; off: boolean; out: string; note: string; on: boolean; can: boolean; amts: string[]; name?: string; nums?: unknown[]; unset?: boolean }
export function Body() {
  const { who } = useS(), v = useClassic<{ exp?: boolean; sliders?: Slider[] }>('body', { problem: '.bs-view > .callout, .bs-view > .cl-problem', code: '.bs-code', foot: '.cl-sl-foot, .cl-sl-acts' });
  const [g, setG] = useState(''), [live, setLive] = useState<{ id: string; v: number } | null>(null), S = v?.state, lead = t('Change Lucia’s or Jason’s body with the game’s own controls: weight and muscle for each part of the body, chest, butt and hips.');
  if (!v || v.loading) return <><PageHead id="body" lead={lead} /><Reading /></>;
  const list = S?.sliders || [], groups = [...new Set(list.map(x => x.g))], cur = groups.includes(g) ? g : groups[0];
  // each slider's amount as the 3D body reads it; one the save has no value for stays the body's own
  const shape: Record<string, number> = {};
  for (const x of list) { const n = x.nums?.[live?.id === x.id ? live.v : x.v]; if (x.name && typeof n === 'number' && (!x.unset || live?.id === x.id)) shape[x.name] = n; }
  return <>
    <PageHead id="body" lead={lead} />
    <ExpGate on={S?.exp} why="The game may not show the change, or may show it broken. Keep a backup of your save." />
    {v.parts.problem?.length ? <Mx nodes={v.parts.problem} /> : null}
    {list.length ? <>
      <div className="presets"><button className="chip" disabled={!list.some(x => x.on)} onClick={() => act('cl-sl-reset', { who })}><Icon n="undo" />{t('Put it back as before')}</button></div>
      <div className="p3-w"><div className="p3-two"><div className="p3-l"><Person3D who={who} shape={shape} still /><p className="s">{t('An approximate view: the game’s own result can differ a little.')}</p></div><div>
      <div className="gc-filter">{groups.map(x => <button key={x} aria-pressed={x === cur} onClick={() => setG(x)}>{x} {list.some(y => y.g === x && y.on) ? <small>●</small> : null}</button>)}</div>
      <div className={'card cc-list is-' + who}>{list.filter(x => x.g === cur).map(x => <SliderRow key={x.id} x={x} who={who} onLive={v => setLive(v == null ? null : { id: x.id, v })} />)}</div></div></div></div>
      <section className="card mx-card"><Mx nodes={v.parts.code || []} /></section></> : null}
  </>;
}
function SliderRow({ x, who, onLive }: { x: Slider; who: string; onLive: (v: number | null) => void }) {
  const [drag, setDrag] = useState<number | null>(null), v = drag ?? x.v;
  const set = (n: number) => pressSel(`[data-cl-slider="${x.id}"][data-who="${who}"]`, n), done = () => { if (drag !== null) { if (drag !== x.v) set(drag); setDrag(null); onLive(null); } };
  return <div className={'cc bs-r' + (x.on ? ' changed' : '')} role="group" aria-label={x.t}><div className="cc-h"><b title={x.help}>{x.t}</b></div>
    <input type="range" className="cc-bar" min={0} max={x.max} step={1} value={v} disabled={x.off} aria-label={x.t} style={{ '--p': (x.max ? v / x.max * 100 : 0) + '%' } as React.CSSProperties} onChange={e => { setDrag(Number(e.target.value)); onLive(Number(e.target.value)); }} onPointerUp={done} onKeyUp={done} onBlur={done} />
    <div className="cc-s"><button className="cc-b" aria-label="-" disabled={x.off || v <= 0} onClick={() => set(v - 1)}><Icon n="minus" /></button><b className="bs-v">{drag !== null ? x.amts[drag] ?? drag : x.out}</b>
      <button className="cc-b" aria-label="+" disabled={x.off || v >= x.max} onClick={() => set(v + 1)}><Icon n="plus" /></button></div>
    {x.on && x.can ? <button className="cc-undo" title={t('Undo')} aria-label={t('Undo')} onClick={() => act('cl-sl-x', { who, id: x.id })}><Icon n="undo" /></button> : <span className="cc-undo" />}</div>;
}

interface Look { id: string; name: string; g: string; st: string; face: string; from: string; note: string; miss: string[] }
const LG: [string, string][] = [['', 'All'], ['proven', 'Proven on console'], ['players', 'Confirmed by players'], ['story', 'Story characters'], ['people', 'Other people'], ['added', 'Added this session']];
export function NpcSwap() {
  const { who } = useS(), v = useClassic<{ exp?: boolean; pick?: string | null; now?: string; looks?: Look[] }>('npcswap', { back: '.ns-pick .cl-back, .ns-pick .cl-pierce', problem: '.ns-page > .callout.warn, .ns-page > .cl-problem', parts: '.ns-pick .cl-parts', more: '.ns-hash, .ns-addc, #ns-adv' });
  const [f, setF] = useState(''), [q, setQ] = useState(''), [max, setMax] = useState(60), [see, setSee] = useState<string | null>(null), S = v?.state;
  const lead = t('Play as another character: give Lucia or Jason the face, hair and body of Mandy, Vicki or one of the game’s other people. Nothing changes in your save until you save your edits.');
  if (!v || v.loading) return <><PageHead id="npcswap" lead={lead} /><Reading /></>;
  const all = S?.looks || [], w = q.trim().toLowerCase(), list = all.filter(x => (!f || x.g === f) && x.name.toLowerCase().includes(w)).sort((a, b) => Number(b.id === S?.pick) - Number(a.id === S?.pick));
  const shown = see ?? (S?.pick || undefined), seen = all.find(x => x.id === shown);
  return <>
    <PageHead id="npcswap" lead={lead} />
    <ExpGate on={S?.exp} why="The game may not show the new look, or may show it broken (no face, or the wrong skin). Keep a backup of your save." />
    <Mx nodes={v.parts.problem || []} /><Mx nodes={v.parts.back || []} />
    <div className="p3-w"><div className="p3-two"><div className="p3-l"><Person3D key={who} who={who} npc={shown} label={seen?.name} />
      <div className="card np-now"><div><small>{t(see && see !== S?.pick ? 'Trying' : S?.pick ? 'Picked' : 'In your save')}</small><b>{seen?.name || (who === 'jason' ? 'Jason' : 'Lucia')}</b></div>
        {see != null ? <button className="chip" onClick={() => setSee(null)}><Icon n="x" />{t('Cancel')}</button> : null}
        {seen && seen.id !== S?.pick ? <button className={'btn sm ' + (S?.exp ? 'pri' : 'sec')} disabled={!S?.exp} onClick={() => { act('ns-use', { who, id: seen.id }); setSee(null); }}>{t('Select')}</button>
          : seen && S?.pick ? <button className="chip" onClick={() => act('ns-unpick', { who, id: seen.id })}>{t('Remove pick')}</button> : null}</div>
      <p className="s">{t('Click a character to see them in 3D with the clothes worn now. Nothing changes until you press Select.')}</p></div><div>
    <SearchBox value={q} onChange={setQ} label={t('Search characters, like “Nicole” or “police”')} count={num(list.length)} />
    <div className="gc-filter">{LG.filter(([k]) => !k || all.some(x => x.g === k)).map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{t(l)} <small>{k ? all.filter(x => x.g === k).length : all.length}</small></button>)}</div>
    {list.length ? <div className="np-grid">{list.slice(0, max).map(x => { const on = x.id === S?.pick; return <article key={x.id} className={'card np' + (on ? ' changed' : '') + (x.id === shown ? ' is-see' : '')}>
      <button className="np-f" aria-pressed={x.id === shown} title={t('See in 3D')} aria-label={`${t('See in 3D')}: ${x.name}`} onClick={() => setSee(x.id)}>{x.face ? <img src={x.face} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : null}<Icon n="user" /></button>
      <b>{x.name}</b><small>{x.from}</small><Tone tone={x.st === 'untested' ? 'warn' : 'ok'}>{t(x.st === 'proven' ? 'Proven on PS5/Xbox' : x.st === 'players' ? 'Confirmed by players' : 'Not tested on a PS5 yet')}</Tone>
      {x.id === S?.now ? <Tone>{t('Look now')}</Tone> : null}{[...x.miss, x.note].filter(Boolean).map(m => <Long key={m}>{m}</Long>)}
      <button className={on ? 'chip' : 'btn sm ' + (S?.exp ? 'pri' : 'sec')} disabled={!on && !S?.exp} onClick={() => act(on ? 'ns-unpick' : 'ns-use', { who, id: x.id })}>{on ? <><Icon n="undo" />{t('Remove pick')}</> : t('Select')}</button></article>; })}</div>
      : <Empty icon="search" title={t('No character matches that search.')} />}
    {list.length > max ? <p className="mx-more-b"><button className="btn sec" onClick={() => setMax(max + 60)}>{t('Show more ({0} left)', num(list.length - max))}</button></p> : null}
    </div></div></div>
    {S?.pick ? <Mx nodes={v.parts.parts || []} /> : null}
    <div className="mx-stack"><Mx nodes={v.parts.more || []} /></div>
  </>;
}

// the rest of the wardrobe, a card each under the outfits: [the classic part, its name, what is in it, icon]
const SUBS: [string, string, string, string][] = [
  ['outfits', 'Ready-made outfits', 'Whole outfits from the game and the story, to put in a free outfit.', 'hanger'],
  ['clothing', 'Own more clothes', 'Add clothes, tattoos, makeup, piercings and phone cases to what the character owns.', 'shirt'],
  ['barber', 'Barber & salon', 'Hair, beard, eyes and whole looks, with every note.', 'scissors'],
  ['weapons', 'Guns and gear', 'Guns and their parts.', 'gun'],
  ['tools', 'Advanced tools', 'Add by code, story hairstyles, glitches and repairs.', 'wrench']];
let opened = false;                                                 // the outfits first, once per visit of the page
export function Wardrobe() {
  const st = useS(), sub = (st.VW?.tab === 'wardrobe' && (st.VW.state as { sub?: string }).sub) || 'editor', editor = sub === 'editor';
  const v = useClassic<{ sub?: string; exp?: boolean; dress?: Dress | null }>('wardrobe', editor ? { problem: '#panel > .callout, .wd-fixinv, .oe-head ~ .callout.danger', import: '.osh-wrap', notes: '.w3e > .w3e-note', save: '.w3e-save-bad, .w3e-save-txt .wd3-problem', nd: '.nd-card', adv: '.w3e-adv' }
    : { cats: '.wd-cats', main: '#wd-stage > :not(.wd-layout):not(.wd3-legend), #wd-main', warn: '#wd3-sum-warn', sum: '#wd-sum', problem: '#panel > .callout, .wd-fixinv' });
  const S = v?.state, lead = t('Pick an outfit and change it in 3D. Nothing changes in your save until you save your edits.');
  const ready = !!v && !v.loading;
  useEffect(() => { if (ready && !opened) { opened = true; if (!editor) act('wd-sub', { sub: 'editor' }); } }, [ready]);
  if (!v || v.loading) return <><PageHead id="wardrobe" lead={lead} /><Reading /></>;
  const pick = (k: string) => { act('wd-sub', { sub: k }); document.getElementById('view')?.scrollTo(0, 0); }, now = SUBS.find(x => x[0] === sub);
  const exp = <ExpGate on={S?.exp} why="Shows extra options that haven’t been tested on a PS5 yet." />;
  if (editor) return <>
    <PageHead id="wardrobe" lead={lead} />
    <Mx nodes={v.parts.problem || []} /><Dressing key={st.who} d={S?.dress} parts={v.parts} />
    <h2 className="who-h wo-h">{t('The rest of the wardrobe')}</h2>
    <div className="wo-more">{SUBS.map(([k, l, w, i]) => <button key={k} className="card" onClick={() => pick(k)}><Icon n={i} /><span><b>{t(l)}</b><small>{t(w)}</small></span><Icon n="chevron-right" /></button>)}</div>
    {v.parts.nd?.length ? <div className="mx-stack"><Mx nodes={v.parts.nd} /></div> : null}
    {exp}
  </>;
  return <>
    <PageHead id="wardrobe" lead={now ? t(now[2]) : lead} />
    <div className="wo-back"><button className="chip" onClick={() => pick('editor')}><Icon n="chevron-right" className="flip" />{t('Back to the outfits')}</button><b>{t(now?.[1] || '')}</b></div>
    {exp}
    <Mx nodes={v.parts.problem || []} /><Mx nodes={v.parts.warn || []} />
    {sub === 'clothing' ? <div className="gc-filter wd-c">{flat(v.parts.cats || []).filter(n => n.k === 'btn').map(n => <button key={n.r} aria-pressed={!!n.on} onClick={() => press(n.r!)}>{n.i ? <Icon n={n.i} /> : null}{n.t} {n.sub ? <small>{n.sub}</small> : null}</button>)}</div> : null}
    <div className="mx-stack wd-m"><Mx nodes={v.parts.main || []} /></div>
    {v.parts.sum?.length ? <><h2 className="who-h">{t('Space in this save')}</h2><section className="card mx-card"><Mx nodes={v.parts.sum} /></section></> : null}
  </>;
}
const flat = (ns: Node_[]): Node_[] => ns.flatMap(n => [n, ...flat(n.c || [])]);
