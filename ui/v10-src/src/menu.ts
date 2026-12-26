// The pages, grouped as in the mockup. The id is the classic page's section (its S.tab); xp: experimental;
// per: the page edits one character at a time, picked in the page's header.
export interface PageDef { g: string; i: string; t: string; xp?: boolean; per?: boolean }

export const MENU: [string, (PageDef & { id: string })[]][] = [
  ['Inventory', [{ id: 'money', g: '', i: 'bank', t: 'Money' }, { id: 'consumables', g: '', i: 'health', t: 'Consumables', per: true }, { id: 'garage', g: '', i: 'car', t: 'Garage' }]],
  ['Character', [{ id: 'wardrobe', g: '', i: 'hanger', t: 'Wardrobe', per: true }, { id: 'skills', g: '', i: 'strength', t: 'Skills and health', per: true }, { id: 'ammo', g: '', i: 'gun', t: 'Guns and ammo', per: true },
    { id: 'body', g: '', i: 'sliders', t: 'Body sliders', xp: true, per: true }, { id: 'npcswap', g: '', i: 'sparkles', t: 'Another character', xp: true, per: true }]],
  ['Progression', [{ id: 'completion', g: '', i: 'checklist', t: 'Completion' }, { id: 'stats', g: '', i: 'stats', t: 'Stats' }, { id: 'missions', g: '', i: 'flag', t: 'Missions' }, { id: 'trophies', g: '', i: 'trophy', t: 'Trophies' }]],
  ['World', [{ id: 'teleport', g: '', i: 'pin', t: 'Teleport' }, { id: 'world', g: '', i: 'world', t: 'World' }]],
  ['Tools', [{ id: 'all', g: '', i: 'list', t: 'All stats' }, { id: 'data', g: '', i: 'data', t: 'Save data' }, { id: 'fix', g: '', i: 'wrench', t: 'Fix a problem' }]],
];
for (const [g, its] of MENU) for (const p of its) p.g = g;

export const P: Record<string, PageDef> = {
  ...Object.fromEntries(MENU.flatMap(([, its]) => its.map(p => [p.id, p]))),
  home: { g: '', i: 'grid', t: 'Home' },
  ps5: { g: 'Your PS5', i: 'console', t: 'PS5 and saves' },
};
P['ammo-classic'] = P.ammo;
P['garage-classic'] = P.garage;
P.car = { ...P.garage, t: 'Customize' };      // one car's Customize page, under Garage

// pages drawn by this page; every other one is the classic page's section, in the frame
// drawn here too, but the rules of their edits stay in the classic section, open unseen in the frame (classic.tsx)
export const DRIVEN = new Set(['stats', 'all', 'data', 'missions', 'trophies', 'completion', 'world', 'skills', 'teleport', 'body', 'npcswap', 'wardrobe', 'fix']);
export const NATIVE = new Set(['home', 'money', 'ps5', 'consumables', 'ammo', 'garage', 'car', ...DRIVEN]);

// each changes group of the classic page, with the page it opens and its icon
export const GROUP: Record<string, [string, string]> = { 'Money': ['money', 'bank'], 'Guns and ammo': ['ammo', 'gun'], 'Consumables': ['consumables', 'health'],
  'Wardrobe': ['wardrobe', 'hanger'], 'Garage': ['garage', 'car'], 'Stats': ['stats', 'stats'], 'World': ['world', 'world'], 'Save data': ['data', 'data'],
  'Completion': ['completion', 'checklist'] };
// the classic World section is two pages here: these of its fields are on World, the others on Skills and health
export const WORLD = ['World', 'Time of day', 'Reveal the map', 'Map', 'Radio tracks', 'The Vault Radio', 'News articles', 'Phone contacts'];
