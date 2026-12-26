// Stats (the game's stats screens), All stats and Save data. The draft, the limits and the finder's index stay in the
// classic sections (app.js panelStats, panelAll, panelData); an edit goes there as {group, row, value, newValue...}.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useS, slotOf } from '../store';
import { t, num } from '../i18n';
import { useClassic, act, sendEdit, DecField, SearchBox, Reading, Tone } from '../classic';
import { useSlotApi } from '../detail';
import { PageHead, Icon, Avatar, Chip, Empty } from '../blocks/blocks';

interface Entry { owner: 0 | 1 | 2; group: string; row: number; base: number; qual: number; type: string; value: number | boolean }
export interface Stat { id: string; category: string; label: string; help: string; risk: string; unit: string; autoTotal: boolean; entries: Entry[]; max: number | null; maxWhy: string }
export interface Pick_ { newValue: number | boolean }
const OWNER = ['Total', 'Lucia', 'Jason'];
const CATS: [string, string, string][] = [['skills', 'Skills', 'strength'], ['time', 'Time and distance', 'time'], ['earnings', 'Money earned', 'cash'],
  ['wanted', 'Wanted levels', 'wanted'], ['records', 'Records', 'stats'], ['trophies', 'Trophy counters', 'trophy'], ['gadgets', 'Gadgets', 'gem']];
const DIV: Record<string, number> = { ms: 3600000, distance: 1000 }, UNIT: Record<string, string> = { ms: 'h', distance: 'km', percent: '%', money: '$' };
const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const show = (v: number, unit: string, type: string) => DIV[unit] || type === 'float' ? String(Math.round(v / (DIV[unit] || 1) * 100) / 100) : String(v);

const Switch = ({ label, on, onSet, off }: { label: string; on: boolean; onSet: (v: boolean) => void; off?: boolean }) =>
  <input type="checkbox" role="switch" className="swi" aria-label={label} checked={on} disabled={off} onChange={e => onSet(e.target.checked)} />;

// the stats of a list, each with its fields: Stats, and the progress figures on Completion
export function StatList({ list, picks, cat }: { list: Stat[]; picks: Record<string, Pick_>; cat?: (id: string) => string }) {
  const entry = (f: Stat, e: Entry) => {
    const k = `${e.group}:${e.row}`, p = picks[k], now = p ? p.newValue : e.value, name = `${t(f.label)} ${t(OWNER[e.owner])}`;
    const set = (newValue: number | boolean) => sendEdit({ sg: 'stat', edits: [{ group: e.group, row: e.row, base: e.base, qual: e.qual, owner: e.owner, value: e.value, newValue, label: `${f.label} (${OWNER[e.owner]})` }] });
    const typed = (x: string) => {
      const n = Number(x) * (DIV[f.unit] || 1), whole = e.type === 'float' ? n : Math.round(n);
      if (whole < 0 || (f.max != null && whole > f.max && whole !== e.value)) return;        // past the limit: left as it was
      if (!DIV[f.unit] && e.type !== 'float' && !Number.isInteger(n)) return;
      set(x === show(e.value as number, f.unit, e.type) ? e.value : whole);
    };
    return <span key={k} className={'st-e' + (p ? ' changed' : '')}>
      {e.owner ? <Avatar who={e.owner === 1 ? 'lucia' : 'jason'} /> : f.entries.length > 1 ? <span className="st-tot">{t('Total')}</span> : null}
      {f.unit === 'flag' || e.type === 'bool' ? <Switch label={name} on={!!now} onSet={x => set(typeof e.value === 'boolean' ? x : x ? 1 : 0)} />
        : <DecField label={name} value={show(now as number, f.unit, e.type)} unit={UNIT[f.unit]} onSet={typed} />}
      {p ? <button className="cc-undo" title={t('Undo')} aria-label={t('Undo')} onClick={() => set(e.value)}><Icon n="undo" /></button> : <span className="cc-undo" />}
    </span>;
  };
  const limit = (f: Stat) => f.max == null || f.unit === 'flag' ? '' : `${t('Max')} ${f.unit === 'money' ? '$' : ''}${num(Math.floor(f.max / (DIV[f.unit] || 1)))}${f.unit === 'money' ? '' : ' ' + (UNIT[f.unit] || '')}`;
  return <div className="card st-list">{list.map(f => <div className="st-r" key={f.id}>
      <div className="st-n"><b>{t(f.label)}</b><small>{[cat?.(f.category), limit(f)].filter(Boolean).join(' · ')}</small>
        <details className="st-why"><summary><Icon n="info" /><span className="vh">{t('Show details')}</span></summary><p>{t(f.help)}</p></details></div>
      <div className="st-v">{f.entries.filter(e => !(f.autoTotal && e.owner === 0)).map(e => entry(f, e))}</div>
    </div>)}</div>;
}

export function Stats() {
  const v = useClassic<{ stats?: Record<string, Pick_>; raise?: number }>('stats'), d = useSlotApi<{ featured?: Stat[] }>('/api/slot');
  const [q, setQ] = useState(''), [cat, setCat] = useState('skills');
  const lead = t('What the game counts while you play: skills, hours, distances, kills, records. How far the game is finished is on the Completion page.');
  if (!d || !v || v.loading) return <><PageHead id="stats" lead={lead} /><Reading /></>;
  const all = (d.featured || []).filter(f => f.category !== 'progress'), picks = v.state.stats || {}, words = norm(q).split(/\s+/).filter(Boolean);
  const nameOf = (id: string) => t(CATS.find(c => c[0] === id)?.[1] || id);
  const list = words.length ? all.filter(f => { const h = norm(`${f.label} ${t(f.label)} ${nameOf(f.category)}`); return words.every(w => h.includes(w)); }) : all.filter(f => f.category === cat);
  const cats = CATS.filter(c => all.some(f => f.category === c[0])), raise = v.state.raise || 0, any = all.some(f => f.entries.some(e => picks[`${e.group}:${e.row}`]));

  return <>
    <PageHead id="stats" lead={lead} />
    <div className="presets">
      <Chip onClick={() => act('stats-max')} disabled={!raise}><Icon n="stats" />{t('Max all stats')}</Chip>
      <Chip onClick={() => act('stats-max-undo')} disabled={!any}>{t('Undo')}</Chip>
    </div>
    <SearchBox value={q} onChange={setQ} label={t('Search stats, for example kills or time')} />
    {words.length ? null : <div className="gc-filter">{cats.map(([id, name, ic]) => <button key={id} aria-pressed={cat === id} onClick={() => setCat(id)}><Icon n={ic} />{t(name)} <small>{all.filter(f => f.category === id).length}</small></button>)}</div>}
    {!words.length && cat === 'trophies' ? <p className="mx-call is-warn">{t('Raising a trophy counter can make the game award its trophy the next time the counter goes up.')} {t('Trophy sites such as PSNProfiles may flag that. If that matters to you, leave these counters as they are.')}</p> : null}
    {list.length ? <StatList list={list} picks={picks} cat={words.length ? nameOf : undefined} /> : <Empty icon="search" title={t('No stats match this search.')} />}
  </>;
}

interface Row { k: string; g: string; r: number; b: number; q: number; o: number; v: number | boolean; type: string; name: string; raw: string; owner: string; locked?: boolean; max: number; means?: string; id: string }
interface Find { q: string; varies: boolean; named: boolean; game: boolean; limit: number }
export function AllStats() {
  const v = useClassic<{ stats?: Record<string, Pick_>; rows?: Row[]; n?: number; of?: number; find?: Find }>('all'), S = v?.state, [q, setQ] = useState<string | null>(null);
  useEffect(() => { if (q === null) return; const h = setTimeout(() => sendEdit({ sg: 'find-stats', find: { q, limit: 150 } }), 200); return () => clearTimeout(h); }, [q]);
  const lead = t('Every stat in this save, for experts. Search for the one you want and change one thing at a time.');
  if (!S?.rows || !S.find) return <><PageHead id="all" lead={lead} /><Reading /></>;
  const f = S.find, flag = (k: 'varies' | 'named' | 'game', label: string) => <button aria-pressed={f[k]} onClick={() => sendEdit({ sg: 'find-stats', find: { [k]: !f[k], limit: 150 } })}>{t(label)}</button>;
  return <>
    <PageHead id="all" lead={lead} />
    <SearchBox value={q ?? f.q} onChange={setQ} label={t('Search, for example kills, time running, or #103')} count={num(S.n!)} />
    <div className="gc-filter">{flag('varies', 'Only stats that change between my saves')}{flag('named', 'Only named stats')}{flag('game', 'Only stats the game shows')}</div>
    {S.rows.length ? <div className="card st-list">{S.rows.map(x => {
      const p = S.stats?.[x.k], now = p ? p.newValue : x.v;
      const set = (newValue: number | boolean) => sendEdit({ sg: 'stat', edits: [{ group: x.g, row: x.r, base: x.b, qual: x.q, owner: x.o, value: x.v, newValue, label: `${x.raw} (${x.owner})` }] });
      const typed = (y: string) => { const n = Number(y); if (n >= 0 && n <= x.max && (x.type === 'float' || Number.isInteger(n))) set(n); };
      return <div className="st-r" key={x.k}><div className="st-n"><b>{x.name}</b><small>{[x.owner, x.name !== x.raw ? x.raw : '', x.id].filter(Boolean).join(' · ')}</small>{x.means ? <Tone>{x.means}</Tone> : null}</div>
        <div className="st-v">{x.locked ? <small><Icon n="lock" /> {num(Number(x.v))} · {t('managed by the Money tab')}</small> : <span className={'st-e' + (p ? ' changed' : '')}>
          {x.type === 'bool' ? <Switch label={x.name} on={!!now} onSet={set} /> : <DecField label={x.name} value={String(now)} onSet={typed} />}
          {p ? <button className="cc-undo" title={t('Undo')} aria-label={t('Undo')} onClick={() => set(x.v)}><Icon n="undo" /></button> : <span className="cc-undo" />}</span>}</div></div>;
    })}</div> : <Empty icon="search" title={t(f.varies ? 'No stat changes between your saves, so none is shown.' : 'No stats match. Clear the search or turn off a filter.')}>
      {f.varies ? <p><button className="btn pri" onClick={() => sendEdit({ sg: 'find-stats', find: { varies: false } })}>{t('Show every stat')}</button></p> : null}</Empty>}
    {S.n! > S.rows.length ? <p className="mx-more-b"><button className="btn sec" onClick={() => sendEdit({ sg: 'find-stats', find: { limit: f.limit + 150 } })}>{t('Show more ({0} left)', num(S.n! - S.rows.length))}</button></p> : null}
  </>;
}

interface Section { hash: string; name?: string; bytes: number; readOnly: string | null; risky: boolean }
interface Item { key: string | number; label: string; kind: string; raw?: string; count?: number; min?: number; max?: number; readOnly?: string; means?: string | { text: string } }
interface DataNode { section: string; path: (string | number)[]; total: number; offset: number; items: Item[]; readOnly?: string | null; risky?: boolean; failed?: string }
const rawKey = (sec: string, path: (string | number)[]) => sec + ':' + JSON.stringify(path);
export function SaveData() {
  const st = useS(), s = slotOf(st), v = useClassic<{ raw?: Record<string, { newValue: number | boolean }> }>('data'), d = useSlotApi<{ sections?: Section[] }>('/api/savedata');
  const [q, setQ] = useState(''), [at, setAt] = useState<{ sec: string; path: (string | number)[]; names: string[] } | null>(null), [node, setNode] = useState<DataNode | null>(null);
  const url = at && s ? `/api/savedata?file=${encodeURIComponent(s.file)}&section=${at.sec}&path=${encodeURIComponent(JSON.stringify(at.path))}&offset=` : '';
  useEffect(() => { setNode(null); if (!url) return; let live = true; fetch(url + 0).then(r => r.json()).then(n => { if (live) setNode(n.items ? n : { failed: 'x' } as DataNode); }).catch(() => { if (live) setNode({ failed: 'x' } as DataNode); }); return () => { live = false; }; }, [url]);
  const more = () => fetch(url + (node!.offset + node!.items.length)).then(r => r.json()).then((n: DataNode) => setNode({ ...node!, items: node!.items.concat(n.items || []) })).catch(() => {});
  const words = norm(q), list = useMemo(() => (d?.sections || []).filter(x => norm(`${x.name || ''} 0x${x.hash}`).includes(words)), [d, words]);
  const lead = t('Every part of the save, for experts. Most values have unknown meanings: change one thing, send the save, and check it loads.');
  if (!d || !v) return <><PageHead id="data" lead={lead} /><Reading /></>;
  if (!at) {
    const part = (title: string, pick: (x: Section) => boolean, icon: string): ReactNode => { const xs = list.filter(pick); return xs.length ? <section key={title}>
      <h2 className="who-h">{t(title)}<span className="num">{xs.length}</span></h2>
      <div className="sd-grid">{xs.map(x => <button className="card sd-s" key={x.hash} onClick={() => { setAt({ sec: x.hash, path: [], names: [] }); scrollTo(0, 0); }}><Icon n={icon} /><b>{x.name || '0x' + x.hash}</b><small>{num(x.bytes)} {t('bytes')}</small></button>)}</div></section> : null; };
    return <><PageHead id="data" lead={lead} /><SearchBox value={q} onChange={setQ} label={t('Search sections by name or number')} count={num(list.length)} />
      {part('Can be changed', x => !x.readOnly && !x.risky, 'data')}{part('Not recommended: tied to the story, or its meaning isn’t known', x => !x.readOnly && x.risky, 'sign-caution')}{part('Read-only', x => !!x.readOnly, 'lock')}
      {list.length ? null : <Empty icon="search" title={t('No section matches this search.')} />}</>;
  }
  const sec = d.sections!.find(x => x.hash === at.sec), draft = v.state.raw || {};
  const up = (n: number) => setAt({ sec: at.sec, path: at.path.slice(0, n), names: at.names.slice(0, n) });
  return <><PageHead id="data" lead={lead} />
    <nav className="crumbs2" aria-label={t('Where you are in the save')}><button className="chip" onClick={() => setAt(null)}><Icon n="data" />{t('Sections')}</button>
      <button className="chip" onClick={() => up(0)}>{sec?.name || '0x' + at.sec}</button>{at.names.map((n, i) => <button className="chip" key={i} onClick={() => up(i + 1)}>{n}</button>)}</nav>
    {!node ? <Reading /> : node.failed ? <Empty icon="sign-caution" title={t('This part of the save can’t be read yet.')} /> : <>
      {node.readOnly ? <p className="mx-call"><Icon n="lock" /> {t('The values here can be read, not changed.')}</p> : node.risky ? <p className="mx-call is-warn">{t('Not recommended: this section is tied to the story or its meaning isn’t known.')} {t('Change one value at a time, send the save and check it loads.')}</p> : null}
      <div className="card st-list">{node.items.map(x => {
        const path = [...node.path, x.key], p = draft[rawKey(node.section, path)], label = String(x.label), means = typeof x.means === 'object' ? x.means?.text : x.means;
        const set = (newValue: number | boolean) => sendEdit({ sg: 'raw', section: node.section, path, value: x.raw, newValue, label });
        const typed = (y: string) => { const n = Number(y); if ((x.kind === 'float' || Number.isSafeInteger(n)) && (x.min == null || n >= x.min) && (x.max == null || n <= x.max)) set(n); };
        return <div className="st-r" key={String(x.key)}><div className="st-n"><b>{label}</b><small>{[label !== String(x.key) ? x.key : '', x.kind].filter(Boolean).join(' · ')}</small>{means ? <Tone>{means}</Tone> : null}</div>
          <div className="st-v">{x.kind === 'object' || x.kind === 'array' ? <button className="chip" onClick={() => { setAt({ sec: at.sec, path, names: [...at.names, label] }); scrollTo(0, 0); }}>{t('Open')} · {num(x.count || 0)}<Icon n="chevron-right" /></button>
            : node.readOnly || x.readOnly || !['int', 'float', 'bool'].includes(x.kind) ? <small className="sd-ro">{x.raw}</small>
            : <span className={'st-e' + (p ? ' changed' : '')}>{x.kind === 'bool' ? <Switch label={label} on={p ? !!p.newValue : x.raw === 'true'} onSet={set} /> : <DecField label={label} value={p ? String(p.newValue) : x.raw!} onSet={typed} />}
              {p ? <button className="cc-undo" title={t('Undo')} aria-label={t('Undo')} onClick={() => set(x.kind === 'bool' ? x.raw === 'true' : Number(x.raw))}><Icon n="undo" /></button> : <span className="cc-undo" />}</span>}</div></div>;
      })}</div>
      {node.total > node.offset + node.items.length ? <p className="mx-more-b"><button className="btn sec" onClick={more}>{t('Show more ({0} left)', num(node.total - node.offset - node.items.length))}</button></p> : null}</>}
  </>;
}
