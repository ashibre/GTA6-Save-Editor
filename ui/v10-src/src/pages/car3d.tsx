// The Car Editor Studio's 3D view, as the game's mod shop fits a car: its closest game configuration, then each part
// picked put on where the game puts it, the parts it replaces taken off and the mounts it needs added (../garage3d.js
// assemble, from the game's own part data), parts modelled on another car (most rims) fitted on this one
// (foreignFiles). The files: the high-detail Save Garage 3D assets kept on this computer (tools/v10_local_cars3d.py:
// ui/local/cars3d, git-ignored; a car's data read only when it's shown), so no website is needed. Drawn by the classic page's Showroom (../viewer3d.js), whose
// caches keep every file and model read: a change loads only the new part's files, and hovering a part (prefetch)
// reads them before the click.
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { applyLook, type Look } from './look3d';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Kit = { V: any; G: any; T: any; idx: { format: string; mod_slots: Record<string, string>; owners: Record<string, string>; names?: Record<string, string> } } | null;
const BASE = new URL('../local/cars3d/', location.href).href;
const url = (p: string) => new URL(p, location.href).href;
let kit: Promise<Kit> | null = null;
const loadKit = () => kit ||= Promise.all([
  import(/* @vite-ignore */ url('../viewer3d.js')), import(/* @vite-ignore */ url('../garage3d.js')),
  fetch(BASE + 'index.json').then(r => r.ok ? r.json() : null), import(/* @vite-ignore */ ['th', 'ree'].join('')),   // three: the page's import map
]).then(([V, G, idx, T]) => idx ? { V, G, T, idx } : null).catch(() => null);
// a car of the 3D assets (cars/<model hash>.json), read once when first shown, or null
const cars: Record<string, Promise<any>> = {};
const carOf = (k: NonNullable<Kit>, h: string) => cars[h] ||= fetch(BASE + 'cars/' + h + '.json').then(r => r.ok ? r.json() : null)
  .then(x => x ? k.G.readGarage({ format: k.idx.format, mod_slots: k.idx.mod_slots, vehicles: { [h]: x } }, BASE)[h] || null : null).catch(() => null);

// the game's joaat hash, as the manifest keys a mod slot by its name's
export function joaat(s: string) {
  let h = 0;
  for (const c of new TextEncoder().encode(s.toLowerCase())) { h = (h + c) >>> 0; h = (h + (h << 10)) >>> 0; h = (h ^ (h >>> 6)) >>> 0; }
  h = (h + (h << 3)) >>> 0; h = (h ^ (h >>> 11)) >>> 0; h = (h + (h << 15)) >>> 0;
  return h.toString(16).padStart(8, '0');
}
// the car a part is modelled on: this one, else the one the index names
const ownerOf = (k: NonNullable<Kit>, v: any, model: string, part: string) => v?.mods?.[part] ? model : k.idx.owners[part];
const filesOf = (v: any, part: string) => (v?.mods?.[part]?.pieces || []).map((k: string) => v.tiers.hd?.pieces[k]?.hd || v.tiers.hd?.pieces[k]?.src || v.tiers.web.pieces[k]?.hd || v.tiers.web.pieces[k]?.src).filter(Boolean);

// the mod slot of each piece file a car has (its address: slot name), to find a part's meshes once loaded
const slotOfFile = (k: NonNullable<Kit>, v: any, out: Record<string, string>) => {
  const slot: Record<string, string> = {};          // piece: slot, by the parts that show it (most wheel pieces name no part)
  for (const m of Object.values<any>(v?.mods || {})) for (const key of m.pieces || []) slot[key] ||= k.idx.mod_slots[m.slot];
  for (const [key, w] of Object.entries<any>(v?.tiers?.web?.pieces || {})) {
    const n = slot[key] || (w.role === 'brake' ? 'calipers' : ''), h = v.tiers.hd?.pieces?.[key];
    if (n) for (const s of [w.src, w.hd, h?.src, h?.hd]) if (s?.url) out[s.url] = n;
  }
  return out;
};
// slots that change no shape: drawn on the loaded car (look3d.ts), never a reload
export const LOOK_SLOT = (s: string) => /^respray_|^light_tint_/.test(s) || s === 'exhaust_vfx' || s === 'wheel_rim_size';

// the car each part of the 3D assets is modelled on ({part: model hash}), once read
// and the cars' names ({model hash: display name})
export function useOwners() {
  const [o, setO] = useState<{ owners: Record<string, string>; names: Record<string, string> }>({ owners: {}, names: {} });
  useEffect(() => { let live = true; loadKit().then(k => { if (live && k) setO({ owners: k.idx.owners, names: k.idx.names || {} }); }); return () => { live = false; }; }, []);
  return o;
}

// a still picture of a part, drawn from its own 3D files (the classic page's Thumbs: one hidden renderer, one at a
// time, each part once), only when its tile comes on screen; null while drawing or when the part has no 3D file
let thumbs: any = null;
export function PartShot({ model, part, fallback }: { model: string; part: string; fallback: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null), [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let live = true;
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      loadKit().then(async k => {
        if (!k || !live) return;
        const o = ownerOf(k, await carOf(k, model), model, part), v = o && await carOf(k, o);
        const files = v ? k.G.partFiles(v, part) : [];   // its pieces, else its decal
        if (!files.length || !live) return;
        thumbs ||= new k.V.Thumbs(160);
        const u = await thumbs.shot(o + ':' + part, files.slice(0, 16));
        if (live && u) setSrc(u);
      });
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => { live = false; io.disconnect(); };
  }, [model, part]);
  return <span ref={ref} className="stx-shot">{src ? <img src={src} alt="" /> : fallback}</span>;
}

// read a part's files ahead (a hovered option), so picking it draws at once
export function prefetch(model: string, part: string | null) {
  if (!part || !kit) return;
  kit.then(async k => {
    if (!k) return;
    const o = ownerOf(k, await carOf(k, model), model, part), v = o && await carOf(k, o);
    for (const s of filesOf(v, part)) k.V.fetchModel(s).catch(() => {});
  });
}

// model: the car's hash; words: its record's part words; parts: {slot name: part, or null for none} for every slot whose
// part is known (a slot left out keeps the configuration's own)
// look: where the camera looks from, as a direction from the car's centre (a category's view); null: as it stands
// dress: the look's names (finishes, tints, flames), the paint finish's name and the rim size's scale
export function Car3D({ model, words, parts, look = null, dress }: { model: string; words?: string[]; parts: Record<string, string | null>; look?: number[] | null; dress: Look }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<any>(null), framed = useRef(false);
  const [car, setCar] = useState<{ o: any; tags: (string | null)[]; zones: Record<string, string[]> } | null>(null);
  const [k, setK] = useState<Kit | undefined>(undefined);
  const [msg, setMsg] = useState('Loading the 3D model…');
  const [v, setV] = useState<any>(undefined);
  useEffect(() => { let live = true; loadKit().then(async x => { if (!live) return; setK(x); setV(x ? await carOf(x, model) : null); }); return () => { live = false; }; }, [model]);
  useEffect(() => () => { view.current?.dispose(); view.current = null; }, []);
  const key = JSON.stringify(Object.entries(parts).filter(([s]) => !LOOK_SLOT(s)));
  useEffect(() => {
    if (!k || !v?.configs || !Object.keys(v.configs).length || !host.current) return;
    const { V, G } = k, ctl = new AbortController();
    view.current ||= new V.Showroom(host.current, { quality: 'hd' });
    (async () => {
      const mods: Record<string, string> = {}, clear: string[] = [], other: [any, string][] = [];
      for (const [slot, p] of Object.entries(parts)) {
        if (LOOK_SLOT(slot)) continue;
        const h = joaat(slot);
        if (p === null) { clear.push(h); continue; }
        const o = ownerOf(k, v, model, p);
        if (o === model) mods[h] = p;
        else if (o) { const ov = await carOf(k, o); if (ov) { clear.push(h); other.push([ov, p]); } }
      }
      // the HD body and each piece's own HD file, never a configuration's whole-car file, whose pieces can't be told apart
      const v2 = { ...v, configs: Object.fromEntries(Object.entries<any>(v.configs).map(([n, c]) => [n, { ...c, hd: null }])) };
      const asm = G.assemble(v2, G.closestConfig(v2, words || []), 'hd', { mods, clear, words: other.map(x => x[1]) });
      if (!asm) throw new Error('none');
      const all = [...(asm.parts || []), ...other.map(x => x[1])];
      const more = other.flatMap(([ov, p]) => G.foreignFiles(ov, p, asm.tier, all));
      if (ctl.signal.aborted) return;
      if (!framed.current) setMsg('Loading the 3D model…');
      const files = [...asm.files, ...more], at: Record<string, string> = {};
      for (const c of [v, ...other.map(x => x[0])]) slotOfFile(k, c, at);
      const o = await view.current.loadAssembly({ ...asm, files }, { signal: ctl.signal, keepView: framed.current });
      // a stock part that is the body's own (a bonnet, a bumper): the body nodes a part of its slot would take off (by
      // bone, as the HD body hides them), so a finish reaches it
      const zones: Record<string, string[]> = {};
      if (v.hdcar) for (const [p, m] of Object.entries<any>(v.mods || {})) {
        const n = k.idx.mod_slots[m.slot];
        if (n && !zones[n]) zones[n] = G.hdHidden(v.hdcar, [p], []).map((x: string) => k.T.PropertyBinding.sanitizeNodeName(x));
      }
      setCar({ o, tags: files.map((f: any) => at[f.src?.url] || null), zones });
    })().then(() => {
        const x = view.current;
        if (x && !framed.current) { x.setSpin(false); x.resize(); x.frame(); back(x); framed.current = true; }
        setMsg('');
      })
      .catch((e: any) => { if (e?.name !== 'AbortError') setMsg('The 3D model didn’t load.'); });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, v, key]);
  // the look, on the car loaded; again when it changes, without a reload
  const dressKey = JSON.stringify(dress);
  useEffect(() => {
    if (!car || !k || !view.current) return;
    return applyLook(k.T, view.current, car.o, car.tags, dress, car.zones);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [car, dressKey]);
  // the camera glides to the view asked for, at the distance it has
  const lookKey = look?.join(',') || '';
  useEffect(() => {
    const x = view.current;
    if (!look || !x || !framed.current) return;
    // round the car, not through it: the direction turns (lifted half way, so front to back goes over the top)
    const T = x.camera.position.constructor, tg = x.controls.target, off = x.camera.position.clone().sub(tg), len = off.length();
    const from = off.normalize(), to = new T(...look).normalize();
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => {
      const a = Math.min(1, (now - t0) / 450), e = a * a * (3 - 2 * a);
      const d = from.clone().lerp(to, e); d.y += Math.sin(Math.PI * e) * 0.35 * (1 - from.dot(to)) / 2;
      x.camera.position.copy(tg).add(d.normalize().multiplyScalar(len)); x.controls.update(); x.render?.();
      if (a < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookKey, msg]);
  const none = k === null || v === null || (v && !Object.keys(v.configs || {}).length);
  return <div className="stu-3d">
    <div ref={host} className="stu-3d-c" />
    {none ? <p className="stu-3d-m">{t('No 3D model of this car on this computer.')}</p> : msg ? <p className="stu-3d-m">{t(msg)}</p> : null}
  </div>;
}

// the Showroom frames the car's bounding sphere, so its near corner fills a wide, short view: the camera steps back
const back = (x: any) => {
  const off = x.camera.position.clone().sub(x.controls.target).multiplyScalar(1.7);
  x.camera.position.copy(x.controls.target).add(off); x.controls.update();
  x.home = { target: x.controls.target.clone(), position: x.camera.position.clone() };
};
