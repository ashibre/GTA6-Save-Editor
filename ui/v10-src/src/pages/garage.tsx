// Garage: the cars Lucia and Jason own (GET /api/garage), a card each: the game's picture of it (ui/local), else the
// classic page's (ui/art/vehicles, from GTA Wiki), else its class icon, its class, plate, where it is
// parked, whose it is (only a car registered to Lucia or Jason: most are shared) and its performance bars (perf.ts),
// with a filter by class.
// Customize opens the classic Garage on that car (its workshop: plate, upgrades, parts, paint); adding, moving and
// removing cars, and the properties, stay the classic section's (Add a car, More garage options).
import { useState, useEffect } from 'react';
import { useS, set, slotOf, pendingOf } from '../store';
import { t, num, money } from '../i18n';
import { tell } from '../bridge';
import { useSlotApi } from '../detail';
import { useLocal, vehiclePic } from '../art';
import { usePerf, type Levels } from '../perf';
import { Studio } from './studio';
import { PageHead, Chip, Empty, Icon, Avatar } from '../blocks/blocks';
import type { Who } from '../types';

export interface Car { model: string; key: string; label: string; where: string; property?: string | null; spotId?: string | null;
  owner?: Who | null; plate?: string | null; modded?: boolean; perf?: Levels | null;
  plateEdit?: boolean; plateWhy?: string | null; upgradeWhy?: string | null; callOnly?: boolean; upgradeEdit?: boolean; upgrades?: { installed?: string[]; canAdd?: string[]; blocked?: string[] } | null;
  installedParts?: string[]; repairCost?: number | null; modEdit?: boolean;
  mods?: { words?: string[]; slots?: Record<string, { part: string | null }> } | null; paintFinish?: { item: string | null; name?: string; edit?: boolean } | null }
export interface Garage { failed?: string; problem?: string | null; vehicles?: Car[]; freeSpots?: number;
  properties?: { id: string; label: string }[]; catalogue?: { model: string; name?: string; class?: string }[];
  mods?: { models?: Record<string, Slot[]>; names?: Record<string, string>; addModels?: string[]; slots?: { slot: string; label?: string }[]; groups?: Record<string, string>; plates?: Record<string, { name: string; img?: string }> };
  paintFinishes?: { items?: { item: string; name?: string; shift?: boolean; shop?: boolean; seenOn?: string[] }[] } }
export interface Slot { slot: string; label?: string; options?: string[]; nullable?: boolean; stock?: string[] }

// a class as the classic Garage names it (gaClass), and its icon (gaIcon)
const TRUCKS = new Set(['Trucks', 'Pickups', 'Vans', 'Industrial', 'Utility', 'Trailers', 'Transport Vehicles']);
const className = (c: string) => c === 'Sports' ? 'Sports cars' : c;
const classIcon = (c?: string) => c === 'Bikes' ? 'bike' : c === 'Aircraft' ? 'plane' : c === 'Watercraft' ? 'boat' : c && TRUCKS.has(c) ? 'truck' : 'car';

// the make in a picture's full name: its words that aren't the car's ("'88 Pfister Comet", "'88 Comet": Pfister)
const make = (full: string, label: string) => { const l = new Set(label.toLowerCase().split(/\s+/)); return full.split(/\s+/).filter(w => !l.has(w.toLowerCase())).join(' '); };

// the classic Garage in the frame: on a car's spot with its workshop open, or on Add a car, or as it was
function classic(file: string, m: { spot?: string; sub?: 'add' } = {}) {
  set({ page: 'garage-classic' });
  tell({ sg: 'garage-car', file, ...m });
}

export function Garage() {
  const st = useS(), s = slotOf(st), g = useSlotApi<Garage>('/api/garage'), mine = useLocal('vehicles'), perf = usePerf();
  const [only, setOnly] = useState('');
  const lead = t('The cars Lucia and Jason own, in the garage each one is parked in. Customize a car to change its plate, upgrades, parts and paint.');
  const more = s ? <>
    <Chip onClick={() => classic(s.file, { sub: 'add' })}><Icon n="plus" />{t('Add a car')}</Chip>
    <Chip onClick={() => classic(s.file)}><Icon n="car" />{t('More garage options')}</Chip></> : null;
  if (!g) return <><PageHead id="garage" lead={lead} /><Empty icon="spinner" title={t('Reading the save…')} /></>;
  if (g.failed || g.problem) return <><PageHead id="garage" lead={lead} /><div className="presets">{more}</div>
    <Empty icon="car" title={t('The garage of this save can’t be read here. Open More garage options.')} /></>;
  const cars = g.vehicles || [], place = new Map((g.properties || []).map(p => [p.id, p.label]));
  const cat = new Map((g.catalogue || []).map(c => [c.model, c])), cls = (c: Car) => cat.get(c.model)?.class || '';
  const classes = [...new Set(cars.map(cls).filter(Boolean))].sort((a, b) => t(className(a)).localeCompare(t(className(b))));
  const shown = only && classes.includes(only) ? only : '';
  const where = (c: Car) => c.property ? place.get(c.property) || '' : '';
  // one grid, by garage name; the cars in none (in storage: called with the phone) last
  const sorted = cars.filter(c => !shown || cls(c) === shown).sort((a, b) => !where(a) ? 1 : !where(b) ? -1 : where(a).localeCompare(where(b)));
  return <>
    <PageHead id="garage" lead={lead} />
    <div className="presets">
      <span className="gc-count">{t('{0} cars', num(cars.length))} · {t('{0} free spots', num(g.freeSpots || 0))}</span>
      {more}
    </div>
    {classes.length > 1 ? <div className="gc-filter" role="group" aria-label={t('Class')}>
      <button aria-pressed={!shown} onClick={() => setOnly('')}><Icon n="grid" />{t('All')} <small>{num(cars.length)}</small></button>
      {classes.map(k => <button key={k} aria-pressed={shown === k} onClick={() => setOnly(k)}>
        <Icon n={classIcon(k)} />{t(className(k))} <small>{num(cars.filter(c => cls(c) === k).length)}</small></button>)}
    </div> : null}
    {!cars.length ? <Empty icon="car" title={t('No cars in this save yet.')} /> : <div className="gc-grid">{sorted.map(c => {
      const lc = mine(c.model, c.label), pic = mine.ready ? lc?.pic || vehiclePic(cat.get(c.model)?.name, c.model) : '', w = where(c), bars = perf(c.model, c.perf), k = cls(c);
      const fix = () => /^[0-9a-f]{8}$/.test(c.key) ? set({ page: 'car', car: c.key }) : classic(s!.file, c.spotId ? { spot: c.spotId } : {});
      return <article key={c.key} className="card gc">
        <div className="gc-pic">{pic ? <img src={pic} alt="" loading="lazy" /> : mine.ready ? <Icon n={classIcon(k)} /> : null}
          {c.owner ? <span className={'gc-who is-' + c.owner}><Avatar who={c.owner} />{c.owner === 'jason' ? 'Jason' : 'Lucia'}</span> : null}
          {c.modded ? <span className="gc-mod">{t('Modded')}</span> : null}
        </div>
        <div className="gc-b">
          <div className="gc-top"><span className="gc-make">{lc ? make(lc.name, c.label) : ''}</span>{k ? <span className="gc-cls">{t(className(k))}</span> : null}</div>
          <b>{c.label}</b>
          <span className="gc-at" title={w ? undefined : t('Call it with the ScooterBrothers app.')}><Icon n={w ? 'pin' : 'phone'} />{w || t('In storage')}</span>
        </div>
        {bars ? <div className="gc-perf" title={t('An estimate, from the model’s handling and the upgrades fitted.')}>{bars.map(b =>
          <div key={b.k}><span><b>{t(b.label)}</b><em>{num(Math.round(b.now) / 10)}<small>/10</small></em></span><i><i style={{ width: b.now + '%' }} /></i></div>)}
          {c.plate ? <span className="plate">{c.plate}</span> : null}</div>
          : c.plate ? <span className="plate">{c.plate}</span> : null}
        <button className="gc-fix" onClick={fix} aria-label={t('Customize') + ' · ' + c.label}><Icon n="wrench" />{t('Customize')}</button>
      </article>;
    })}</div>}
  </>;
}

// --- one car's Customize page: its plate and performance upgrades (the classic workshop's, through the bridge:
// {sg: 'garage-edit'}), the parts it has, and the classic workshop for the rest (replace, remove, share, the Car Editor
// Studio's parts and paint)

// plates as the game lays them out (app.js gaLay, gaPlateProblem, gaParseHalves; garage.py PLATES): up to 3 letters or
// numbers left of the state emblem, up to 3 right of it, or a block of 7 or 8 across it
const HALF = 3, LEN = 8;
const lay = (l: string, r: string) => r.length > HALF ? (l + r).padStart(LEN) : l.padEnd(HALF) + '  ' + r.padStart(HALF);
const plateText = (l: string, r: string) => lay(l, r).replace(/ +$/, '');
const plateProblem = (l: string, r: string) => /[^A-Z0-9]/.test(l + r) ? 'A plate takes only the letters A to Z and the numbers 0 to 9.'
  : l.length > HALF || r.length > HALF + 2 || (r.length > HALF && l.length + r.length < LEN - 1) ? 'A plate takes up to 3 letters or numbers on each side of the state emblem, or 7 or 8 in one row across it.'
  : !l || (l === 'BOB' && r === 'RU') ? 'A plate needs 1 to 3 letters or numbers left of the state emblem, and takes up to 3 right of it.' : '';
function halves(p: string) {
  if (p.length === LEN && p[0] === ' ' && !p.slice(1).includes(' ')) p = p.slice(1);
  const m = /^([A-Z0-9]+)(?: +([A-Z0-9]+))?$/.exec(p);
  if (!m) return { l: '', r: '' };
  const n = m[1].length;
  return m[2] !== undefined ? { l: m[1], r: m[2] } : n > LEN ? { l: m[1], r: '' } : n > 2 * HALF ? { l: m[1].slice(0, HALF), r: m[1].slice(HALF) }
    : { l: m[1].slice(0, Math.max(0, n - HALF)), r: m[1].slice(Math.max(0, n - HALF)) };
}

// why a plate can't be changed (the classic page's GA_PLATE_WHY, the same texts so their translations apply)
const PLATE_WHY: Record<string, string> = {
  not_parked: 'Save Garage changes the plate of a car in one of your garage spots. This one stands somewhere else, such as a safehouse’s parking, so its plate is left as it is. Park it in a garage spot and save in the game, then you can change it.',
  no_record: 'This car has no car record yet, so it has no plate in the save. The game gives it one the first time it comes out. Park it in a garage and save in the game, then you can change it.',
  shared: 'Another car shares this car’s record, so Save Garage leaves its plate alone.',
  layout: 'This car’s record isn’t laid out the way the game writes one, so Save Garage leaves its plate alone.',
  called: 'This vehicle is parked as a ScooterBrothers call: its garage spot holds the road car it is called as, and only its record is this vehicle’s. Save Garage can’t change the plate of a called vehicle yet, so it leaves it alone.',
};

const UP: [string, string, string, Partial<Levels>][] = [
  ['turbo', 'Turbo', 'Forced induction for stronger acceleration', { induction: 'turbo' }],
  ['transmission', 'Transmission', 'Upgraded gearbox for quicker shifts', { transmission: 3 }],
  ['nitrous', 'Nitrous', 'Nitrous oxide boost system', {}],
];

export function CarPage() {
  const st = useS(), s = slotOf(st), g = useSlotApi<Garage>('/api/garage'), mine = useLocal('vehicles'), perf = usePerf();
  const c = g?.vehicles?.find(x => x.key === st.car), cl = pendingOf(st), draft = cl?.dirty ? cl.garage : undefined;
  const edit = (m: Record<string, unknown>) => s && c && tell({ sg: 'garage-edit', file: s.file, key: c.key, ...m });
  // the plate as typed, in its two halves; what the draft holds, else the save's
  const staged = draft?.plates?.[c?.key || ''], ups = new Set(draft?.upgrades?.[c?.key || ''] || []);
  const start = halves(staged ?? c?.plate ?? '');
  const [pl, setPl] = useState(start);
  const startKey = (staged ?? c?.plate ?? '') + '|' + (c?.key || '');
  useEffect(() => setPl(halves(startKey.split('|')[0])), [startKey]);
  const back = <button className="chip car-back" onClick={() => set({ page: 'garage' })}><Icon n="chevron-right" className="flip" />{t('Garage')}</button>;
  if (!g) return <>{back}<Empty icon="spinner" title={t('Reading the save…')} /></>;
  if (!c || !s) return <>{back}<Empty icon="car" title={t('No cars in this save yet.')} /></>;
  const place = (g.properties || []).find(p => p.id === c.property)?.label || '';
  const cat = (g.catalogue || []).find(x => x.model === c.model), k = cat?.class || '';
  const lc = mine(c.model, c.label), pic = mine.ready ? lc?.pic || vehiclePic(cat?.name, c.model) : '';
  const problem = plateProblem(pl.l, pl.r), typed = plateText(pl.l, pl.r), changed = !problem && typed !== (c.plate || '');
  const setPlate = (l: string, r: string) => {
    l = l.toUpperCase().replace(/[^A-Z0-9]/g, ''); r = r.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setPl({ l, r });
    if (!plateProblem(l, r)) edit({ plate: plateText(l, r) });
  };
  const installed = new Set(c.upgrades?.installed || []), can = c.upgrades?.canAdd || [];
  const lv: Levels = { ...(c.perf || {}) };
  for (const [id, , , add] of UP) if (installed.has(id) || ups.has(id)) Object.assign(lv, add);
  const now = perf(c.model, lv), base = perf(c.model, c.perf);
  const away = c.plateWhy === 'not_parked' && c.upgradeWhy === 'not_parked';
  const toggle = (id: string) => { const n = new Set(ups); if (n.has(id)) n.delete(id); else n.add(id); edit({ upgrades: [...n] }); };
  return <>
    {back}
    <section className="card car-card">
      <div className="car-top">
        <div className="gc-pic car-pic">{pic ? <img src={pic} alt="" /> : mine.ready ? <Icon n={classIcon(k)} /> : null}
          {c.modded ? <span className="gc-mod">{t('Modded')}</span> : null}</div>
        <div className="car-id">
          <div className="gc-top"><span className="gc-make">{lc ? make(lc.name, c.label) : ''}</span>{k ? <span className="gc-cls">{t(className(k))}</span> : null}</div>
          <h1>{c.label}</h1>
          <div className="car-meta">
            <span className="gc-at"><Icon n={place ? 'pin' : 'phone'} />{place || t('In storage')}</span>
            {c.owner ? <span className="gc-at"><Avatar who={c.owner} />{c.owner === 'jason' ? 'Jason' : 'Lucia'}</span> : null}
            {c.repairCost ? <span className="gc-at"><Icon n="wrench" />{t('Repair: {0}', money(c.repairCost))}</span> : null}
          </div>
          {now ? <div className="gc-perf car-perf" title={t('An estimate, from the model’s handling and the upgrades fitted.')}>{now.map(b => {
            const was = base?.find(x => x.k === b.k)?.now ?? b.now;
            return <div key={b.k}><span><b>{t(b.label)}</b><em>{num(Math.round(b.now) / 10)}<small>/10</small>{b.now > was ? <small className="car-up"> +{num(Math.round(b.now - was) / 10)}</small> : null}</em></span>
              <i><i style={{ width: was + '%' }} />{b.now > was ? <i className="car-gain" style={{ width: (b.now - was) + '%' }} /> : null}</i></div>;
          })}</div> : null}
        </div>
      </div>

      <div className="car-grid">
        <div className="car-blk">
          <h2>{t('Performance upgrades')}</h2>
          <div className="car-ups">{UP.map(([id, name, what]) => {
            const has = installed.has(id), on = ups.has(id), ok = !!c.upgradeEdit && can.includes(id);
            return <button key={id} className={'car-upt' + (has ? ' is-has' : on ? ' is-on' : '')} aria-pressed={has || on} disabled={has || !ok}
              title={t(what)} onClick={() => toggle(id)}>
              <Icon n={has || on ? 'check' : ok ? 'plus' : 'lock'} />
              <b>{t(name)}</b>
              {/* a car out of a garage spot: one note below says why, not each tile */}
              {has || on || ok || c.upgradeWhy !== 'not_parked' ? <small>{has ? t('Installed') : on ? t('Added') : ok ? t('Add') : t('Not available for this car')}</small> : null}
            </button>;
          })}</div>
          {c.upgradeWhy === 'not_parked' && !away ? <p className="car-why"><Icon n="lock" />{t('Upgrades are added only to a car parked in one of your garage spots. Park it there and save in the game, then you can add them.')}</p> : null}
        </div>
        <div className="car-blk">
          <h2>{t('License plate')}</h2>
          {c.plateEdit ? <>
            <div className="car-plate">
              <input aria-label={t('License plate') + ' 1'} value={pl.l} maxLength={3} onChange={e => setPlate(e.target.value, pl.r)} spellCheck={false} autoComplete="off" />
              <span className="car-emblem" aria-hidden="true" />
              <input aria-label={t('License plate') + ' 2'} value={pl.r} maxLength={5} onChange={e => setPlate(pl.l, e.target.value)} spellCheck={false} autoComplete="off" />
            </div>
            {problem ? <p className="car-err" role="alert">{t(problem)}</p> : null}
            {changed || staged || problem ? <button className="chip" onClick={() => { edit({ plate: null }); setPl(halves(c.plate || '')); }}><Icon n="undo" />{t('Undo')}</button> : null}
          </> : <>
            {c.plate ? <span className="plate car-plate-ro">{c.plate}</span> : null}
            {away ? null : <p className="car-why"><Icon n="lock" />{t(PLATE_WHY[c.callOnly && c.plateWhy === 'layout' ? 'called' : c.plateWhy || ''] || 'This car’s plate can’t be changed here.')}</p>}
          </>}
        </div>
      </div>
      {/* out of a garage spot: plate and upgrades locked for the same reason, said once */}
      {away ? <p className="car-why car-away"><Icon n="lock" />{t('This car isn’t in a garage spot (for example, it’s at a safehouse’s parking), so its plate and upgrades stay as they are. Park it in a garage spot and save in the game to change them. The Studio’s parts and paint can be changed anywhere.')}</p> : null}

      <div className="car-foot">
        <Studio c={c} g={g} file={s.file} />
        {c.installedParts?.length ? <div className="car-parts"><span className="car-pl">{t('Other installed parts')}</span>{c.installedParts.map(x => <span key={x} className="tag">{t(x)}</span>)}</div> : null}
      </div>
    </section>

  </>;
}
