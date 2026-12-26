// Builds ui/v10-src/public/find.json, the search of the v10 interface, from the classic page's own search (ui/app.js: HELP, FIND,
// FIXES), so both find the same options. Run again after those lists change: node tools/v10_find_index.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8').split('\n');
const at = (re, from = 0) => { const i = src.findIndex((l, n) => n >= from && re.test(l)); if (i < 0) throw new Error('not found: ' + re); return i; };
// HELP up to the end of FIXES: plain data (strings, arrays, objects); anything it calls is stubbed and fails loudly if used
const a = at(/^  const HELP = \[/), b = at(/^  const FIXES = \[/), c = at(/\]\];\s*$/, b);
const code = src.slice(a, c + 1).join('\n').replace(/^  const /gm, 'var ');
// the answers' text is built with the page's helpers (para, ic...): each one missing becomes a stub giving '' (only the
// questions and targets are kept, not the answers' text)
const ctx = vm.createContext({});
for (let n = 0; ; n++) {
  try { vm.runInContext(code, ctx); break; }
  catch (e) { const m = /^(\w+) is not defined/.exec(e.message); if (!m || n > 50) throw e; ctx[m[1]] = Object.assign(() => '', { map: () => [] }); }
}
const tags = h => String(h).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const out = ctx.FIND.map(([t, w, k, go]) => ({ t, w, k, go }));
for (const [g, name, , , answers] of ctx.HELP) for (const [id, q] of answers) out.push({ t: tags(q), w: ['Help', name], k: '', go: { help: [g, id] }, help: 1 });
for (const [t, line, go] of ctx.FIXES) out.push({ t, w: ['Edit', 'Fix a problem'], k: line, go, line });
if (out.length < 100) throw new Error('only ' + out.length + ' entries: the lists in ui/app.js changed shape');
writeFileSync(new URL('../ui/v10-src/public/find.json', import.meta.url), JSON.stringify(out));
console.log(out.length + ' entries');
