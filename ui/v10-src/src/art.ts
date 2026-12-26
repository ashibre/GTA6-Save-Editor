import { useEffect, useState } from 'react';
// The weapon and vehicle pictures the classic page has (ui/art/pictures.js, loaded by index.html as window.SG_ART):
// [name, file, width, height] by the game's name (a vehicle's also by its model hash). Not covered by the GPL: see ui/art/CREDITS.md.
type Pic = [string, string, number, number];
const ART = (window as unknown as { SG_ART?: { weapons?: Record<string, Pic>; vehicles?: Record<string, Pic> } }).SG_ART || {};

export const weaponPic = (name: string) => { const x = ART.weapons?.[name]; return x ? '../art/weapons/' + x[1] : undefined; };
export const vehiclePic = (...keys: (string | undefined)[]) => {
  for (const k of keys) { const x = k ? ART.vehicles?.[k] : undefined; if (x) return '../art/vehicles/' + x[1]; }
  return undefined;
};

// The game's own pictures, when the user put them on this computer (tools/v10_local_pics.py: ui/local/<kind>/<id>.webp
// and index.json {id: name}, git-ignored, never published). kind: vehicles (by model hash), weapons, characters,
// collectibles, animals (by the game's id). useLocal(kind)(id): {pic, name}, or undefined (no pack, or no picture);
// its .ready is false until the pack's index has been read (or found missing), so a page can wait before a fallback.
const words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean);
const local: Record<string, Promise<Record<string, string> | null>> = {};
export function useLocal(kind: string) {
  const [l, setL] = useState<Record<string, string> | null | undefined>(undefined);
  useEffect(() => { (local[kind] ||= fetch(`../local/${kind}/index.json`).then(r => r.ok ? r.json() : null).catch(() => null)).then(setL); }, [kind]);
  // label: when no picture has that id, the one named label plus one word, the make (the pack names some models
  // otherwise: '67 Dominator Buggy, dominatorbuggy in the save, is "'67 Vapid Dominator Buggy" there, dominatorbu)
  return Object.assign((id: string, label?: string) => {
    if (!l) return undefined;
    let k: string | undefined = typeof l[id] === 'string' ? id : undefined;
    if (!k && label) {
      const want = words(label);
      k = Object.keys(l).find(x => { const w = words(l[x]); return w.length === want.length + 1 && want.every(y => w.includes(y)); });
    }
    return k ? { pic: `../local/${kind}/${k}.webp`, name: l[k] } : undefined;
  }, { ready: l !== undefined });
}
