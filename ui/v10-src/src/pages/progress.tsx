// Completion, Missions and Trophies. What a pick writes, what is safe and the 100% worked out after it are the classic
// sections' (app.js panelCompletion, panelTrophies); Missions is read only.
import { useState } from 'react';
import { t, num } from '../i18n';
import { useClassic, act, pressSel, Mx, Bar, SearchBox, Reading, Tone, type Node_ } from '../classic';
import { useSlotApi } from '../detail';
import { PageHead, Icon, Empty } from '../blocks/blocks';
import { StatList, type Stat, type Pick_ } from './stats';

const pc = (v?: number | null) => v == null ? '–' : (Math.round(v * 100) / 100).toLocaleString(document.documentElement.lang || undefined) + ' %';

interface Line { key: string; name: string; value: number; of: number | null; pct: number; weight: number; full: boolean; picked: boolean; exp: boolean; can: boolean; again: boolean; raise: boolean; why: string; held: string; bad: boolean; after: number | null }
interface Cat { key: string; title: string; blurb: string; open: number; lines: Line[] }
interface Comp { stats?: Record<string, Pick_>; exp?: boolean; busy?: boolean; after?: number | null; failed?: boolean; picks?: number; cats?: Cat[] }
const CAT_ICON: Record<string, string> = { story: 'flag', crime: 'wanted', collect: 'gem', acts: 'bike', disc: 'eye' };

export function Completion() {
  const v = useClassic<Comp>('completion', { more: '.cp3-exp, .cp3-folds > *' }), d = useSlotApi<{ checklist?: { overall?: { stored?: number; computed?: number } } }>('/api/completion');
  const [open, setOpen] = useState(''), figures = (useSlotApi<{ featured?: Stat[] }>('/api/slot')?.featured || []).filter(f => f.category === 'progress');
  const lead = t('The game’s own 100% checklist for this save. Complete everything safe at once, or one part at a time, and see the new figure before you save.');
  const S = v?.state;
  if (!d || !v || v.loading) return <><PageHead id="completion" lead={lead} /><Reading /></>;
  if (!S?.cats) return <><PageHead id="completion" lead={lead} /><Empty icon="sign-caution" title={t('This part of the save can’t be read yet.')} /></>;
  const now = d.checklist?.overall?.stored ?? d.checklist?.overall?.computed ?? 0, left = S.cats.reduce((a, c) => a + c.open, 0);
  const amount = (l: Line) => l.of == null ? pc(l.value) : `${l.of >= 1000 ? '$' : ''}${num(l.value)} / ${l.of >= 1000 ? '$' : ''}${num(l.of)}`;
  return <>
    <PageHead id="completion" lead={lead} />
    <section className="card pg-hero">
      <div className="pg-n"><div><small>{t('100% completion now')}</small><b>{pc(now)}</b></div>
        {S.picks || S.after != null ? <><Icon n="arrow-right" /><div className="to"><small>{t('After your picks')}</small><b>{S.busy ? '…' : pc(S.after)}</b></div></> : null}</div>
      <Bar now={now} after={S.after} />
      <div className="pg-act"><button className="btn pri" disabled={!left} onClick={() => act('pick-all')}><Icon n="check-circle" />{t(S.exp ? 'Complete everything, experiments included' : 'Complete everything safe')}</button>
        {S.picks ? <button className="btn sec" onClick={() => act('pick-none')}>{t('Clear picks')}</button> : null}
        <label className="chip sw"><input type="checkbox" role="switch" checked={!!S.exp} onChange={e => pressSel('#comp-exp', e.target.checked)} />{t('Experimental')}</label></div>
      <p className="s">{t(S.exp ? 'Experiments are on, so this picks them too.' : 'Safe means tested on a PS5.')} {t('Completion items don’t move the story ahead or skip missions. Your story progress stays where it is.')}</p>
      {S.failed ? <p className="mx-call is-danger">{t('These picks can’t be saved together. Clear them and pick again.')}</p> : null}
    </section>
    <div className="pg-cats">{S.cats.filter(c => c.lines.length).map(c => {
      const done = c.lines.filter(l => l.full).length, picked = c.lines.filter(l => l.picked).length, w = c.lines.reduce((a, l) => a + l.weight, 0) || 1;
      const avg = (f: (l: Line) => number) => c.lines.reduce((a, l) => a + l.weight * f(l), 0) / w, isOpen = open === c.key;
      return <section key={c.key} className={'card pg-cat' + (isOpen ? ' open' : '') + (picked ? ' changed' : '')}>
        <div className="mc-h"><span className="ic"><Icon n={CAT_ICON[c.key] || 'checklist'} /></span><div><b>{t(c.title)}</b><small>{num(done)} / {num(c.lines.length)}{picked ? ` · +${picked}` : ''}</small></div></div>
        <Bar now={avg(l => l.pct)} after={avg(l => l.after ?? l.pct)} />
        <div className="pg-act">{c.open ? <button className="btn pri sm" onClick={() => act('cp3-cat', { cat: c.key, value: 'on' })}>{t('Complete')} · {c.open}</button> : null}
          {picked ? <button className="btn sec sm" onClick={() => act('cp3-cat', { cat: c.key, value: 'off' })}><Icon n="undo" />{t('Undo')}</button> : c.open ? null : done === c.lines.length ? <Tone tone="ok">{t('All done')}</Tone> : <small>{t('Nothing here is safe to set from the save.')}</small>}
          <button className="chip" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : c.key)}>{t(isOpen ? 'Close' : 'See each line')}<Icon n={isOpen ? 'x' : 'chevron-down'} /></button></div>
        {isOpen ? <div className="pg-lines">{c.lines.map(l => <div key={l.key} className={'pg-l' + (l.picked ? ' changed' : '')}>
          <div><b>{t(l.name)}</b>{l.exp ? <Tone tone="warn">{t('Experimental')}</Tone> : null}{l.bad ? <Tone tone="danger">{t('Set without its items')}</Tone> : null}
            <small>{amount(l)} · {t('Worth {0}%', l.weight)}</small><Bar now={l.pct} after={l.after} />{!l.full && (l.held || l.why) ? <p className="s">{l.held || l.why}</p> : null}</div>
          {l.full && l.raise ? <button className="chip" aria-pressed={l.picked} onClick={() => act('line-pick', { line: l.key })}>{t(l.picked ? 'Picked' : 'Raise to gold')}</button>
            : l.full && l.again ? <button className="chip" aria-pressed={l.picked} title={t('This version of Save Garage writes more for this line.')} onClick={() => act(l.picked ? 'line-pick' : 'line-again', { line: l.key })}>{t(l.picked ? 'Picked' : 'Apply again')}</button>
            : l.full ? <Icon n="check-circle" className="ok" /> : l.can ? <button className="chip" aria-pressed={l.picked} onClick={() => act('line-pick', { line: l.key })}>{t(l.picked ? 'Picked' : l.exp ? 'Try it' : 'Complete')}</button> : <Icon n="lock" />}</div>)}</div> : null}
      </section>;
    })}</div>
    {figures.length ? <><h2 className="who-h">{t('The figures shown in the game')}</h2>
      <p className="s">{t('What the game’s stats screen displays. The game may work these out again, so complete the lines above rather than typing a figure.')}</p>
      <StatList list={figures} picks={S.stats || {}} /></> : null}
    <h2 className="who-h">{t('More you can do')}</h2>
    <div className="mx-stack"><Mx nodes={(v.parts.more || []) as Node_[]} /></div>
  </>;
}

interface Mission { id: string; title: string; chapter: number; order: number; optional: boolean; done: boolean; parts: number; partsDone: number; bestTime?: number; bio?: string }
interface Missions_ { known?: boolean; percent?: number; percentFromRecords?: number; chapter?: number; upNext?: string; chapters?: { n: number; done: number; of: number; optionalDone: number; optionalOf: number }[]; missions?: Mission[]; failed?: string }
const time = (ms: number) => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
export function Missions() {
  const v = useClassic<{ base?: string; art?: Record<string, { file: string; sm: string }>; pics?: Record<string, string> }>('missions'), d = useSlotApi<Missions_>('/api/missions');
  const [ch, setCh] = useState(0), [f, setF] = useState<'all' | 'done' | 'left'>('all'), [q, setQ] = useState(''), [spoil, setSpoil] = useState(false), [bio, setBio] = useState('');
  const lead = t('Each chapter of the story, the missions this save has done and what comes next. Nothing here changes your save.');
  if (!d) return <><PageHead id="missions" lead={lead} /><Reading /></>;
  if (!d.missions || !d.chapters) return <><PageHead id="missions" lead={lead} /><Empty icon="sign-caution" title={t('This part of the save can’t be read yet.')} /></>;
  const A = v?.state, pic = (x?: string) => x && A?.base ? new URL(x, A.base).href : undefined, hide = (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.display = 'none'; };
  const next = d.known ? d.missions.find(m => m.id === d.upNext && !m.optional) : undefined, sel = ch || next?.chapter || d.chapter || 1;
  const story = d.missions.filter(m => !m.optional), pct = d.percent ?? d.percentFromRecords, C = d.chapters.find(c => c.n === sel)!, of = d.missions.filter(m => m.chapter === sel);
  const words = q.trim().toLowerCase(), list = (words ? d.missions : of).filter(m => (f === 'all' || (f === 'done') === m.done) && m.title.toLowerCase().includes(words));
  return <>
    <PageHead id="missions" lead={lead} />
    <section className="card ms2-hero">{pic(A?.art?.[next?.chapter || sel]?.file) ? <img src={pic(A?.art?.[next?.chapter || sel]?.file)} alt="" onError={hide} /> : null}
      <div><small>{t('Chapter {0}', next?.chapter || sel)}</small><h3>{next ? <>{t('Up next:')} {next.title}</> : t(d.known ? 'Story finished' : 'Missions')}</h3>
        <p>{num(story.filter(m => m.done).length)} / {num(story.length)} {t('in the whole story')}{pct != null ? ` · ${pc(pct)}` : ''}</p><Bar now={pct ?? 0} /></div></section>
    {d.known ? null : <p className="mx-call is-warn">{t('This save’s mission records can’t be read, so no mission is marked done.')}</p>}
    <div className="ms2-road" role="tablist" aria-label={t('Chapters')}>{d.chapters.map(c => <button key={c.n} role="tab" aria-selected={c.n === sel} className="card" onClick={() => { setCh(c.n); setQ(''); }}>
      {pic(A?.art?.[c.n]?.sm) ? <img src={pic(A?.art?.[c.n]?.sm)} alt="" loading="lazy" onError={hide} /> : null}<b>{t('Chapter {0}', c.n)}</b><small>{c.done} / {c.of}{c.done >= c.of ? <Icon n="check-circle" className="ok" /> : null}</small><Bar now={c.of ? c.done / c.of * 100 : 0} /></button>)}</div>
    <SearchBox value={q} onChange={setQ} label={t('Find a mission')} count={num(list.length)} />
    <div className="gc-filter">{([['all', 'All'], ['done', 'Done'], ['left', 'Not played yet']] as const).map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{t(l)}</button>)}
      <button aria-pressed={spoil} onClick={() => setSpoil(!spoil)}><Icon n={spoil ? 'eye' : 'eyeoff'} />{t('Show what happens in missions not played yet')}</button></div>
    {words ? null : <p className="s">{t('Chapter {0}', C.n)} · {C.done} / {C.of}{C.optionalOf ? ` · ${t('Side missions')} ${C.optionalDone} / ${C.optionalOf}` : ''}</p>}
    {list.length ? <div className="ms2-grid">{list.map(m => {
      const isNext = m.id === d.upNext && !m.optional, tell = m.bio && (m.done || spoil), long = (m.bio || '').length > 130;
      return <article key={m.id} className={'card ms2' + (m.done ? ' done' : isNext ? ' next' : ' left')}><div className="ms2-p"><span>{String(m.order).padStart(2, '0')}</span>{pic(A?.pics?.[m.id]) ? <img src={pic(A?.pics?.[m.id])} alt="" loading="lazy" onError={hide} /> : null}
        <em>{m.done ? <><Icon n="check" />{t('Done')}</> : isNext ? <><Icon n="flag" />{t('Up next')}</> : <><Icon n="lock" />{t('Not played yet')}</>}</em></div>
        <div className="ms2-b"><b>{m.title}</b><small>{[m.optional ? t('Side mission') : '', m.parts > 1 && !m.done && m.partsDone ? `${m.partsDone} / ${m.parts}` : '', m.bestTime ? `${t('Best time')} ${time(m.bestTime)}` : ''].filter(Boolean).join(' · ')}</small>
          {tell ? <p className={bio === m.id ? 'open' : ''}>{m.bio}</p> : null}{tell && long ? <button className="lnk" onClick={() => setBio(bio === m.id ? '' : m.id)}>{t(bio === m.id ? 'Less' : 'More')}</button> : null}</div></article>;
    })}</div> : <Empty icon="search" title={t('No mission here matches that search.')} />}
    <p className="s">{t('Mission images and some descriptions:')} <a className="mx-a" href="https://www.gtabase.com/gta-6/missions/" target="_blank" rel="noopener noreferrer">GTABase.com</a></p>
  </>;
}

interface Trophy { id: string; name: string; grade: string; hidden: boolean; req: string; settable: boolean; reason: string; state: string | null; detail: { value?: number; of?: number; unit?: string } | null; tested: boolean }
interface TrState { picked?: string[]; ready?: string[]; why?: Record<string, [string, string]>; awards?: boolean }
const GRADE: Record<string, string> = { platinum: 'Platinum', gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
export function Trophies() {
  const v = useClassic<TrState>('trophies'), d = useSlotApi<{ trophies?: Trophy[]; awards?: { done: number; of: number; problem?: string | null } }>('/api/trophies');
  const [f, setF] = useState<'set' | 'not'>('set'), S = v?.state;
  const lead = t('Every GTA VI story trophy, and the save progress behind it.');
  if (!d || !v || v.loading || !S?.ready) return <><PageHead id="trophies" lead={lead} />{v && !v.loading && d?.trophies === undefined && d ? <Empty icon="sign-caution" title={t('This part of the save can’t be read yet.')} /> : <Reading />}</>;
  const all = d.trophies || [], can = all.filter(x => x.settable), picked = new Set(S.picked), ready = new Set(S.ready), done = can.filter(x => x.state === 'done').length;
  const todo = can.filter(x => x.state !== 'done' && ready.has(x.id) && !picked.has(x.id)).length, plus = can.filter(x => x.state !== 'done' && picked.has(x.id)).length;
  const A = d.awards, not = all.filter(x => !x.settable), kinds = Object.keys(S.why || {}).filter(k => not.some(x => x.reason === k));
  const prog = (x: Trophy) => { const e = x.detail; return e?.value != null && e.of ? { p: e.value / e.of * 100, s: `${e.unit === 'dollars' ? '$' : ''}${num(e.value)} / ${num(e.of)}` } : null; };
  const row = (x: Trophy) => { const p = prog(x), on = picked.has(x.id) && x.state !== 'done'; return <div key={x.id} className={'pg-l tr' + (on ? ' changed' : '')}>
    <span className={'tr-g is-' + x.grade} title={t(GRADE[x.grade] || '')}><Icon n="trophy" /></span>
    <div><b>{x.name}</b><small>{x.req}{x.settable && x.state !== 'done' && p ? ` · ${p.s}` : ''}</small>{x.settable && x.state !== 'done' ? <Bar now={p?.p ?? 0} after={on ? 100 : null} /> : null}{x.settable && !x.tested && x.state !== 'done' ? <Tone tone="warn">{t('Not tested on a PS5 yet')}</Tone> : null}</div>
    {!x.settable ? null : x.state === 'done' ? <Icon n="check-circle" className="ok" /> : ready.has(x.id) || on ? <button className="chip" aria-pressed={on} onClick={() => act('trophy-set', { id: x.id })}>{on ? <><Icon n="undo" />{t('Undo')}</> : t('Set done')}</button> : <Icon n="lock" />}</div>; };
  return <>
    <PageHead id="trophies" lead={lead} />
    <section className="card pg-hero"><div className="pg-n"><div><small>{t('Trophies you can set, done in this save')}</small><b>{done} / {can.length}</b></div>{plus ? <><Icon n="arrow-right" /><div className="to"><small>{t('After your picks')}</small><b>{done + plus} / {can.length}</b></div></> : null}</div>
      <Bar now={done / (can.length || 1) * 100} after={(done + plus) / (can.length || 1) * 100} />
      <div className="pg-act"><button className="btn pri" disabled={!todo} onClick={() => act('trophy-set-all')}><Icon n="trophy" />{t(todo ? 'Set all that can be done' : 'Nothing left to set here')}</button></div>
      <p className="s">{t('This sets the progress in your save. The game decides the trophy when you next play.')}</p></section>
    <p className="mx-call is-warn">{t('Trophy sites such as PSNProfiles can flag a trophy list that used a save editor, even when the game itself awarded the trophy.')}</p>
    <div className="gc-filter"><button aria-pressed={f === 'set'} onClick={() => setF('set')}><Icon n="trophy" />{t('Trophies you can set here')} <small>{can.length}</small></button>
      <button aria-pressed={f === 'not'} onClick={() => setF('not')}><Icon n="lock" />{t('Trophies you can’t set here')} <small>{not.length}</small></button></div>
    {f === 'set' ? <><div className="card pg-lines">{can.map(row)}</div>
      {A && !A.problem && A.done != null ? <section className="card pg-hero"><div className="mc-h"><span className="ic"><Icon n="trophy" /></span><div><b>{t('Profile awards')} <Tone tone="warn">{t('Experimental')}</Tone></b><small>{A.done} / {A.of} · {t('Nobody has tested whether the game then awards trophies.')}</small></div></div>
        <Bar now={A.done / A.of * 100} after={S.awards ? 100 : null} />
        {A.done >= A.of ? null : <div className="pg-act"><button className="btn sec sm" onClick={() => act(S.awards ? 'awards-undo' : 'awards-add')}>{S.awards ? <><Icon n="undo" />{t('Undo')}</> : t('Set all {0} awards', A.of)}</button></div>}</section> : null}</>
      : kinds.map(k => <section className="card pg-lines" key={k}><p className="mx-call">{S.why![k][0]}{S.why![k][1] ? <><br /><b>{t('How to get it:')}</b> {S.why![k][1]}</> : null}</p>{not.filter(x => x.reason === k).map(row)}</section>)}
  </>;
}
