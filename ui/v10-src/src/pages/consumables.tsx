// Consumables (engine/consumables.py): the pocket items Lucia and Jason carry, each up to the most a character carries.
// The same rules as the classic section (ui/app.js consumablesSection): a pick is {id: 'max' | count}; an item the
// character has none of takes a free inventory slot (shared with Missing ammo's added rows); experimental items (never
// seen in a save) show only with the switch on, and Fill all leaves them out.
import { useState } from 'react';
import { useS, get, slotOf, pendingOf, keep } from '../store';
import { t } from '../i18n';
import { tell } from '../bridge';
import { useDetail } from '../detail';
import { PageHead, CountCard, Chip, Empty, Icon, Risk, RiskLegend } from '../blocks/blocks';
import type { ConsChar, ConsPick, Consumable, Who } from '../types';

const EXP_KEY = 'sg-consumables-experimental';        // the classic page's switch, kept in this browser
const open = (x: Consumable) => x.state === 'add' || x.state === 'raise';
// what the character carries after the pick: the most for 'max' (or what it has, above it), the count set, or as it is
const to = (x: Consumable, p?: ConsPick) => p === 'max' ? Math.max(x.value, x.max) : typeof p === 'number' ? p : x.value;
const adds = (c: ConsChar, m: Picks) => c.consumables.filter(x => x.state === 'add' && x.id in m && to(x, m[x.id]) > 0).length;
const drops = (c: ConsChar, m: Picks) => c.consumables.filter(x => x.value > 0 && x.id in m && to(x, m[x.id]) === 0).length;
type Picks = Record<string, ConsPick>;

// the picks saved in the save already (slots[].applied: [ids] or {id: pick}), and those of the draft: the classic page's,
// which starts from the saved ones once anything is edited
const norm = (v?: Picks | string[]): Picks => Array.isArray(v) ? Object.fromEntries(v.map(id => [id, 'max' as const])) : { ...(v || {}) };
const savedOf = (who: Who) => norm(slotOf(get())?.applied?.consumables?.[who]);
const picksOf = (who: Who): Picks => { const c = pendingOf(get()); return c?.dirty ? norm(c.cons?.[who]) : savedOf(who); };
// free inventory slots left for rows a character has none of, the picks m made
const room = (c: ConsChar, m: Picks) => (c.itemsFree ?? 0) - adds(c, m) + drops(c, m) - (pendingOf(get())?.ammoRows?.[c.key] || 0);

// a pick that leaves the count as the save has it is no pick
function send(c: ConsChar, m: Picks) {
  const s = slotOf(get()); if (!s) return;
  const picks = Object.fromEntries(Object.entries(m).filter(([id, p]) => { const x = c.consumables.find(y => y.id === id); return !x || to(x, p) !== x.value; }));
  tell({ sg: 'cons', file: s.file, who: c.key, picks });
}

function fillAll(chars: ConsChar[]) {
  for (const c of chars) {
    if (c.problem) continue;
    const cur = picksOf(c.key);
    let free = Math.max(0, room(c, cur));
    const ids = c.consumables.filter(x => !x.experimental && !(x.id in cur) && (x.state === 'raise' || (x.state === 'add' && free-- > 0))).map(x => x.id);
    send(c, { ...cur, ...Object.fromEntries(ids.map(id => [id, 'max' as const])) });
  }
}

export function Consumables() {
  const st = useS(), detail = useDetail();
  const [exp, setExp] = useState(() => { try { return localStorage.getItem(EXP_KEY) === '1'; } catch { return false; } });
  const lead = `${t('Fill up the pocket items Lucia and Jason carry, such as Adrenaline, Zombix and Cigarettes.')} ${t('Or set an exact count for each one. Remove takes an item out of the character’s pockets.')}`;
  const chars = detail?.consumables?.characters;
  if (!detail) return <><PageHead id="consumables" lead={lead} /><Empty icon="spinner" title={t('Reading the save…')} /></>;
  if (!chars) return <><PageHead id="consumables" lead={lead} /><Empty icon="sign-caution" title={t('This part of the save can’t be read yet.')} /></>;

  const c = chars.find(x => x.key === st.who)!, mine = picksOf(st.who), saved = savedOf(st.who);
  const left = chars.filter(x => !x.problem).flatMap(x => x.consumables.filter(i => open(i) && !i.experimental && !(i.id in picksOf(x.key)))).length;
  const anyPick = chars.some(x => Object.keys(picksOf(x.key)).length);
  const free = c && !c.problem ? room(c, mine) : 0;
  const showExp = exp || (c?.consumables || []).some(x => x.experimental && x.id in mine);

  return <>
    <PageHead id="consumables" lead={lead} />
    <div className="presets">
      <Chip onClick={() => fillAll(chars)} disabled={!left}><Icon n="health" />{t('Fill all consumables')}</Chip>
      <Chip onClick={() => chars.forEach(x => !x.problem && send(x, {}))} disabled={!anyPick}>{t('Put it back as before')}</Chip>
      <label className="chip sw"><input type="checkbox" role="switch" checked={exp}
        onChange={e => { setExp(e.target.checked); keep(EXP_KEY, e.target.checked ? '1' : '0'); }} />{t('Experimental')}</label>
    </div>
    {exp ? <p className="note warn">{t('Shows more pocket items from the game’s own item list that no save the game wrote has held. They are filled to the most that list allows, one at a time, and left out of Fill all. Never seen in a save and not tested on a PS5: keep a backup of your save.')}</p> : null}
    {!c || c.problem
      ? <Empty icon="sign-caution" title={t('This character’s inventory doesn’t look the way the editor expects, so its consumables are left as they are.')} />
      : <>
        {free < 1 && c.consumables.some(x => x.state === 'add' && (!x.experimental || showExp) && !(x.id in mine))
          ? <p className="note warn">{t('This character has no free inventory slots left, so items they have none of can’t be added.')}</p> : null}
        <div className={"card cc-list is-" + st.who}>{c.consumables.filter(x => !x.experimental || showExp).map(x => {
          const p = mine[x.id], now = to(x, p), was = to(x, saved[x.id]);
          const full = x.state === 'add' && now === 0 && free < 1;             // none carried, and no free slot for a row
          const set = (v: ConsPick | undefined) => { const m = { ...mine }; if (v === undefined) delete m[x.id]; else m[x.id] = v; send(c, m); };
          const typed = (v: string) => {
            const n = /^\d+$/.test(v) ? parseInt(v, 10) : NaN;
            const rest = { ...mine }; delete rest[x.id];
            if (!(n <= x.max || n === x.value)) return;                       // past the most: left as it was
            if (x.state === 'add' && n > 0 && room(c, rest) < 1) return;       // no free slot for a new row
            set(n);
          };
          return <CountCard key={x.id} title={t(x.label)} now={now} saved={was} max={x.max}
            mark={x.experimental ? <Risk kind="unseen" /> : null}
            locked={full} onSet={typed} onMax={() => set('max')} onUndo={() => set(saved[x.id])} />;
        })}</div>
        {showExp ? <RiskLegend kinds={['unseen']} /> : null}
      </>}
  </>;
}
