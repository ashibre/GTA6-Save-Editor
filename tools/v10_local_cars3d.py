# Keeps on this computer what the v10 Car Editor Studio shows, so it works without any website:
#   - the cars' 3D models (the light and the high-detail files of the Save Garage 3D assets, savegarage.dev/assets3d),
#     and the parts they can take that are modelled on other cars, with a small manifest of only those cars, in
#     ui/local/cars3d/ (manifest.json; the page reads index.json and cars/<model hash>.json, never a 25 MB list);
#   - a picture of each part those cars can take (LeonidaPedia's 256 px renders), in ui/local/parts/<part hash>.webp,
#     with index.json {part hash: model name}.
# ui/local is git-ignored: the models and pictures are made from GTA VI's files, (c) Rockstar Games, and stay on the
# user's computer, never in the repository or a release.
#
#   python -I tools/v10_local_cars3d.py [--api http://127.0.0.1:7290 --file <open save's id>] [--models <hash,...> | --all]
#                                       [--parts models.zip]
#
# The cars: those of the save --file open in the engine at --api (GET /api/garage, read only), or --models, or --all
# (about 1.9 GB). The parts' pictures need --file (its list of each car's parts). --parts: LeonidaPedia's 3D models manifest (https://leonidapedia.wiki/downloads/3d-models, the zip with
# models.jsonl), which names each part's picture. Files already there are kept, so it can be run again to add cars.
import sys, json, pathlib, re, subprocess, zipfile, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

SG = 'https://savegarage.dev/assets3d/'
LP = 'https://leonidapedia.wiki/media/'
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'ui' / 'local'
FILE = re.compile(r'^(?!.*\.\.)[A-Za-z0-9_-][A-Za-z0-9_./@-]{0,200}\.(glb|webp)$')

def joaat(s):
    h = 0
    for c in s.lower().encode():
        h = (h + c) & 0xffffffff; h = (h + (h << 10)) & 0xffffffff; h ^= h >> 6
    h = (h + (h << 3)) & 0xffffffff; h ^= h >> 11; h = (h + (h << 15)) & 0xffffffff
    return '%08x' % h

def arg(name, default=None):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default

def get(url, dest):
    # plain curl: the file is written whole or not at all (a .part file renamed once complete)
    if dest.exists(): return True
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + '.part')
    ok = subprocess.run(['curl', '-sfL', '--retry', '2', '-o', str(tmp), url]).returncode == 0
    if ok: tmp.replace(dest)
    else: tmp.unlink(missing_ok=True)
    return ok

def main():
    api = arg('--api', 'http://127.0.0.1:7290')
    f = arg('--file')
    garage = json.load(urllib.request.urlopen(api + '/api/garage?file=' + urllib.parse.quote(f))) if f else {}
    want = set(arg('--models', '').split(',')) - {''} or {v['model'] for v in garage.get('vehicles', [])}
    if not want and '--all' not in sys.argv: sys.exit('no cars: give --file (a save open in the engine), --models or --all')

    # the 3D models: a manifest of only these cars, every file of theirs (light and high detail: the page draws the
    # high-detail ones, the light ones where a piece has none)
    out = ROOT / 'cars3d'; out.mkdir(parents=True, exist_ok=True)
    mf = out / 'source-manifest.json'
    mf.unlink(missing_ok=True)
    if not get(SG + 'manifest.json', mf): sys.exit('the 3D assets list did not come')
    m = json.loads(mf.read_text(encoding='utf-8')); mf.unlink()
    cars = m['vehicles'] if '--all' in sys.argv else {k: v for k, v in m['vehicles'].items() if k in want}
    files = set()
    def walk(x):
        if isinstance(x, dict):
            if isinstance(x.get('file'), str) and FILE.match(x['file']): files.add(x['file'])
            for v in x.values(): walk(v)
        elif isinstance(x, list):
            for v in x: walk(v)
    walk(cars)
    # parts a car can take that are modelled on another car (most rims): that car's entry in the manifest, and the files
    # of only those parts (the page fits them on this car, garage3d.js foreignFiles)
    # shortcut: a part's switch brackets aren't fetched from the other car, upgrade if a fitted part misses its mount
    donors = {}
    for k in cars:
        for sl in (garage.get('mods', {}).get('models', {}) or {}).get(k, []):
            for p in sl.get('options') or []:
                if p in (cars[k].get('mods') or {}) or p in donors: continue
                d = next((h for h, x in m['vehicles'].items() if p in (x.get('mods') or {})), None)
                if d: donors[p] = d
    own = set(cars)
    for p, d in donors.items():
        x = m['vehicles'][d]
        if d not in own:     # only what the part needs (its body stays listed, unread: an entry without one is skipped)
            y = cars.setdefault(d, {'display_name': x.get('display_name'), 'model': x.get('model'), 'body': x.get('body'),
                                    'pieces': {}, 'mods': {}, 'decals': {}, 'configurations': {}})
            y['mods'][p] = x['mods'][p]
            for k in x['mods'][p].get('pieces') or []:
                if k in x.get('pieces', {}): y['pieces'][k] = x['pieces'][k]
            if p in (x.get('decals') or {}): y['decals'][p] = x['decals'][p]
        walk([x.get('pieces', {}).get(k) for k in (x['mods'][p].get('pieces') or [])] + [(x.get('decals') or {}).get(p)])
    keep = ROOT / 'cars3d' / 'manifest.json'
    old = json.loads(keep.read_text(encoding='utf-8'))['vehicles'] if keep.exists() else {}
    with ThreadPoolExecutor(8) as ex: done = list(ex.map(lambda f: get(SG + f, out / f), sorted(files)))
    print(sum(done), 'of', len(files), '3D files for', len(cars), 'cars')
    keep.write_text(json.dumps({'format': m['format'], 'mod_slots': m.get('mod_slots', {}), 'vehicles': {**old, **cars}}), encoding='utf-8')
    # what the page reads: index.json (the format, the slot names, and the car each part is modelled on) and one small
    # cars/<model hash>.json per car, read only when that car is shown
    allcars = {**old, **cars}
    (out / 'cars').mkdir(exist_ok=True)
    owners = {}
    for h, x in allcars.items():
        (out / 'cars' / (h + '.json')).write_text(json.dumps(x), encoding='utf-8')
        for p in x.get('mods') or {}: owners.setdefault(p, h)
    (out / 'index.json').write_text(json.dumps({'format': m['format'], 'mod_slots': m.get('mod_slots', {}), 'owners': owners,
        'names': {h: x.get('display_name') or x.get('model') or h for h, x in allcars.items()}}), encoding='utf-8')

    # the parts' pictures, by the part's hash (the engine's part words); the leonidapedia name is the model, _hi or not
    z = arg('--parts')
    if not z: return
    names = {}
    with zipfile.ZipFile(z) as zf, zf.open('models.jsonl') as f:
        for line in f:
            r = json.loads(line)
            if r.get('model_kind') != 'vehicle_part' or not FILE.match(r.get('r2_thumb') or ''): continue
            a = r['asset']
            for n in (a, a[:-3] if a.endswith('_hi') else a): names.setdefault(joaat(n), (r['r2_thumb'], a.removesuffix('_hi')))
    slots = garage.get('mods', {}).get('models', {}) if garage else {}
    parts = {p for k, sl in slots.items() if k in cars or '--all' in sys.argv for s in sl for p in (s.get('options') or [])} & names.keys()
    pics = ROOT / 'parts'
    with ThreadPoolExecutor(8) as ex: got = [p for p, ok in zip(sorted(parts), ex.map(lambda p: get(LP + names[p][0], pics / (p + '.webp')), sorted(parts))) if ok]
    idx = pics / 'index.json'
    # {part hash: its model's name}, as ui/local's other index.json files (art.ts useLocal)
    have = json.loads(idx.read_text(encoding='utf-8')) if idx.exists() else {}
    idx.write_text(json.dumps({**have, **{p: names[p][1] for p in got}}, sort_keys=True), encoding='utf-8')
    print(len(got), 'part pictures')

main()
