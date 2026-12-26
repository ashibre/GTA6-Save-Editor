// Guns and ammo: the ammo each character carries (GET /api/slot ammo, inventory 0 Lucia's), up to a full load. The game
// keeps up to a full load and cuts larger amounts back to it (tested on a PS5); a type whose full load isn't known can
// go up to its max. Giving guns and Missing ammo stay the classic section's (More guns and ammo options).
import { useS, get, set, slotOf, pendingOf } from '../store';
import { t } from '../i18n';
import { tell, frameGo } from '../bridge';
import { useDetail } from '../detail';
import { PageHead, CountCard, Chip, Empty, Icon } from '../blocks/blocks';
import { weaponPic, useLocal } from '../art';
import type { AmmoItem } from '../types';

const key = (a: AmmoItem) => a.inv + ':' + a.idx;
// a gun that fires each ammo type, for its picture: the game's own (ui/local/weapons), else the classic page's (art.ts)
const GUN: Record<string, string> = { pistol: 'pistol_service', revolver: 'revolver_magnum', smg: 'smg_micro', rifle: 'autorifle_assault',
  marksman: 'tacrifle_marksman', sporting: 'tacrifle_sporting', shotgun: 'shotgun_pumpaction', sniper: 'sniper_heavy', mg: 'heavy_gpmg',
  launched_rpg: 'launched_rpg' };
const gun = (a: AmmoItem) => GUN[a.type] ? `weaponspec_${GUN[a.type]}_default` : '';
const top = (a: AmmoItem) => a.full || a.max;
const saved = (a: AmmoItem) => (slotOf(get())?.applied?.ammo || []).find(e => e.inv === a.inv && e.idx === a.idx)?.newValue ?? a.value;
const now = (a: AmmoItem) => pendingOf(get())?.ammo?.[key(a)]?.newValue ?? saved(a);

function setAmmo(list: [AmmoItem, number | string][]) {
  const s = slotOf(get()); if (!s) return;
  tell({ sg: 'ammo', file: s.file, edits: list.map(([a, v]) => ({ inv: a.inv, idx: a.idx, value: a.value, label: `${a.label}, ${a.inv ? 'Jason' : 'Lucia'}`,
    newValue: Math.max(1, Math.min(a.max, Math.round(Number(v) || 0))) })) });
}

export function Ammo() {
  const st = useS(), detail = useDetail(), game = useLocal('weapons');
  const pic = (a: AmmoItem) => gun(a) && game.ready ? game(gun(a))?.pic || weaponPic(gun(a)) : undefined;
  const lead = t('Fill up Lucia’s and Jason’s ammo, and give them guns they don’t have yet.');
  const more = <Chip onClick={() => { set({ page: 'ammo-classic' }); frameGo(); }}><Icon n="gun" />{t('More guns and ammo options')}</Chip>;
  if (!detail) return <><PageHead id="ammo" lead={lead} /><Empty icon="spinner" title={t('Reading the save…')} /></>;
  const all = detail.ammo || [], mine = all.filter(a => a.inv === (st.who === 'jason' ? 1 : 0));
  const notFull = (l: AmmoItem[]) => l.filter(a => a.full && now(a) < a.full);
  return <>
    <PageHead id="ammo" lead={lead} />
    <div className="presets">
      <Chip onClick={() => setAmmo(notFull(all).map(a => [a, a.full!]))} disabled={!notFull(all).length}><Icon n="ammo" />{t('Fill all ammo')}</Chip>
      <Chip onClick={() => setAmmo(all.map(a => [a, a.value]))} disabled={!all.some(a => now(a) !== a.value)}>{t('Put it back as before')}</Chip>
      {more}
    </div>
    {!mine.length ? <Empty icon="ammo" title={t('Neither character is carrying ammo in this save.')} />
      : <div className={'card cc-list is-' + st.who}>{mine.map(a => {
        const n = now(a), was = saved(a);
        return <CountCard key={key(a)} title={t(a.label)} pic={pic(a) || null} now={n} saved={was} max={top(a)} onSet={v => v && setAmmo([[a, v]])}
          maxLabel={a.full ? t('Full') : t('Max')} onMax={() => setAmmo([[a, top(a)]])} onUndo={() => setAmmo([[a, was]])} />;
      })}</div>}
  </>;
}
