// The building blocks every page is made of. A page lists them; their look is in v10.css / extra.css.
import { useState, type ReactNode } from 'react';
import { useS, set, keep, slotOf, saveName } from '../store';
import { frameGo } from '../bridge';
import { P } from '../menu';
import { t, num } from '../i18n';
import type { Who } from '../types';

export const Icon = ({ n, className = '' }: { n: string; className?: string }) =>
  <svg className={('i ' + className).trim()}><use href={`icons.svg#i-${n}`} /></svg>;

export const Avatar = ({ who }: { who: Who }) => <img src={`../art/${who}-avatar-256.webp`} alt="" />;
export const Duo = () => <span className="duo"><Avatar who="lucia" /><Avatar who="jason" /></span>;

export function setWho(who: Who) { keep('v10-who', who); set({ who }); frameGo(); }

// a page's title, its help line, and who it edits: Lucia or Jason (a per-character page), or both
// noWho: the page says itself whose each part is (Money)
export function PageHead({ id, lead, noWho }: { id: string; lead?: ReactNode; noWho?: boolean }) {
  const st = useS(), p = P[id];
  return <header className="ph">
    <div>
      <p className="ph-eyebrow">{p.g ? t(p.g) : saveName(slotOf(st))}</p>
      <h1>{id === 'home' ? t('Your game') : t(p.t)}</h1>
      {lead ? <p className="lead">{lead}</p> : null}
    </div>
    {p.per ? <div className="charsw" role="group" aria-label={t('Who you edit')}>
        <span className="l">{t('You are editing')}</span>
        {(['lucia', 'jason'] as const).map(k => <button key={k} className={'is-' + k} aria-pressed={st.who === k} onClick={() => setWho(k)}>
          <Avatar who={k} />{k === 'jason' ? 'Jason' : 'Lucia'}</button>)}
      </div>
      : p.g && id !== 'ps5' && !noWho ? <span className="shared"><Duo />{t('Shared by Lucia and Jason')}</span> : null}
  </header>;
}

export const Chip = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) =>
  <button className="chip" onClick={onClick} disabled={disabled}>{children}</button>;

// one number to edit: its name, the saved value and the new one, a field, and shortcuts. The field is the browser's own:
// what is typed is sent when it is left or Enter is pressed (never while typing), out-of-range values are the caller's.
// shortcuts: [label, action, disabled]; tag: a mark after the name (experimental...); hint: what it is, under the name;
// locked: the field can't be typed in
export function NumberRow({ icon, label, now, saved, first, max, unit = '', changed, onSet, shortcuts, tag, hint, locked }: {
  icon: string; label: string; now: number; saved: number; first: number; max: number; unit?: string; changed: boolean;
  onSet: (v: string) => void; shortcuts: [string, () => void, boolean?][]; tag?: ReactNode; hint?: string; locked?: boolean;
}) {
  const fmt = (n: number) => unit === '$' ? '$' + num(n) : num(n);
  return <div className={'row' + (changed ? ' changed' : '')}>
    <span className="ic"><Icon n={icon} /></span>
    <div><b>{label}{tag}</b>{hint ? <span className="hint">{hint}</span> : null}<small>{changed
      ? <span className="ba"><s>{fmt(saved)}</s><span className="ar">→</span><b>{fmt(now)}</b></span>
      : saved !== first ? t('Saved: {0} (at first {1}) · maximum {2}', fmt(saved), fmt(first), fmt(max))
      : t('Now {0} · maximum {1}', fmt(first), fmt(max))}</small></div>
    <NumberField label={label} now={now} unit={unit} onSet={onSet} locked={locked} />
    <div className="chips">{shortcuts.map(([l, f, off]) => <Chip key={l} onClick={f} disabled={off}>{l}</Chip>)}</div>
  </div>;
}

// the field of a number: what is typed is kept here and sent when the field is left or Enter is pressed; Escape cancels it
export function NumberField({ label, now, unit = '', onSet, locked }: { label: string; now: number; unit?: string; onSet: (v: string) => void; locked?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const send = () => { if (typed !== null) { onSet(typed.replace(/\D/g, '')); setTyped(null); } };
  const shown = typed ?? num(now);
  // --n: the characters shown, so a field sized to its number (.cc-n) never cuts a digit
  return <label className="field" style={{ '--n': Math.max(1, shown.length) } as React.CSSProperties}>
    <input inputMode="numeric" aria-label={label} disabled={locked} value={shown} onChange={e => setTyped(e.target.value)} onBlur={send}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setTyped(null); }} />
    {unit ? <span>{unit}</span> : null}
  </label>;
}

// one amount as a card: who or what it is, the amount in large, how full it is, then its field and shortcuts.
// face: an avatar or an icon; tag: a mark beside the title (Experimental); cls: is-lucia / is-jason tint it in that
// character's colour; children: its own options, last
export function AmountCard({ face, title, hint, now, saved, max, onSet, shortcuts, cls = '', tag, children }: {
  face: ReactNode; title: string; hint: string; now: number; saved: number; max: number; onSet: (v: string) => void;
  shortcuts: [string, () => void][]; cls?: string; tag?: ReactNode; children?: ReactNode;
}) {
  const changed = now !== saved;
  return <article className={'card mc ' + cls + (changed ? ' changed' : '')}>
    <div className="mc-h">{face}<div><b>{title}{tag}</b><small>{hint}</small></div></div>
    <div className="mc-v">{changed ? <s>${num(saved)}</s> : null}<b>${num(now)}</b><small className="mc-max">{t('Max')} ${num(max)}</small></div>
    <div className="mc-bar" title={`$${num(now)} / $${num(max)}`}><i style={{ width: Math.min(100, max ? now / max * 100 : 0) + '%' }} /></div>
    <div className="mc-e"><NumberField label={title} now={now} unit="$" onSet={onSet} />
      <div className="chips">{shortcuts.map(([l, f]) => <Chip key={l} onClick={f}>{l}</Chip>)}</div></div>
    {children}
  </article>;
}

// the fill bar, dragged to set the count: the count beside it follows the pointer (the card holds drag), and it is
// sent once, on release
function CountSlider({ title, now, max, onSet, locked, drag, setDrag }: { title: string; now: number; max: number;
  onSet: (v: string) => void; locked?: boolean; drag: number | null; setDrag: (v: number | null) => void }) {
  const v = drag ?? now;
  const done = () => { if (drag !== null) { if (drag !== now) onSet(String(drag)); setDrag(null); } };
  return <input type="range" className="cc-bar" min={0} max={max} step={1} value={v} aria-label={title}
    disabled={!max || (locked && now === 0)} style={{ '--p': (max ? v / max * 100 : 0) + '%' } as React.CSSProperties}
    onChange={e => setDrag(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} />;
}

// one count as a line of a list (Consumables), read at a glance: its name, how full it is, − count / most +, and Max.
// Undo shows only once it is changed. mark: a small risk mark after the name; locked: no free slot, so it can't go up
// from none; pic: a picture before the name (left out when the file isn't there); maxLabel: the Max button's word
export function CountCard({ title, mark, now, saved, max, onSet, onMax, onUndo, locked, pic, maxLabel }: {
  title: string; mark?: ReactNode; now: number; saved: number; max: number; onSet: (v: string) => void;
  onMax: () => void; onUndo: () => void; locked?: boolean; pic?: string | null; maxLabel?: string;
}) {
  const [drag, setDrag] = useState<number | null>(null), shown = drag ?? now, changed = shown !== saved;
  return <div className={'cc' + (changed ? ' changed' : '')} role="group" aria-label={title}>
    <div className="cc-h">{pic !== undefined ? <img className="cc-pic" src={pic || undefined} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /> : null}<b>{title}</b>{mark}</div>
    <CountSlider title={title} now={now} max={max} onSet={onSet} locked={locked} drag={drag} setDrag={setDrag} />
    <div className="cc-s">
      <button className="cc-b" aria-label="-1" disabled={now <= 0} onClick={() => onSet(String(now - 1))}><Icon n="minus" /></button>
      <span className="cc-n"><NumberField label={title} now={shown} onSet={onSet} locked={locked} /><small>/ {num(max)}</small></span>
      <button className="cc-b" aria-label="+1" disabled={now >= max || locked} onClick={() => onSet(String(now + 1))}><Icon n="plus" /></button>
      <button className="chip" disabled={now >= max || locked} onClick={onMax}>{maxLabel || t('Max')}</button>
    </div>
    {changed ? <button className="cc-undo" title={t('Undo')} aria-label={t('Undo')} onClick={onUndo}><Icon n="undo" /></button> : <span className="cc-undo" />}
  </div>;
}

// Why something is experimental, said on its badge; the page's legend (RiskLegend) says what each reason means.
// untested: works in the save, no one checked it in the game; unseen: in the game's item list, never in a save the
// game wrote; spend: money the game shows but may refuse to spend
export type RiskKind = 'untested' | 'unseen' | 'spend';
const RISK: Record<RiskKind, [string, string]> = {
  untested: ['Not tested on a PS5 yet', 'It is written the way the game writes it, but no one has checked it in the game on a PS5 yet.'],
  unseen: ['Never seen in a save', 'The game’s own item list has it, but no save the game wrote has held it.'],
  spend: ['May not be spendable', 'The money shows in the game, but the game may refuse to spend it.'],
};
export const Risk = ({ kind }: { kind: RiskKind }) =>
  <a className="risk" href="#risks"><span className="dot" />{t(RISK[kind][0])}</a>;
// the page's one place that says what its badges mean (only the reasons the page shows)
export const RiskLegend = ({ kinds }: { kinds: RiskKind[] }) => {
  const list = [...new Set(kinds)];
  return list.length ? <aside className="card risks" id="risks">
    <h2>{t('Experimental')}</h2>
    <p>{t('Keep a copy of your save before you use what carries one of these marks.')}</p>
    <dl>{list.map(k => <div key={k}><dt><Risk kind={k} /></dt><dd>{t(RISK[k][1])}</dd></div>)}</dl>
  </aside> : null;
};

// a message in place of a page: waiting, an error, nothing to show
export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) =>
  <div className="card empty"><Icon n={icon} /><b>{title}</b>{children}</div>;
