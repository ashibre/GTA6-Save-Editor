// Parts and paint: the Car Editor Studio of a car's Customize page, laid out as the game's mod shop. On the page, a card
// that opens it; open, it fills the window: the car in 3D (car3d.tsx) beside a menu of three levels, categories (as the
// classic studio groups the car's mod slots, app.js GE_GROUPS), then the slots with the part each has, then the parts
// a slot can take as pictures (ui/local/parts). Pointing at a part (or reaching it with the keyboard) shows it on the
// car without changing anything; Apply sends it to the classic workshop's draft through the bridge ({sg: 'garage-edit',
// mods: {slot: part | null | 'reset'}, finish}), which checks it again. The camera turns to each category's side.
// Writing parts and paint finishes is the engine's EXPERIMENTAL MODS and PAINT FINISH: Experimental is the Garage's own
// switch (sent as {exp}), and nothing is applied while it is off.
import { useEffect, useState } from 'react';
import { useS, pendingOf } from '../store';
import { t, num } from '../i18n';
import { tell } from '../bridge';
import { Icon } from '../blocks/blocks';
import type { Car, Garage, Slot } from './garage';
import { useLocal } from '../art';
import { Car3D, prefetch, LOOK_SLOT, useOwners, PartShot } from './car3d';
import { swatch, finishSwatch, sizeOf } from './look3d';

// the categories: [id, name, icon, the slots in it, where the camera looks from (glTF axes: the car's front is -z)]
type Cat = [string, string, string, string[], number[]];
const CATS: Cat[] = [
  ['engine', 'Engine', 'gauge', ['engine'], [-0.35, 1.1, -0.7]],
  ['wheels', 'Wheels', 'gauge', ['rims', 'wheel_rim_size', 'tyres', 'tyres_sidewall_sticker', 'respray_wheel_brake_caliper'], [-1, 0.12, -0.2]],
  ['front', 'Front and back', 'car', ['bumper_f', 'bumper_r', 'bumper_f_canards', 'splitter', 'diffuser', 'grille', 'grill', 'spoiler', 'bullbars', 'skidplate'], [-0.3, 0.22, -1]],
  ['sides', 'Sides and body', 'panel', ['skirts', 'skirt_splitter', 'sidesteps', 'wing_l', 'wing_r', 'wings', 'mirrors', 'wing_mirrors', 'body_kit', 'chassis', 'livery', 'towing'], [-1, 0.25, 0.05]],
  ['top', 'Hood and roof', 'wind', ['bonnet', 'bonnet_catches', 'intakes', 'induction', 'roof', 'roof_scoops', 'roof_attachments', 'roof_accessories', 'roof_spoiler', 'lights_roof', 'aerials', 'aerial_mounts', 'snorkel'], [-0.35, 1.1, -0.7]],
  ['interior', 'Interior', 'focus', ['steering', 'seats', 'interior_shifter_head', 'plaques', 'interior_rollcage'], [-0.45, 1.2, -0.25]],
  ['rear', 'Exhaust and truck bed', 'truck', ['exhaust', 'truckbed_accessories', 'respray_ext_bedliner'], [0.45, 0.3, 1]],
  ['bike', 'Bike parts', 'bike', ['bike_windshield', 'bike_fairing_front', 'bike_fairing_rear', 'bike_mudguard_f', 'bike_mudguard_r', 'bike_handlebars', 'bike_handguards', 'bike_forks', 'fuel_tank', 'sprocket'], [-1, 0.2, 0]],
  ['finish', 'Part finishes', 'sparkles', ['respray_ext_bumper_f', 'respray_ext_bumper_r', 'respray_ext_bonnet', 'respray_ext_mirrors', 'respray_ext_trim1', 'respray_ext_roof', 'respray_ext_spoiler_body', 'respray_eng_exh_tips', 'respray_int_stitching'], [-0.62, 0.28, -1]],
  ['lights', 'Lights and flames', 'sun-moon', ['light_tint_front', 'light_tint_rear', 'lights_front', 'exhaust_vfx'], [-0.3, 0.2, -1]],
  ['plate', 'Plate parts', 'tag', ['plate_front_rear', 'plate_base', 'plate_position'], [0.3, 0.2, 1]],
];
const REAR = new Set(['bumper_r', 'diffuser', 'spoiler', 'exhaust', 'towing', 'light_tint_rear', 'respray_eng_exh_tips', 'respray_ext_bumper_r', 'respray_ext_spoiler_body']);   // slots seen from behind
const BACK_VIEW = [0.45, 0.32, 1], HOME = [-0.62, 0.28, -1];
const SKIP = new Set(['transmission', 'boost']);   // the card's upgrades (Engine is a part: here)
const SHARED = (s: string) => /^(respray_|light_tint_|plate_|tyres_sidewall)/.test(s) || ['exhaust_vfx', 'engine', 'transmission', 'boost', 'wheel_rim_size'].includes(s);
const MANY = 24;                    // past this many parts a slot gets a search
const REAR_NONE = 'ef849027';       // the tail light tint's None word no save holds (app.js GE_REAR_NONE)
const coll = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

// EVERY PART OF THE GAME: the mod catalogue of every model (GET /api/garage/mods: the engine's own data), read once,
// so a slot offers the parts of every car, and the slots this car's model doesn't have. A part that isn't the car's
// own option is written as the Mod shop's FORCE (experimental: it may not show in the game)
type All = { opts: Record<string, string[]>; names: Record<string, string> };
let allP: Promise<All | null> | null = null;
const loadAll = (models: string[]) => allP ||= fetch('/api/garage/mods?model=' + models.slice(0, 400).join(','))
  .then(r => r.ok ? r.json() : null).then(d => {
    if (!d?.models) return null;
    const u: Record<string, Set<string>> = {};
    for (const sl of Object.values<Slot[]>(d.models)) for (const x of sl) for (const p of x.options || []) (u[x.slot] ||= new Set()).add(p);
    return { opts: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, [...v]])), names: d.names || {} };
  }).catch(() => null);
function useAll(g: Garage) {
  const [a, setA] = useState<All | null>(null);
  useEffect(() => {
    const ms = [...new Set([...Object.keys(g.mods?.models || {}), ...(g.mods?.addModels || []), ...(g.catalogue || []).map(x => x.model)])];
    let live = true; loadAll(ms).then(x => { if (live) setA(x); }); return () => { live = false; };
  }, [g]);
  return a;
}
// a slot with every part of the game: mine, the car's own options (null: its model has no such slot)
export type XSlot = Slot & { mine: string[] | null };

export function Studio({ c, g, file }: { c: Car; g: Garage; file: string }) {
  const st = useS(), cl = pendingOf(st);
  const [open, setOpen] = useState(false);
  const all = useAll(g), ownSl = g.mods?.models?.[c.model] || [];
  const slots: XSlot[] = (g.mods?.slots || []).filter(x => !SKIP.has(x.slot)).flatMap(e => {
    const o = ownSl.find(x => x.slot === e.slot), more = (all?.opts[e.slot] || []).filter(p => !o?.options?.includes(p));
    const options = [...(o?.options || []), ...more];
    return options.length || o?.nullable ? [{ ...(o || { slot: e.slot, label: e.label }), options, nullable: o ? o.nullable : true, mine: o ? o.options || [] : null }] : [];
  });
  const finishes = g.paintFinishes?.items || [];
  const paint = !!c.paintFinish && finishes.length > 0;
  if (!slots.length && !paint || !c.modEdit && !paint) return null;
  const picks = (cl?.dirty ? cl.garage?.mods?.[c.key] : undefined) || {};
  const changed = Object.keys(picks).length + (cl?.dirty && cl.garage?.finish?.[c.key] ? 1 : 0);
  return <div className="stu-card">
    <span className="stu-ic"><Icon n="car" /></span>
    <div className="stu-tx"><b>{t('Parts and paint')}{changed ? <span className="stu-n">{num(changed)}</span> : null}</b>
      <span>{t('Try every part on the car in 3D, as in the game’s mod shop, then apply the ones you want.')}</span></div>
    <button className="btn pri" onClick={() => setOpen(true)}>{t('Open the Studio')}<Icon n="arrow-right" /></button>
    {open ? <Shop c={c} g={g} file={file} slots={slots} paint={paint} close={() => setOpen(false)} names={all?.names || {}} /> : null}
  </div>;
}

function Shop({ c, g, file, slots, paint, close, names }: { c: Car; g: Garage; file: string; slots: XSlot[]; paint: boolean; close: () => void; names: Record<string, string> }) {
  const st = useS(), cl = pendingOf(st), pics = useLocal('parts');
  const [cat, setCat] = useState('');
  const [slot, setSlot] = useState('');
  const [sel, setSel] = useState<string | null | undefined>(undefined);    // the part clicked, not applied yet
  const [peek, setPeek] = useState<string | null | undefined>(undefined);  // the part pointed at
  const [q, setQ] = useState('');
  const exp = !!cl?.garageExp, live = exp && !!c.modEdit;
  const picks = (cl?.dirty ? cl.garage?.mods?.[c.key] : undefined) || {};
  const finishPick = cl?.dirty ? cl.garage?.finish?.[c.key] : undefined;
  const send = (m: Record<string, unknown>) => tell({ sg: 'garage-edit', file, key: c.key, ...m });
  const name = (p: string | null, i: number) => p === null ? t('None') : g.mods?.names?.[p] || names[p] || `${t('Option')} ${num(i + 1)}`;
  // a part the car's model doesn't list for the slot (another car's, or a slot it doesn't have): forced
  const own3d = useOwners(), carName = (p: string | null) => { const m = p && own3d.owners[p]; return (m && own3d.names[m]) || t('Another car’s'); };
  const own = (sl: XSlot, p: string | null) => !!sl.mine && (p === null ? !!sl.nullable && sl.mine !== null : sl.mine.includes(p));
  const cats: Cat[] = [...(paint ? [['paint', 'Paint finish', 'palette', [], HOME] as Cat] : []),
    ...CATS.filter(x => slots.some(s => x[3].includes(s.slot)))];
  const other = slots.filter(x => !CATS.some(y => y[3].includes(x.slot)));
  if (other.length) cats.push(['other', 'Other parts', 'wrench', other.map(x => x.slot), HOME]);
  const C = cats.find(x => x[0] === cat), S = slots.find(x => x.slot === slot && C?.[3].includes(x.slot));
  const had = (s: string) => c.mods?.slots?.[s]?.part ?? null;
  const cur = (s: string) => s in picks ? picks[s] : had(s);
  const look = S && REAR.has(S.slot) ? BACK_VIEW : C?.[4] || HOME;
  const back = () => { if (S) { setSlot(''); setSel(undefined); setPeek(undefined); setQ(''); } else if (C) setCat(''); else close(); };
  useEffect(() => {      // the page under the Studio doesn't scroll while it's open
    document.documentElement.classList.add('stx-on'); return () => document.documentElement.classList.remove('stx-on');
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); back(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  });

  // the car as it would look: what is applied, with the part tried in the open slot on top
  const tried = S ? (peek !== undefined ? peek : sel) : undefined;
  const shown: Record<string, string | null> = Object.fromEntries(slots.flatMap(x => {
    const p = S && x.slot === S.slot && tried !== undefined ? tried : x.slot in picks ? picks[x.slot] : c.mods?.slots && x.slot in c.mods.slots ? had(x.slot) : undefined;   // the save's none is none, not the configuration's part
    return p === undefined ? [] : [[x.slot, p]];
  }));

  // what isn't a shape, by name, for the 3D view: finishes, tints, flames, the paint finish tried or applied, the rim size
  const nm = (p: string | null | undefined) => p ? g.mods?.names?.[p] || names[p] || null : null;
  const fins = g.paintFinishes?.items || [], finNow = C?.[0] === 'paint' && peek !== undefined ? peek : C?.[0] === 'paint' && sel !== undefined ? sel : finishPick || c.paintFinish?.item;
  const rimN = sizeOf(nm(shown.wheel_rim_size)), rim0 = sizeOf(nm(had('wheel_rim_size')));
  const dress = { names: Object.fromEntries(Object.entries(shown).filter(([k]) => LOOK_SLOT(k)).map(([k, p]) => [k, nm(p)])),
    finish: finNow && finNow !== c.paintFinish?.item ? fins.find(f => f.item === finNow)?.name || 'flip' : null,
    // shortcut: a size step is taken as 1.5% of the rim (the game's sizes aren't in the data); upgrade with the real table
    rim: rimN != null && rim0 != null ? Math.min(1.3, Math.max(0.75, 1 + (rimN - rim0) * 0.015)) : 1 };

  const count = (x: Cat) => x[0] === 'paint' ? (finishPick ? 1 : 0) : x[3].filter(s => s in picks).length;
  let body;
  if (!C) body = <ul className="stx-list">{cats.map(x => <li key={x[0]}>
    <button onClick={() => setCat(x[0])}><Icon n={x[2]} /><span>{t(x[1])}</span>{count(x) ? <span className="stu-n">{num(count(x))}</span> : null}<Icon n="chevron-right" /></button>
  </li>)}</ul>;
  else if (C[0] === 'paint') {
    const now = finishPick || c.paintFinish?.item || null, want = sel !== undefined ? sel : now;
    body = <>
      {c.paintFinish?.edit ? null : <p className="car-note">{t('This car’s paint finish can’t be changed here.')}</p>}
      <div className="stx-grid" onMouseLeave={() => setPeek(undefined)}>{(g.paintFinishes?.items || []).map(x =>
        <button key={x.item} className={'stx-o' + (x.item === want ? ' is-sel' : '')} aria-pressed={x.item === want} onClick={() => setSel(x.item)}
          onMouseEnter={() => setPeek(x.item)} onFocus={() => setPeek(x.item)}>
          <span className="stx-sw" style={{ background: finishSwatch(x.name) }} /><b>{x.name || t('Colour shift') + (x.seenOn?.[0] ? ' · ' + x.seenOn[0] : '')}</b>
          {x.item === c.paintFinish?.item ? <small>{t('In your save')}</small> : x.item === finishPick ? <small className="is-on">{t('Applied')}</small> : null}
        </button>)}</div>
      <Apply can={exp && !!c.paintFinish?.edit && sel !== undefined && sel !== now} undo={!!finishPick}
        apply={() => { send({ finish: sel }); setSel(undefined); }} reset={() => { send({ finish: null }); setSel(undefined); }} />
    </>;
  } else if (!S) {
    const li = (x: XSlot) => { const p = cur(x.slot);
      return <li key={x.slot}><button onClick={() => setSlot(x.slot)} onMouseEnter={() => setPeek(undefined)}>
        <span className="stx-sl"><span>{t(x.label || x.slot)}</span><small>{x.slot in picks ? <i className="stu-dot" /> : null}{name(p, (x.options || []).indexOf(p as string))}</small></span>
        <Icon n="chevron-right" />
      </button></li>; };
    const inCat = slots.filter(x => C[3].includes(x.slot)), mineS = inCat.filter(x => x.mine), noS = inCat.filter(x => !x.mine);
    body = <>
      {mineS.length ? <ul className="stx-list">{mineS.map(li)}</ul> : null}
      {noS.length ? <section>
        <h3 className="stx-sec is-oth"><Icon n="sign-caution" />{t('Slots this car doesn’t have')}</h3>
        <p className="stx-sub">{t('Other cars have these. A part put here is forced and may not show in the game.')}</p>
        <ul className="stx-list">{noS.map(li)}</ul>
      </section> : null}
    </>;
  }
  else {
    const now = cur(S.slot), h = had(S.slot), want = sel !== undefined ? sel : now;
    const opts = [...(S.nullable ? [null] : []), ...(S.options || []).filter(p => p !== REAR_NONE || p === h)];
    const list = opts.map((p, i) => ({ p, n: name(p, i) })).sort((a, b) => (a.p === null ? -1 : b.p === null ? 1 : 0) || coll.compare(a.n, b.n));
    const ql = q.trim().toLowerCase(), vis = ql ? list.filter(x => (x.n + ' ' + (own(S, x.p) ? '' : carName(x.p))).toLowerCase().includes(ql)) : list;   // by part or by car
    body = <>
      {!S.mine ? <p className="note warn">{t('This car’s model has no such slot: a part here is forced and may not show in the game.')}</p>
        : null}
      {list.length > MANY ? <label className="stx-q"><Icon n="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search a part or a car')} aria-label={t('Search')} />{q ? <button type="button" className="stx-qx" aria-label={t('Clear')} onClick={() => setQ('')}><Icon n="x" /></button> : null}</label> : null}
      {(() => {
        const tile = (x: { p: string | null; n: string }) => {
          const img = S.slot === 'plate_front_rear' && x.p ? g.mods?.plates?.[x.p]?.img && '../' + g.mods.plates[x.p].img!.replace(/^\.?\//, '') : x.p ? pics(x.p)?.pic : undefined;
          const try_ = () => { setPeek(x.p); prefetch(c.model, x.p); };
          const sw = !img && x.p ? swatch(S.slot, x.n) : null;
          return <button key={x.p ?? 'none'} className={'stx-o' + (x.p === want ? ' is-sel' : '')} aria-pressed={x.p === want}
            onMouseEnter={try_} onFocus={try_} onClick={() => setSel(x.p)}>
            <span className="stx-pic" style={sw?.bg ? { background: sw.bg } : undefined}>{img ? <img src={img} alt="" loading="lazy" /> : sw?.txt ? <b className="stx-big">{sw.txt}</b> : sw ? null : x.p ? <PartShot model={c.model} part={x.p} fallback={<Icon n={C[2]} />} /> : <Icon n="x" />}</span>
            <b>{x.n}</b>
            {x.p === h ? <small>{t('In your save')}</small> : x.p === now ? <small className="is-on">{t('Applied')}</small> : !own(S, x.p) && x.p && !SHARED(S.slot) ? <small className="stx-oth">{carName(x.p)}</small> : null}
          </button>;
        };
        // the car's own parts (what its model is sold with in the game), then every other car's (forced)
        // the shop's shared options (finishes, tints, flames, engine, wheel size, plate parts...) are the same on every car
        // under other words: one of each name, the car's own first
        const base = vis.filter(x => x.p === null || own(S, x.p)), seen = new Set(base.map(x => x.n.toLowerCase()));
        const more = vis.filter(x => {
          if (x.p === null || own(S, x.p)) return false;
          if (!SHARED(S.slot)) return true;
          const k = x.n.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k); return true;
        }), shared = SHARED(S.slot);
        return <div onMouseLeave={() => setPeek(undefined)} className="stx-secs">
          {base.length ? <section>
            <h3 className="stx-sec"><Icon n="car" />{t('This car’s parts')}<span>{num(base.filter(x => x.p !== null).length)}</span></h3>
            <p className="stx-sub">{t('Made for this car in the game.')}</p>
            <div className="stx-grid">{base.map(tile)}</div>
          </section> : null}
          {more.length ? <section>
            <h3 className="stx-sec is-oth"><Icon n="sign-caution" />{t(shared ? 'More options of the game' : 'Parts from other cars')}<span>{num(more.length)}</span></h3>
            <p className="stx-sub">{t(shared ? 'The game doesn’t offer these on this car: they are forced and may not show in the game.' : 'Made for another car: forced onto this one. They may sit wrong or not show in the game. The car each comes from is under its name.')}</p>
            <div className="stx-grid">{more.map(tile)}</div>
          </section> : null}
        </div>;
      })()}
      <Apply can={live && sel !== undefined && sel !== now} undo={S.slot in picks}
        apply={() => { send({ mods: { [S.slot]: sel }, force: !own(S, sel ?? null) }); setSel(undefined); }} reset={() => { send({ mods: { [S.slot]: 'reset' } }); setSel(undefined); }} />
    </>;
  }

  const crumb = S ? t(S.label || S.slot) : C ? t(C[1]) : t('Parts and paint');
  const all = Object.keys(picks).length + (finishPick ? 1 : 0);
  return <div className="stx" role="dialog" aria-modal="true" aria-label={t('Studio')}>
    <header className="stx-top">
      <button className="chip" onClick={close}><Icon n="x" />{t('Close')}</button>
      <div className="stx-car"><small>{c.label}</small><b>{t('Studio')}</b></div>
      {all ? <span className="stx-all">{t('{0} changes', num(all))}</span> : null}
      <label className="chip sw"><input type="checkbox" role="switch" checked={exp} onChange={e => send({ exp: e.target.checked })} />{t('Experimental')}</label>
    </header>
    <div className="stx-b">
      <div className="stx-3d">
        <Car3D model={c.model} words={c.mods?.words} parts={shown} look={look} dress={dress} />
        {S && tried !== undefined && tried !== cur(S.slot) ? <p className="stx-try"><Icon n="eye" />{t('Trying: {0}', name(tried, (S.options || []).indexOf(tried as string)))}</p> : null}
      </div>
      <aside className="stx-p">
        <div className="stx-h">
          {C ? <button className="stx-bk" onClick={back} aria-label={t('Back')}><Icon n="chevron-right" className="flip" /></button> : null}
          <h2>{crumb}</h2>
        </div>
        {!exp ? <p className="note warn">{t('Changing parts and paint is experimental and not tested on a PS5. Turn on Experimental to pick them, and keep a backup of your save.')}</p> : null}
        <div className="stx-scroll">{body}</div>
      </aside>
    </div>
  </div>;
}

function Apply({ can, undo, apply, reset }: { can: boolean; undo: boolean; apply: () => void; reset: () => void }) {
  return <div className="stx-foot">
    {undo ? <button className="chip" onClick={reset}><Icon n="undo" />{t('Put back the part in your save')}</button> : <span />}
    <button className="btn pri" disabled={!can} onClick={apply}><Icon n="check" />{t('Apply')}</button>
  </div>;
}
