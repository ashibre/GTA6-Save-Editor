// The sections whose rules stay in the classic page (its draft, checks and texts) and whose look is this page's own.
// The classic page sits on the same section in its hidden frame; useClassic asks it for the section's state and for
// named parts of it as plain data (ui/app.js embedState, embedTree: never HTML), and press() works its real controls,
// so each edit goes through the classic page's own checks and draft.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { get, useS } from './store';
import { t, num } from './i18n';
import { tell, watch } from './bridge';
import { Icon, Empty } from './blocks/blocks';

export interface Node_ {
  k: 't' | 'h' | 'tag' | 'img' | 'btn' | 'a' | 'chk' | 'num' | 'range' | 'text' | 'sel' | 'more' | 'card' | 'list' | 'item' | 'row' | 'field' | 'box' | 'call';
  t?: string; r?: string; s?: boolean; b?: boolean; tone?: 'danger' | 'warn' | 'ok'; call?: boolean; lv?: number; src?: string; href?: string; i?: string; img?: string;
  off?: boolean; on?: boolean; pri?: boolean; tip?: string; sub?: string; radio?: boolean; sw?: string; tags?: string[]; v?: string; min?: string; max?: string; step?: string;
  ph?: string; bad?: boolean; find?: boolean; long?: boolean; sl?: boolean; opts?: [string, string, boolean?][]; open?: boolean; c?: Node_[];
}
export interface View<T = Record<string, unknown>> { tab: string; file: string; who: string; loading: boolean; parts: Record<string, Node_[]>; state: T }

// parts: {name: selector in the classic section}; only: a part of the classic page shown as it is (<FrameSlot>)
export function useClassic<T>(tab: string, parts: Record<string, string> = {}, only = ''): View<T> | null {
  const st = useS(), key = JSON.stringify([tab, parts, only]);
  useEffect(() => { watch(parts, only); return () => watch(null); }, [key]);
  const v = st.VW;
  return v && v.tab === tab && v.file === st.file ? v as View<T> : null;
}

const send = (m: Record<string, unknown>) => {
  const { file, who, VW } = get();
  if (VW && VW.file === file && VW.who === who) tell({ ...m, file });       // not while the frame is still on the other character
};
export const press = (r: string, v?: unknown) => send(v === undefined ? { sg: 'do', r } : { sg: 'do', r, v });
export const pressSel = (sel: string, v?: unknown) => send(v === undefined ? { sg: 'do', sel } : { sg: 'do', sel, v });
// a button of the classic page by its data-* names: act('trophy-set', {id})
export const act = (name: string, data: Record<string, unknown> = {}) => send({ sg: 'act', data: { ...data, act: name } });
export const sendEdit = send;

export const Reading = () => <Empty icon="spinner" title={t('Reading the save…')} />;

// ---- a decimal field: what is typed is sent when it is left or on Enter; Escape cancels it
export function DecField({ label, value, unit = '', onSet, locked, bad }: { label: string; value: string; unit?: string; onSet: (v: string) => void; locked?: boolean; bad?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const done = () => { if (typed !== null) { const v = typed.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); if (v !== value && v !== '' && Number.isFinite(Number(v))) onSet(v); setTyped(null); } };
  return <label className={'field' + (bad ? ' bad' : '')}><input inputMode="decimal" aria-label={label} aria-invalid={bad || undefined} disabled={locked} value={typed ?? shownNum(value)} onFocus={() => setTyped(value)}
    onChange={e => setTyped(e.target.value)} onBlur={done} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setTyped(value); const el = e.currentTarget; setTimeout(() => el.blur()); } }} />
    {unit ? <span>{unit}</span> : null}</label>;
}
// a number as the language writes it, its decimals kept
const shownNum = (v: string) => /^-?\d+(\.\d{1,3})?$/.test(v) && Math.abs(Number(v)) <= Number.MAX_SAFE_INTEGER ? num(Number(v)) : v;

export function SearchBox({ value, onChange, label, count }: { value: string; onChange: (v: string) => void; label: string; count?: string }) {
  return <label className="stx-q"><Icon n="search" /><input type="search" value={value} placeholder={label} aria-label={label} onChange={e => onChange(e.target.value)} />
    {count ? <small>{count}</small> : null}{value ? <button className="mx-x" aria-label={t('Clear')} onClick={() => onChange('')}><Icon n="x" /></button> : null}</label>;
}

export const Bar = ({ now, after }: { now: number; after?: number | null }) => <div className="pbar" aria-hidden="true">
  <i style={{ width: Math.min(100, Math.max(0, now)) + '%' }} />{after != null && after > now ? <i className="gain" style={{ width: Math.min(100, after) - Math.max(0, now) + '%' }} /> : null}</div>;

export const Tone = ({ tone, children }: { tone?: string; children: ReactNode }) => <span className={'mtag' + (tone ? ' is-' + tone : '')}>{children}</span>;

// text that takes more than two lines is cut there, and opens on a click
export function Long({ children, className = '' }: { children: string; className?: string }) {
  const [open, setOpen] = useState(false);
  if (children.length < 170) return <p className={'mx-t ' + className}>{children}</p>;
  return <p className={'mx-t mx-long ' + className + (open ? ' open' : '')}><span>{children}</span><button onClick={() => setOpen(!open)}>{t(open ? 'Less' : 'More')}</button></p>;
}

// ---- the classic page's own parts, drawn as this page's
function Range({ n, bare }: { n: Node_; bare?: boolean }) {
  const [drag, setDrag] = useState<string | null>(null), v = drag ?? n.v ?? '0', lo = Number(n.min || 0), hi = Number(n.max || 100);
  const done = () => { if (drag !== null) { if (drag !== n.v) press(n.r!, drag); setDrag(null); } };
  const bar = <input type="range" className="cc-bar" min={n.min} max={n.max} step={n.step} disabled={n.off} value={v} aria-label={n.t}
    style={{ '--p': (hi > lo ? (Number(v) - lo) / (hi - lo) * 100 : 0) + '%' } as CSSProperties} onChange={e => setDrag(e.target.value)} onPointerUp={done} onKeyUp={done} onBlur={done} />;
  return bare ? bar : <label className="mx-range"><span>{n.t}</span>{bar}<b>{v}</b></label>;
}
function Text({ n }: { n: Node_ }) {
  const [typed, setTyped] = useState<string | null>(null), timer = useRef(0);
  const change = (v: string) => { setTyped(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => press(n.r!, v), 250); };
  useEffect(() => { if (typed !== null && n.v === typed) setTyped(null); }, [n.v]);
  if (n.find) return <SearchBox value={typed ?? n.v ?? ''} onChange={change} label={n.ph || n.t || ''} />;
  const p = { value: typed ?? n.v ?? '', placeholder: n.ph, disabled: n.off, 'aria-label': n.t || n.ph, 'aria-invalid': n.bad || undefined };
  return <label className="mx-text">{n.t ? <span>{n.t}</span> : null}{n.long ? <textarea rows={3} {...p} onChange={e => change(e.target.value)} />
    : <span className="field"><input {...p} onChange={e => change(e.target.value)} /></span>}</label>;
}
const Pic = ({ src }: { src?: string }) => src ? <img className="mx-pic" src={/^(https?:|blob:|data:|\/)/.test(src) ? src : '../' + src} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /> : null;

const isTile = (n: Node_) => (n.k === 'chk' && !!(n.img || n.sw)) || (n.k === 'btn' && !!n.img);
// the one tile a list item holds, else null
const tileOf = (n: Node_): Node_ | null => isTile(n) ? n : (n.k === 'item' || n.k === 'box' || n.k === 'row') && n.c?.length === 1 ? tileOf(n.c[0]) : null;

function Tile({ n }: { n: Node_ }) {
  const on = !!n.on;
  return <button className={'mtile' + (on ? ' on' : '')} disabled={n.off} aria-pressed={on} title={n.tip || undefined} onClick={() => n.k === 'chk' ? press(n.r!, !on) : press(n.r!)}>
    {n.img ? <Pic src={n.img} /> : n.sw ? <span className="mx-sw" style={{ background: n.sw }} /> : null}
    <b>{n.t}</b>{n.sub ? <small>{n.sub}</small> : null}{n.tags?.map(x => <Tone key={x}>{x}</Tone>)}{on ? <Icon n="check-circle" className="mt-ok" /> : null}</button>;
}

export function One({ n }: { n: Node_ }) {
  switch (n.k) {
    case 't': return n.call ? <p className={'mx-call' + (n.tone ? ' is-' + n.tone : '')}>{n.t}</p> : n.b ? <b className="mx-b">{n.t}</b> : <Long className={n.s ? 's' : ''}>{n.t || ''}</Long>;
    case 'h': return n.lv! <= 3 ? <h2 className="mx-h">{n.t}</h2> : <h3 className="mx-h4">{n.t}</h3>;
    case 'tag': return <Tone tone={n.tone}>{n.t}</Tone>;
    case 'img': return <Pic src={n.src} />;
    case 'a': return <a className="mx-a" href={n.href} target="_blank" rel="noopener noreferrer">{n.t}</a>;
    case 'btn': return n.img ? <Tile n={n} /> : <button className={n.pri ? 'btn pri sm' : 'chip'} disabled={n.off} aria-pressed={n.on} title={n.tip || undefined} onClick={() => press(n.r!)}>{n.i && !/chevron/.test(n.i) ? <Icon n={n.i} /> : null}{n.t || (n.i ? '' : '·')}{n.sub ? <small>{n.sub}</small> : null}</button>;
    case 'chk': return isTile(n) ? <Tile n={n} /> : <label className={'mx-chk' + (n.on ? ' on' : '') + (n.off ? ' off' : '')}>
      <input type={n.radio ? 'radio' : 'checkbox'} checked={!!n.on} disabled={n.off} onChange={e => press(n.r!, e.target.checked)} /><span><b>{n.t}</b>{n.tags?.map(x => <Tone key={x}>{x}</Tone>)}{n.sub ? <small>{n.sub}</small> : null}</span></label>;
    case 'num': return <span className={'mx-num' + (n.sl ? ' sl' : '')}>{n.t ? <span>{n.t}{n.min && n.max && Number(n.max) < 1e6 ? <small> {n.min}–{n.max}</small> : null}</span> : null}{n.sl ? <Range n={n} bare /> : null}<DecField label={n.t || ''} value={n.v || ''} locked={n.off} bad={n.bad} onSet={v => press(n.r!, v)} /></span>;
    case 'range': return <Range n={n} />;
    case 'text': return <Text n={n} />;
    case 'sel': return <label className="mx-text">{n.t ? <span>{n.t}</span> : null}<select value={n.v} disabled={n.off} aria-label={n.t} onChange={e => press(n.r!, e.target.value)}>{n.opts!.map(([v, l, off]) => <option key={v} value={v} disabled={off}>{l}</option>)}</select></label>;
    case 'more': return <Fold n={n} />;
    case 'call': return <div className={'mx-call' + (n.tone ? ' is-' + n.tone : '')}><Mx nodes={n.c!} /></div>;
    case 'card': { const at = n.c!.findIndex(x => x.k === 'h'); return at < 0 ? <section className="card mx-card"><Mx nodes={n.c!} /></section>
      : <section className={'card mx-card' + (n.on ? ' on' : '')}><Mx nodes={n.c!} /></section>; }
    case 'list': case 'box': case 'field': return <Group n={n} />;
    case 'item': return <div className={'mx-item' + (n.on ? ' on' : '')}><Mx nodes={n.c!} /></div>;
    case 'row': return <div className="mx-row"><Mx nodes={n.c!} /></div>;
  }
  return null;
}
function Fold({ n }: { n: Node_ }) {
  return <details className="mx-more" open={!!n.open}><summary onClick={e => { e.preventDefault(); press(n.r!, !n.open); }}><Icon n="chevron-down" /><span><b>{n.t}</b>{n.sub ? <small>{n.sub}</small> : null}</span>{n.tags?.map(x => <Tone key={x}>{x}</Tone>)}</summary>
    {n.open ? <div className="mx-in"><Mx nodes={n.c || []} /></div> : null}</details>;
}
function Group({ n }: { n: Node_ }) {
  const tiles = n.c!.map(tileOf);
  if (tiles.length > 1 && tiles.every(Boolean)) return <div className="mtiles">{tiles.map((x, i) => <Tile key={x!.r || i} n={x!} />)}</div>;
  return <div className={'mx-' + n.k}><Mx nodes={n.c!} /></div>;
}
export function Mx({ nodes, skip }: { nodes: Node_[]; skip?: (n: Node_) => boolean }) {
  return <>{nodes.map((n, i) => skip?.(n) ? null : <One key={n.r || n.k + i} n={n} />)}</>;
}

// ---- a part of the classic page shown as it is, over this place (the Teleport map, the 3D views): its frame, laid here
export function FrameSlot({ height, label }: { height: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const f = document.getElementById('frame'), el = ref.current;
    if (!f || !el) return;
    const place = () => {
      const a = el.getBoundingClientRect(), b = (f.offsetParent || document.body).getBoundingClientRect();
      Object.assign(f.style, { top: a.top - b.top + 'px', left: a.left - b.left + 'px', width: a.width + 'px', height: a.height + 'px' });
    };
    document.body.classList.add('slotted'); place();
    const ro = new ResizeObserver(place); ro.observe(el); ro.observe(document.getElementById('view')!);
    addEventListener('resize', place);
    return () => { ro.disconnect(); removeEventListener('resize', place); document.body.classList.remove('slotted'); f.removeAttribute('style'); };
  }, []);
  return <div className="card fslot" ref={ref} style={{ height }} role="group" aria-label={label} />;
}
