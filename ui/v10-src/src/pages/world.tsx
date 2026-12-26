// Lucia and Jason, the world, Teleport and Fix a problem. Their fields and the notes that go with them are the classic
// sections' own (app.js panelWorld, panelTeleport, panelFix), drawn here (classic.tsx).
import { useState } from 'react';
import { useS } from '../store';
import { t, num } from '../i18n';
import { useClassic, Mx, FrameSlot, SearchBox, Reading, type Node_ } from '../classic';
import { act, pressSel } from '../classic';
import { PageHead, Icon, Empty } from '../blocks/blocks';
import { go } from './pages';

// one character: skills and bars, health and armour, how close the two are
export function Skills() {
  const { who } = useS(), lead = t('Strength, focus, weight, health and armour of the one you picked, their criminal profile, and how close the two are.');
  const v = useClassic('world', { max: `#who-${who} .pp3-char-head`, char: `#who-${who} .pp3-field`, hp: '[aria-labelledby="pp3-hp-h"] .pp3-field', rel: '[aria-labelledby="pp3-rel-h"] .pp3-field', problem: '#panel > .callout' });
  if (!v || v.loading) return <><PageHead id="skills" lead={lead} /><Reading /></>;
  const p = v.parts, sec = (title: string, nodes?: Node_[]) => nodes?.length ? <><h2 className="who-h">{title}</h2><div className="mx-grid"><Mx nodes={nodes} /></div></> : null;
  return <>
    <PageHead id="skills" lead={lead} /><Mx nodes={p.problem || []} />
    <div className="presets"><Mx nodes={flat(p.max || []).filter(n => n.k === 'btn')} /></div>
    {sec(t('Skills and body'), p.char)}{sec(t('Health and armour'), p.hp)}{sec(t('Jason and Lucia'), p.rel)}
  </>;
}

// the world itself: the time, the map, the radio and the phone
export function World() {
  const lead = t('The game world, the same for both: the time of day, what the map shows, the radio and the phone.');
  const v = useClassic('world', { map: '[aria-labelledby="pp3-map-h"] .pp3-field', radio: '[aria-labelledby="pp3-radio-h"] .pp3-field', rest: '.pp3-world > section:not(.pp3-duo):not([aria-labelledby="pp3-hp-h"]):not([aria-labelledby="pp3-rel-h"]):not([aria-labelledby="pp3-map-h"]):not([aria-labelledby="pp3-radio-h"])', problem: '#panel > .callout' });
  if (!v || v.loading) return <><PageHead id="world" lead={lead} /><Reading /></>;
  const p = v.parts, sec = (title: string, nodes?: Node_[]) => nodes?.length ? <><h2 className="who-h">{title}</h2><div className="mx-grid"><Mx nodes={nodes} /></div></> : null;
  return <>
    <PageHead id="world" lead={lead} /><Mx nodes={p.problem || []} />
    {sec(t('Time of day and the map'), p.map)}{sec(t('Radio and phone'), p.radio)}<Mx nodes={p.rest || []} />
  </>;
}

export function Teleport() {
  const v = useClassic<{ teleport?: { spot?: string } | null; level?: string; map?: string }>('teleport', { read: '#tp-read', spots: '#tp-list', custom: '.tp-custom', risk: '.tp-page > .st3-trap', problem: '.tp-page > .callout' }, 'map');
  const [q, setQ] = useState(''), lead = t('Tap the map where you want to be. The save loads in there.');
  if (!v || v.loading) return <><PageHead id="teleport" lead={lead} /><Reading /></>;
  if (v.parts.problem?.length) return <><PageHead id="teleport" lead={lead} /><Mx nodes={v.parts.problem} /></>;
  const words = q.trim().toLowerCase(), all = flat(v.parts.spots || []).filter(n => n.k === 'btn'), list = all.filter(n => `${n.t} ${n.sub || ''}`.toLowerCase().includes(words));
  return <>
    <PageHead id="teleport" lead={lead} />
    {v.state.map === 'failed' ? <p className="mx-call is-warn">{t('The map couldn’t be loaded. The named spots and the custom position below still work.')}</p>
      : <FrameSlot height="clamp(380px, 62vh, 680px)" label={t('Map')} />}
    <div className="gc-filter tp-lv" role="group" aria-label={t('Which floor')}>{([['street', 'Street level'], ['lowest', 'Lowest level'], ['upper', 'Upper floor or roof']] as const).map(([k, l]) =>
      <button key={k} aria-pressed={v.state.level === k} onClick={() => pressSel(`[data-tp-level][value="${k}"]`, true)}>{t(l)}</button>)}</div>
    <div className="mx-grid"><section className="card mx-card"><Mx nodes={v.parts.read || []} /></section>
      <section className="card mx-card"><h2 className="mx-h">{t('Named spots')}</h2><SearchBox value={q} onChange={setQ} label={t('Search the named spots')} count={num(list.length)} />
        <div className="tp-l"><Mx nodes={list} /></div></section></div>
    <div className="mx-stack"><Mx nodes={v.parts.risk || []} /><Mx nodes={v.parts.custom || []} /></div>
  </>;
}
const flat = (ns: Node_[]): Node_[] => ns.flatMap(n => [n, ...flat(n.c || [])]);

interface Fix_ { i: number; t: string; line: string; net: boolean; tab: string; wd: string; help: { t: string; c: Node_ | null } | null }
export function Fix() {
  const v = useClassic<{ fixes?: Fix_[] }>('fix'), [q, setQ] = useState(''), [open, setOpen] = useState(-1);
  const lead = t('Pick what is wrong. The answer opens here, or on the page that fixes it.');
  if (!v?.state.fixes) return <><PageHead id="fix" lead={lead} /><Reading /></>;
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), words = norm(q).split(/\s+/).filter(Boolean);
  const list = v.state.fixes.filter(f => words.every(w => norm(f.t + ' ' + f.line).includes(w)));
  const row = (f: Fix_) => <div key={f.i} className={'card fx' + (open === f.i ? ' open' : '')}>
    <button onClick={() => f.help ? setOpen(open === f.i ? -1 : f.i) : f.tab ? (go(f.tab), f.wd && setTimeout(() => act('wd-sub', { sub: f.wd }), 400)) : go('ps5')}>
      <span><b>{f.t}</b><small>{f.line}</small></span><Icon n={f.help ? 'chevron-down' : 'arrow-right'} /></button>
    {open === f.i && f.help?.c ? <div className="fx-a"><Mx nodes={[f.help.c]} /></div> : null}</div>;
  return <>
    <PageHead id="fix" lead={lead} />
    <SearchBox value={q} onChange={setQ} label={t('Search a problem')} count={num(list.length)} />
    {([['In the game', false], ['PS5, network and transfer', true]] as const).map(([h, net]) => { const xs = list.filter(f => f.net === net); return xs.length ? <section key={h}><h2 className="who-h">{t(h)}<span className="num">{xs.length}</span></h2><div className="mx-stack">{xs.map(row)}</div></section> : null; })}
    {list.length ? null : <Empty icon="search" title={t('Nothing matches this search.')} />}
  </>;
}
