"""The v10 page's Undo on one line of its changes column (ui/app.js embedUndo), run in Node on a small draft."""
import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path

APP = (Path(__file__).resolve().parent.parent / 'ui' / 'app.js').read_text(encoding='utf-8')
FN = re.search(r'  function embedUndo\(.*?\n  }\n', APP.replace('\r\n', '\n'), re.S).group(0)
JS = r'''
const start = () => ({ammo: {a: {n: 1}, b: {n: 2}}, items: {x: {owner: 'lucia'}, y: {owner: 'jason'}, z: {owner: 'lucia'}},
  world: {fog: {leave: 'r'}, health: 5}, garage: {add: {}, mods: {c: {s: 1}}}, giveTools: ['t', 'u']});
let S;
const row = (label, change) => ({label, change});
function renderPendingBar() {
  const d = S.drafts.f, items = ['lucia', 'jason'].map(w => [w, Object.values(d.items).filter(x => x.owner === w).length]).filter(x => x[1]);
  Object.keys(d.garage.add);                       // sections the page reads without a check
  S.embedGroups = [['Guns', Object.entries(d.ammo).map(([k, x]) => row(k, '' + x.n))], ['Items', items.map(([w, n]) => row(w, '' + n))],
    ['Tools', d.giveTools.map(x => row('Tool', x))], ['Garage', Object.keys(d.garage.mods).map(k => row(k, 'mods'))],
    ['World', [d.world.health && row('health', '5'), d.world.fog && row('map', 'all'), d.world.fog?.leave && row('left', 'r')].filter(Boolean)]];
}
let reads = 0;
const big = () => { S = {drafts: {f: start()}}; for (let i = 0; i < 2000; i++) S.drafts.f.items['n' + i] = {owner: i % 1000 < 900 ? 'lucia' : 'jason'};
  const draw = renderPendingBar; renderPendingBar = () => { reads++; draw(); };
  const ok = embedUndo('f', 'Items', 'lucia', '1802'); return [ok, Object.values(S.drafts.f.items).filter(x => x.owner === 'lucia').length, Object.keys(S.drafts.f.items).length, reads < 100]; };
const run = (...a) => { S = {drafts: {f: start()}}; return [embedUndo('f', ...a), S.drafts.f]; };
console.log(JSON.stringify([run('Guns', 'a', '1'), run('Items', 'lucia', '2'), run('Tools', 'Tool', 't'), run('Garage', 'c', 'mods'),
  run('World', 'left', 'r'), run('World', 'map', 'all'), run('Guns', 'gone', '1'), start(), big()]));
'''


@unittest.skipUnless(shutil.which('node'), 'needs Node')
class Undo(unittest.TestCase):
    def test_takes_out_only_that_line(self):
        out = subprocess.run(['node', '-e', FN + JS], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(out.returncode, 0, out.stderr)
        ammo, items, tool, mods, left, fog, gone, start, big = json.loads(out.stdout)

        def without(**change):
            return [True, {**start, **change}]
        self.assertEqual(ammo, without(ammo={'b': {'n': 2}}))
        self.assertEqual(items, without(items={'y': {'owner': 'jason'}}))              # one line for two picks: both
        self.assertEqual(tool, without(giveTools=['u']))
        self.assertEqual(mods, without(garage={'add': {}, 'mods': {}}))
        self.assertEqual(left, without(world={'fog': {}, 'health': 5}))
        self.assertEqual(fog, without(world={'health': 5}))                            # lines that go together
        self.assertEqual(gone, [False, start])
        self.assertEqual(big, [True, 0, 201, True])                                    # thousands of picks: few reads


if __name__ == '__main__':
    unittest.main()
