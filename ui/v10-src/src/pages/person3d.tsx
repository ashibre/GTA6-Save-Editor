// Lucia or Jason in 3D, dressed as asked: the Wardrobe's own viewer (../wardrobe/viewer.js and lighting.js: the game's
// bodies, clothes, hair, standing pose and idle animation), with this page's controls. The list of the 3D files and
// what is worn come from the classic page in the frame (ui/app.js window.sgHost). Display only: nothing here is an edit.
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { Icon } from '../blocks/blocks';
import type { Who } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
const url = (p: string) => new URL(p, location.href).href;
const load = (p: string) => import(/* @vite-ignore */ url(p)) as Promise<any>;
const frameHost = () => (document.getElementById('classic') as HTMLIFrameElement | null)?.contentWindow as any;
export const sgHost = (): any => { try { return frameHost()?.sgHost?.() || null; } catch { return null; } };

// what the character has on in the save (ids), for the pages that only show them
async function wornNow(H: any, who: Who): Promise<string[]> {
  for (let i = 0; i < 40; i++) {
    const c = (await H.outfitEditor())?.characters?.find((x: any) => x.key === who);
    if (c) return [...(c.current?.kits || []).map((k: any) => k.id), ...(c.current?.wornElsewhere || [])];
    await new Promise(r => setTimeout(r, 250));                       // being read by the classic page
  }
  return [];
}

// an outfit with nothing on the chest or hips is shown over plain underwear: in this view only, never in the outfit
const BARE = ['c0c41438', 'cea5ad51', 'de83cfed', '5de8bb60'];
const TIGHTS = '9583343f';                                        // the game's layer for tights: they cover nothing
const UNDER: Record<Who, [string, string][]> = { lucia: [['top', 'c83cacb1'], ['bottom', '5fbe6413']], jason: [['bottom', 'd62d0676']] };
function decent(H: any, who: Who, ids: string[]): string[] {
  const it = H.models3d()?.manifest?.items?.[who] || {}, list = ids.filter(id => !BARE.includes(id)), has = new Set(list.filter(id => it[id]?.layer !== TIGHTS).map(id => it[id]?.slot));
  return has.has('full') ? list : [...list, ...UNDER[who].filter(([s]) => !has.has(s)).map(([, id]) => id)];
}

// a piece the 3D files have nothing for: it is worn, only not drawn
export function undrawn(who: Who, id: string): boolean { const it = sgHost()?.models3d()?.manifest?.items?.[who]; return !!it && !it[id]?.src; }

const CAMS: [string, string, string][] = [['full', 'Whole body', 'user'], ['face', 'Face', 'glasses'], ['upper', 'Top', 'shirt'], ['feet', 'Feet', 'shoe'], ['back', 'Back', 'undo']];

// ids: the pieces worn (undefined: what the save has on); npc: the look drawn (undefined: the one picked or in the save,
// '': their own); peek: a piece pointed at, tried without wearing it; cam: the preset to go to; shape: the body sliders
export function Person3D({ who, ids, npc, peek, cam, shape, label, still }:
  { who: Who; ids?: string[]; npc?: string; peek?: string | null; cam?: string; shape?: Record<string, number>; label?: string; still?: boolean }) {
  const el = useRef<HTMLDivElement>(null), api = useRef<any>(null), kit = useRef<any>(null), npcRef = useRef(npc), shapeRef = useRef(shape), pose = useRef<any>(null), turn = useRef<any>(null), drawn = useRef(''), making = useRef<{ as: string; p: Promise<void> } | null>(null);
  const [up, setUp] = useState(0), [now, setNow] = useState('full'), [spin, setSpin] = useState(false), [fail, setFail] = useState(''), [noModel, setNoModel] = useState(false), [bare, setBare] = useState(true);
  npcRef.current = npc; shapeRef.current = shape;
  useEffect(() => {
    let live = true; const off: (() => void)[] = [];
    (async () => {
      let H = sgHost();
      for (let i = 0; i < 80 && !H && live; i++) { await new Promise(r => setTimeout(r, 100)); H = sgHost(); }   // the frame is loading
      if (!live) return;
      if (!H) throw new Error('no host');
      const [B, Vw, Lt] = await Promise.all([load('../wardrobe/bus.js'), load('../wardrobe/viewer.js'), load('../wardrobe/lighting.js')]);
      await H.loadModels3d();
      for (let i = 0; i < 160 && live && !H.models3d()?.manifest && !H.models3d()?.error && !H.models3d()?.failed; i++) await new Promise(r => setTimeout(r, 100));
      if (!live || !el.current) return;
      const bus = B.create(), store = { get: () => ({ camera: { turntable: false } }), set: () => {}, subscribe: (f: any) => { turn.current = f; return () => {}; } };
      const host = { ...H, viewerModule: () => load('../viewer3d.js'), npcLook: (w: string) => npcRef.current === undefined ? H.npcLook(w) : npcRef.current ? { id: npcRef.current } : { own: true } };
      const prefs = { get: (k: string, d: unknown) => k === 'idle' ? (still ? false : null) : k === 'hdplus' ? false : d, set: () => {} };
      const css = (n: string) => { if (!document.querySelector(`link[data-wdx-css="${n}"]`)) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="../wardrobe/${n}" data-wdx-css="${n}">`); };
      const v = Vw.create({ bus, store, host, prefs, css, t: (s: string, ...a: string[]) => t(s, ...a) }), light = Lt.create({ bus, viewer: v, host });
      v.mount(el.current); light.mount(null);
      api.current = v; kit.current = { H, bus };
      off.push(bus.on('viewer:ready', () => setUp(n => n + 1)), bus.on('camera:change', (d: any) => { if (d?.preset) setNow(d.preset); }), () => light.dispose(), () => v.dispose());
      setUp(1);
    })().catch(() => { if (live) setFail('The 3D view couldn’t start.'); });
    return () => { live = false; pose.current?.abort(); for (const f of off) f(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // who, as whom, in what: shown once dressed, so a body never stands there while its clothes load
  const key = ids?.join();
  useEffect(() => {
    const v = api.current, H = kit.current?.H; if (!v) return;
    let live = true; const as = who + '|' + npc;
    if (as !== drawn.current) setBare(true);
    // one load per character: asked again for one still loading, the viewer would take the old body for the new one
    if (as !== drawn.current && making.current?.as !== as) { drawn.current = ''; making.current = { as, p: v.setCharacter(who) }; }
    (async () => {
      const list = decent(H, who, ids || await wornNow(H, who));
      if (!live) return;
      const on = v.dress(list.map(id => ({ id })));                      // kept for a character being made
      await making.current?.p; await on;
      if (!live) return;
      if (!v.stats().char) { setBare(false); return; }                   // the viewer's own note says why
      drawn.current = as; setBare(false); setNoModel(!!npc && v.stats().model !== npc);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, npc, key, !!up]);
  useEffect(() => { const v = api.current; if (!v) return; if (peek && !BARE.includes(peek)) v.preview(peek); else v.endPreview(); }, [peek, bare]);
  useEffect(() => { if (cam) api.current?.camera(cam); }, [cam, !!up]);
  // the body sliders on the body drawn: the game's own slider poses (../body-preview.js), read once per body
  useEffect(() => {
    const v = api.current, H = kit.current?.H, V = v?.three()?.viewer, player = H?.models3d()?.manifest?.chars?.[who];
    if (!shape || !V?.base || !player) return;
    const ctl = new AbortController(); let live = true;
    Promise.all([load('../body-preview.js'), load('../viewer3d.js')]).then(([P, M]) => {
      if (!live) return;
      const put = () => { if (live && V.renderer && V.base) V.setPose(at(shapeRef.current || {})); };
      const at = P.bindControls(V, player, ctl.signal, put, M.disposeTree);
      pose.current = { put, abort: () => ctl.abort() }; put();
    });
    return () => { live = false; ctl.abort(); pose.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up, !!shape]);
  useEffect(() => { pose.current?.put?.(); }, [JSON.stringify(shape)]);
  const go = (k: string) => { api.current?.camera(k); setNow(k); };
  return <div className="p3d wdx" role="group" aria-label={label || t('3D view')}>
    <div ref={el} className={'p3d-c' + (bare && !fail ? ' is-wait' : '')} />
    {bare && !fail ? <span className="p3d-w" role="status"><Icon n="spinner" />{t('Loading the 3D model…')}</span> : null}
    {fail ? <p className="p3d-m">{t(fail)}</p> : noModel ? <p className="p3d-m">{t('This character has no 3D model yet: {0}’s own body is shown.', who === 'jason' ? 'Jason' : 'Lucia')}</p> : null}
    <div className="p3d-b" role="toolbar" aria-label={t('Camera')}>{CAMS.map(([k, l]) => <button key={k} aria-pressed={now === k} onClick={() => go(k)}>{t(l)}</button>)}
      <button aria-pressed={spin} title={t('Turn by itself')} aria-label={t('Turn by itself')} onClick={() => { turn.current?.({ camera: { turntable: !spin } }); setSpin(!spin); }}><Icon n="refresh" /></button></div>
  </div>;
}
