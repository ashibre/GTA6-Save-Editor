// What the 3D view shows of a car's look that isn't a shape: part finishes (respray_*), lamp tints, the paint finish
// and the rim size, laid on the loaded car's materials and meshes (car3d.tsx) without loading anything,
// and the pictures the Studio gives those options (a swatch, a flame, a size). The game's own shaders aren't in the 3D
// files, so each is an approximation from the option's name: a colour, how metallic and how rough.
// shortcut: finishes by name, not the game's textures (carbon weave, brushed lines); upgrade if the files ever carry them.
/* eslint-disable @typescript-eslint/no-explicit-any */

const COL: Record<string, string> = {
  black: '#141414', white: '#ececec', red: '#b3121b', 'dark green': '#0d4a25', yellow: '#e8c214', orange: '#e2650c',
  'hot pink': '#ff2f9a', pink: '#f08bbd', purple: '#6b2ea3', violet: '#8740f0', blue: '#1f4fd0', lime: '#7ad01a',
  green: '#1b8a3a', beige: '#d7c7a4', cream: '#eee4c8', taupe: '#8a7c69', brown: '#5b3a22', wine: '#5c1020',
  maroon: '#5e0a18', gray: '#7a7a7a', grey: '#7a7a7a', cyan: '#1fc8e0',
};
export interface Fin { c: string; m: number; r: number; carbon?: boolean }
// a finish from its name, or null for the body's own paint (Painted, Body Color) and names it can't read
export function finishOf(name?: string | null): Fin | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (/painted|body colou?r/.test(n)) return null;
  if (n.includes('carbon')) return { c: '#1b1c1f', m: 0.35, r: /dry|matte/.test(n) ? 0.62 : 0.2, carbon: true };
  if (n.includes('rose gold')) return { c: '#d39a86', m: 1, r: n.includes('brushed') ? 0.42 : 0.22 };
  if (/gold|brass/.test(n)) return { c: n.includes('brass') ? '#b9a24a' : '#d8aa45', m: 1, r: /brushed|turned/.test(n) ? 0.42 : 0.2 };
  if (n.includes('copper')) return { c: '#c27a4e', m: 1, r: 0.3 };
  if (n.includes('chrome')) return { c: '#f2f2f2', m: 1, r: n.includes('satin') ? 0.3 : 0.04 };
  if (/black (steel|metal|coated)|galvanized black/.test(n)) return { c: '#2b2b2d', m: 0.85, r: 0.38 };
  if (/steel|galvanized|aluminum|titanium/.test(n)) return { c: n.includes('titanium') ? '#9c9a96' : '#b9bbbd', m: 1, r: n.includes('galvanized') ? 0.5 : 0.3 };
  if (n.includes('vinyl')) return { c: '#1a1a1a', m: 0, r: 0.9 };
  if (n.includes('plastic')) return { c: '#121212', m: 0, r: n.includes('shiny') ? 0.25 : 0.62 };
  const base = Object.keys(COL).sort((a, b) => b.length - a.length).find(k => n.includes(k));
  if (!base) return null;
  if (n.includes('anodized')) return { c: COL[base], m: 0.9, r: 0.28 };
  if (n.includes('satin')) return { c: COL[base], m: 0, r: 0.5 };
  return { c: COL[base], m: 0, r: n.includes('gloss') ? 0.12 : 0.4 };
}
// a lamp tint from its name: a colour to filter through, and how much light is left (1: none taken)
export function tintOf(name?: string | null): { c: string | null; k: number } | null {
  if (!name) return null;
  const n = name.toLowerCase(), pc = /(\d+)%/.exec(n);
  if (/^(no tint|none)$/.test(n)) return null;
  if (n.includes('black')) return { c: null, k: 1 - (pc ? +pc[1] : 50) / 100 * 0.92 };
  const base = Object.keys(COL).find(k => n.startsWith(k));
  return base ? { c: COL[base], k: 1 } : null;
}
export const flameOf = (name?: string | null) => {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n.includes('coal')) return { c: '#3a3a3a', smoke: true };
  const base = Object.keys(COL).sort((a, b) => b.length - a.length).find(k => n.includes(k));
  return { c: base ? COL[base] : '#ff7a1a', smoke: false };
};
export const sizeOf = (name?: string | null) => { const m = /(\d+)\s*$/.exec(name || ''); return m ? +m[1] : null; };

// the Studio's picture of an option that has no photo: a swatch (finishes, tints, paint), a flame, a size. CSS or null
export function swatch(slot: string, name: string): { bg?: string; txt?: string } | null {
  if (slot.startsWith('respray_')) {
    const f = finishOf(name);
    if (!f) return /painted|body colou?r/i.test(name) ? { bg: 'linear-gradient(135deg,#5a0f18,#b3263a 55%,#f0a0a8)' } : null;
    if (f.carbon) return { bg: `repeating-linear-gradient(45deg,#2a2b30 0 4px,#121316 4px 8px),#16171a` };
    const hi = f.m > 0.5 ? 'rgba(255,255,255,.55)' : `rgba(255,255,255,${0.35 - f.r * 0.35})`;
    return { bg: `linear-gradient(135deg,${f.c} 0%,${f.c} 40%,${hi} 52%,${f.c} 64%,${f.c} 100%)` };
  }
  if (slot.startsWith('light_tint_')) {
    const x = tintOf(name);
    const c = !x ? 'rgba(255,255,255,.9)' : x.c ? x.c : `rgba(255,255,255,${x.k})`;
    return { bg: `radial-gradient(circle at 50% 55%,${c} 0 22%,transparent 46%),#0e0e12` };
  }
  if (slot === 'exhaust_vfx') {
    const f = flameOf(name)!;
    return { bg: f.smoke ? 'radial-gradient(ellipse at 30% 55%,#666 0 18%,#3a3a3a 34%,transparent 62%),#101014'
      : `radial-gradient(ellipse 70% 32% at 22% 52%,#fff 0 12%,${f.c} 30%,transparent 70%),#0e0e12` };
  }
  if (slot === 'wheel_rim_size') { const s = sizeOf(name); return s == null ? null : { txt: String(s) }; }
  return null;
}
export function finishSwatch(name?: string | null) {
  const n = (name || '').toLowerCase(), c = '#b3263a';
  if (n.includes('chrome')) return 'linear-gradient(135deg,#777,#fff 45%,#555 55%,#ddd)';
  if (n.includes('brushed')) return 'repeating-linear-gradient(90deg,#9a9a9a 0 2px,#c4c4c4 2px 4px)';
  if (n.includes('matte')) return c;
  if (n.includes('satin')) return `linear-gradient(135deg,${c},#d9576a)`;
  if (/flip|pearl|shift/.test(n) || !name) return 'linear-gradient(135deg,#3b1a8f,#b3263a 50%,#e2b23a)';
  if (n.includes('glitter') || n.includes('metallic')) return `radial-gradient(#fff3 1px,transparent 1.5px) 0 0/5px 5px,linear-gradient(135deg,#5a0f18,${c} 55%,#f0a0a8)`;
  return `linear-gradient(135deg,#5a0f18,${c} 55%,#f0a0a8)`;
}

// which loaded pieces a finish slot paints (the mod slots of the pieces it covers)
const RESPRAY: Record<string, string[]> = {
  respray_ext_bumper_f: ['bumper_f'], respray_ext_bumper_r: ['bumper_r'], respray_ext_bonnet: ['bonnet'],
  respray_ext_mirrors: ['wing_mirrors', 'mirrors'], respray_ext_roof: ['roof'], respray_ext_spoiler_body: ['spoiler'],
  respray_eng_exh_tips: ['exhaust'], respray_wheel_brake_caliper: ['calipers', 'calipers_rear'],
};
const WHOLE = new Set(['respray_eng_exh_tips', 'respray_wheel_brake_caliper']);   // every material of the piece, not its paint

export interface Look { names: Record<string, string | null>; finish?: string | null; rim?: number }

// lay a look on the car loaded (car: loadAssembly's group, tags[i]: the mod slot of its child i). Every material keeps
// what it was (userData.sgL), so a look taken off puts it back.
// zones: per slot, the body's own nodes that are its stock part (a bonnet that isn't a piece of its own)
export function applyLook(T: any, x: any, car: any, tags: (string | null)[], look: Look, zones: Record<string, string[]> = {}): () => void {
  const mats = new Set<any>();
  car.traverse((o: any) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m) mats.add(m); });
  for (const m of mats) {
    const u = m.userData.sgL ||= { c: m.color?.clone(), e: m.emissive?.clone(), m: m.metalness, r: m.roughness, cc: m.clearcoat, ir: m.iridescence, map: m.map, vc: m.vertexColors };
    if (u.c) m.color.copy(u.c); if (u.e) m.emissive.copy(u.e);
    if (m.map !== u.map || m.vertexColors !== u.vc) { m.map = u.map; m.vertexColors = u.vc; m.needsUpdate = true; }
    m.metalness = u.m; m.roughness = u.r; if (u.cc != null) m.clearcoat = u.cc; if (u.ir != null) m.iridescence = u.ir;
  }
  const kids: any[] = car.children, put = (m: any, f: Fin) => {   // the finish's own colour, not tinting the file's (a caliper's yellow picture would turn pink to red)
    if (m.map || m.vertexColors) { m.map = null; m.vertexColors = false; m.needsUpdate = true; }   // nor its points' colours
    m.color?.set(f.c); m.metalness = f.m; m.roughness = f.r; if (m.clearcoat != null) m.clearcoat = f.r < 0.3 ? 1 : 0; };
  const meshesOf = (slots: string[]) => {
    const own = kids.filter((_, i) => tags[i] && slots.includes(tags[i]!));
    if (own.length) return own;
    const names = new Set(slots.flatMap(s => zones[s] || [])), body: any[] = [];
    if (names.size) kids[0]?.traverse((o: any) => { if (names.has(o.name)) body.push(o); });
    return body;
  };
  const each = (os: any[], f: (m: any, o: any) => void) => { for (const r of os) r.traverse((o: any) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m) f(m, o); }); };

  // part finishes
  for (const [slot, pcs] of Object.entries(RESPRAY)) {
    const f = finishOf(look.names[slot]);
    if (!f) continue;
    const os = meshesOf(pcs), paint = (m: any) => /#paint/.test(m.name || '');
    let any = false;
    if (!WHOLE.has(slot)) each(os, m => { if (paint(m)) { put(m, f); any = true; } });
    if (!any) each(os, m => { if (!/#lamp|#siren/.test(m.name || '') && !(m.transparent && m.opacity < 1)) put(m, f); });
  }
  // the paint finish, on the body's paint
  const pf = (look.finish || '').toLowerCase();
  if (pf) each(kids, m => {
    if (!/#paint/.test(m.name || '')) return;
    if (pf.includes('chrome')) { m.metalness = 1; m.roughness = 0.04; m.color.lerp(new T.Color(1, 1, 1), 0.65); }
    else if (pf.includes('brushed')) { m.metalness = 1; m.roughness = 0.38; }
    else if (pf.includes('matte')) { m.roughness = 0.75; if (m.clearcoat != null) m.clearcoat = 0; }
    else if (pf.includes('satin')) { m.roughness = 0.45; if (m.clearcoat != null) m.clearcoat = 0.3; }
    else if (/metallic|glitter/.test(pf)) { m.metalness = Math.max(m.metalness, 0.6); m.roughness = Math.min(m.roughness, 0.3); }
    if (/flip|pearl/.test(pf) && m.iridescence != null) m.iridescence = 1;
  });
  // lamp tints: front lamps are those ahead of the car's middle (glTF: the front is -z)
  const box = new T.Box3().setFromObject(car), mid = (box.min.z + box.max.z) / 2, p = new T.Vector3();
  const tf = tintOf(look.names.light_tint_front), tr = tintOf(look.names.light_tint_rear);
  if (tf || tr) each(kids, (m, o) => {
    if (!/#lamp/.test(m.name || '')) return;
    const t = new T.Box3().setFromObject(o).getCenter(p).z < mid ? tf : tr;
    if (!t) return;
    if (t.c) { const c = new T.Color(t.c); m.color.lerp(c, 0.7); m.emissive?.lerp(c, 0.7); }
    else { m.color.multiplyScalar(t.k); m.emissive?.multiplyScalar(t.k); }
  });
  // rim size: each wheel's rim grows from its own middle, across its face (the axle is x). The pieces are skinned to the
  // body's bones, so the points move, not the mesh: a copy of them, the file's own kept (userData.sgP)
  // The tyre keeps its outer size and gets a thinner (or taller) sidewall, as in the game: its points between the rim's
  // edge and the tread move with the rim's edge
  const reshape = (os: any[], f: (y: number, z: number, c: any, u: any) => [number, number] | null) => { for (const r of os) r.traverse((o: any) => {
    const a = o.isMesh && o.geometry?.attributes?.position;
    if (!a) return;
    const g = o.geometry, u = g.userData.sgP ||= a;
    if (g.attributes.position !== u) g.setAttribute('position', u);
    const c = new T.Box3().setFromBufferAttribute(u).getCenter(new T.Vector3());
    if (!f(0, 0, c, u)) { g.computeBoundingSphere(); return; }
    const out = new Float32Array(u.count * 3);
    for (let i = 0; i < u.count; i++) { const [y, z] = f(u.getY(i), u.getZ(i), c, u)!; out[i * 3] = u.getX(i); out[i * 3 + 1] = y; out[i * 3 + 2] = z; }
    g.setAttribute('position', new T.BufferAttribute(out, 3)); g.computeBoundingSphere();
  }); };
  const rad = (u: any, c: any) => { let lo = Infinity, hi = 0; for (let i = 0; i < u.count; i++) { const d = Math.hypot(u.getY(i) - c.y, u.getZ(i) - c.z); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
  const rims = meshesOf(['rims']), tyres = meshesOf(['tyres', 'tyres_rear']);
  const R = new Map<any, number[]>(), radOf = (u: any, c: any) => R.get(u) || (R.set(u, rad(u, c)), R.get(u)!);
  let lim = Infinity;                                  // the rim never grows past 93% of the tyre's outside
  reshape(tyres, (_y, _z, c, u) => { const [i, o] = radOf(u, c); lim = Math.min(lim, (o * 0.93) / Math.max(i, 1e-3)); return null; });
  const k = Math.min(look.rim || 1, lim);
  reshape(rims, (y, z, c) => k === 1 ? null : [c.y + (y - c.y) * k, c.z + (z - c.z) * k]);
  reshape(tyres, (y, z, c, u) => {
    if (k === 1) return null;
    const [tin, tout] = radOf(u, c), d = Math.hypot(y - c.y, z - c.z) || 1;
    const t = Math.min(1, Math.max(0, (tout - d) / Math.max(tout - tin, 1e-3)));     // 0 at the tread, 1 at the rim
    const s = (tout - t * (tout - tin * k)) / d;
    return [c.y + (y - c.y) * s, c.z + (z - c.z) * s];
  });
  x.render?.();
  return () => {};
}
