# Puts the pictures of one LeonidaPedia image pack (https://leonidapedia.wiki/downloads/images, gta6-images-*.zip) in
# ui/local/<kind>/, for the v10 interface. ui/local is git-ignored: the pictures show GTA VI, (c) Rockstar Games, and stay
# on the user's computer, never in the repository or a release.
#
#   python -I tools/v10_local_pics.py <pack.zip> ui/local/<kind> [--hash]
#
# Each picture is <key>.webp (its "card" picture) or <key>-<picture>.webp (another: contact, render_full...), the key
# being the game's id from the pack's pictures.csv; --hash names it by the key's joaat hash instead (vehicles: the
# model hash the engine gives). index.json {file name without .webp: the thing's name} lists them.
import sys, zipfile, csv, io, json, pathlib, re

def joaat(s):
    h = 0
    for c in s.lower().encode():
        h = (h + c) & 0xffffffff; h = (h + (h << 10)) & 0xffffffff; h ^= h >> 6
    h = (h + (h << 3)) & 0xffffffff; h ^= h >> 11; h = (h + (h << 15)) & 0xffffffff
    return '%08x' % h

src, out = sys.argv[1], pathlib.Path(sys.argv[2])
hashed = '--hash' in sys.argv[3:]
out.mkdir(parents=True, exist_ok=True)
idx = {}
with zipfile.ZipFile(src) as z:
    for r in csv.DictReader(io.TextIOWrapper(z.open('pictures.csv'), encoding='utf-8')):
        key, kind = r.get('key') or '', r.get('picture') or 'card'
        if not r.get('file', '').endswith('.webp') or not re.fullmatch(r'[a-z0-9_]{1,80}', key) or not re.fullmatch(r'[a-z_]{1,20}', kind):
            continue
        stem = (joaat(key) if hashed else key) + ('' if kind == 'card' else '-' + kind)
        (out / (stem + '.webp')).write_bytes(z.read(r['file']))
        idx[stem] = (r.get('name') or key)[:80]
(out / 'index.json').write_text(json.dumps(idx, ensure_ascii=False), encoding='utf-8')
print(len(idx), 'pictures in', out)
