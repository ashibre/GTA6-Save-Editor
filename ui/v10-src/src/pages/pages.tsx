// The pages drawn by this page (menu.ts NATIVE). Every other page is the classic page's section, in the frame.
import type { ReactNode } from 'react';
import { useS, set, get, saveName, pendingN, pendingOf } from '../store';
import { t, money, when } from '../i18n';
import { PageHead, Icon, Duo, Avatar, Chip, AmountCard, Risk, RiskLegend, type RiskKind } from '../blocks/blocks';
import { frameGo } from '../bridge';
import { moneyItems, moneyNow, moneySaved, setMoney, addBank, maxAll, resetMoney, key, KIND, limit, stacksOn, setStacks, repairOn, setRepair, unstick, tierOf, setTier } from '../money';
import type { EngineState, MoneyItem, Slot, Who } from '../types';
import { Consumables } from './consumables';
import { Ammo } from './ammo';
import { Garage, CarPage } from './garage';
import { Stats, AllStats, SaveData } from './stats';
import { Completion, Missions, Trophies } from './progress';
import { World, Skills, Teleport, Fix } from './world';
import { Body, NpcSwap, Wardrobe } from './look';

export function go(page: string) { set({ page, sideOpen: false }); frameGo(); scrollTo(0, 0); }
const Btn = ({ kind, icon, children, onClick }: { kind: string; icon: string; children: ReactNode; onClick: () => void }) =>
  <button className={'btn ' + kind} onClick={onClick}><Icon n={icon} />{children}</button>;
const Classic = ({ kind, icon, children }: { kind: string; icon: string; children: ReactNode }) =>
  <a className={'btn ' + kind} href="../index.html"><Icon n={icon} />{children}</a>;

// the one-time setup: PS5, GarlicSaves, pairing
function Setup({ st, noPs5, signed }: { st: EngineState; noPs5: string; signed: string }) {
  const steps: [string, string, boolean][] = [
    [t('Find the PS5'), st.console ? `${st.console.name} · ${st.console.host}` : noPs5, !!st.console],
    [t('Sign in to GarlicSaves'), st.garlic?.signedIn ? signed : t('Not signed in yet'), !!st.garlic?.signedIn],
    [t('Pair the PS5'), st.paired ? t('Paired') : t('Not paired yet'), !!st.paired]];
  return <div className="card setup">{steps.map(([l, x, ok]) =>
    <div className="su" key={l}>{ok ? <Icon n="check-circle" className="ok" /> : <Icon n="time" />}<b>{l}</b><small>{x}</small></div>)}</div>;
}

export function NoSave({ st }: { st: EngineState }) {
  return <>
    <header className="ph"><div><p className="ph-eyebrow">{t('Welcome')}</p><h1>{t('No save open')}</h1>
      <p className="lead">{t('Download a save from your PS5, or open a file already on this computer. For now these steps are done in the classic interface, on the same engine: come back here afterwards.')}</p></div></header>
    <Setup st={st} noPs5={t('Not found yet')} signed={t('Signed in')} />
    <p style={{ marginTop: 'var(--sg-space-5)' }}><Classic kind="pri" icon="download">{t('Download a save (classic interface)')}</Classic></p>
  </>;
}

function Home({ s }: { s: Slot }) {
  const st = useS();
  const total = moneyItems().filter(x => ['bank', 'savings', 'cash'].includes(x.kind)).reduce((a, x) => a + moneyNow(x), 0);
  const kpi = (page: string, icon: string, label: string, v: ReactNode, sub: string, cls = '') =>
    <button className="card kpi" onClick={() => go(page)}><span className="l"><Icon n={icon} />{label}</span><div className={'v ' + cls}>{v}</div><span className="s">{sub}</span></button>;
  return <>
    <PageHead id="home" lead={`${s.subtitle || saveName(s)}${s.savedAt ? ' · ' + t('saved by the game on {0}', when(s.savedAt)) : ''}. ${t('Choose what you want to change, or type it with Ctrl K.')}`} />
    <div className="card hero"><Duo />
      <div><h3>{s.subtitle || saveName(s)}</h3><p>{saveName(s)}{s.modified ? ' · ' + t('edited, ready to send back') : ''}</p></div>
      <Btn kind="sec" icon="bank" onClick={() => go('money')}>{t('Edit the money')}</Btn></div>
    <div className="kpis">
      {kpi('money', 'bank', t('Money'), money(total), t('bank, savings and cash'), 'num')}
      {kpi('garage', 'car', t('Garage'), t('Vehicles'), t('Cars, properties, plates'))}
      {kpi('wardrobe', 'hanger', t('Wardrobe'), t('Outfits'), t('Clothes, hair, guns'))}
      {kpi('ps5', 'console', t('Your PS5'), st.state?.console ? st.state.console.name : t('File'), s.modified ? t('save ready to send back') : t('download, send back'))}
    </div>
  </>;
}

function Money() {
  useS();                                    // redrawn with the draft and the save
  const items = moneyItems();
  if (!items.length) return <PageHead id="money" lead={t('This save has no money account the engine can read.')} />;
  // whose each account is: cash is each character's own (inventory 0 Lucia's); the bank, savings, BuckMe pending and the
  // bed stash are the couple's (kept in Lucia's inventory, spent by both)
  const HINT: Record<string, string> = { bank: 'The account both of them spend from, in the BuckMe app.', savings: 'Money set aside, apart from the bank.',
    pending: 'Deposits on their way to the bank: the game pays them in by itself.', stash: 'Cash hidden in the safehouse bed.' };
  // why each account or option is experimental (engine: bank stacks may not be spendable, BuckMe past its cap and the
  // bed stash are untested)
  const optRisk = (x: MoneyItem): RiskKind => x.kind === 'bank' ? 'spend' : 'untested';
  // what a card needs beyond its amount: the bank's problem with its fix, past the maximum (bank, BuckMe pending)
  const extra = (x: MoneyItem): ReactNode => {
    const now = moneyNow(x), out: ReactNode[] = [];
    if (x.kind === 'bank') {
      const fixed = <p className="ok"><Icon n="check" />{t('Will be fixed when you save.')}</p>;
      if (x.stuck! > 0) out.push(<div key="pb" className="mc-alert"><p>{t('{0} of the bank can’t be spent: an older version put it in Family Savings boxes under the bank.', money(x.stuck!))}</p>
        {pendingHas(x) ? fixed : <button className="btn pri" onClick={() => unstick(x)}>{t('Make it spendable')}</button>}</div>);
      else if (x.value > x.max && !stacksOn(x)) out.push(<div key="pb" className="mc-alert"><p>{t('{0} of the bank is above the safe maximum of {1}. The game may not let you spend it.', money(x.value - x.max), money(x.max))}</p>
        {now > x.max ? <button className="btn pri" onClick={() => setMoney([[x, x.max]])}>{t('Make it spendable')}</button> : fixed}</div>);
      else if (x.foreignBoxes! > 0) out.push(<div key="pb" className="mc-alert"><p>{t('BuckMe shows a limit {0} higher than the game gives you: an older version put Family Savings boxes under the bank. The money in the bank stays as it is.', money(x.extraLimit || 0))}</p>
        {repairOn(x) ? <p className="ok"><Icon n="check" />{t('Will be fixed when you save.')} <button className="chip" onClick={() => setRepair(x, false)}>{t('Undo')}</button></p>
          : <button className="btn pri" onClick={() => setRepair(x, true)}>{t('Fix the BuckMe limit')}</button>}</div>);
    }
    const up = tierOf(x), more = (x.tiers || []).filter(y => y.max > x.max);
    // the bank's money boxes of a higher BuckMe tier; not beside a problem to fix first
    if (more.length && !(x.stuck! > 0) && !(x.foreignBoxes! > 0) && (up || x.value <= x.max))
      out.push(<details key="ti" className="mc-more" open={!!up || undefined}>
        <summary><Icon n="chevron-down" /><span>{t('Need a higher BuckMe limit?')}</span><Risk kind="untested" /></summary>
        <div className="presets mc-tier">{more.map(y => <button key={y.tier} className="chip" aria-pressed={up?.tier === y.tier} onClick={() => setTier(x, up?.tier === y.tier ? null : y.tier)}>
          {up?.tier === y.tier ? <Icon n="check" /> : null}{t('Raise to {0}', money(y.max))}</button>)}</div>
        <p>{t('Adds the money boxes BuckMe gets later in the story, so your bank can hold more and shops can spend all of it. Your money stays as it is until you change the amount. The app can keep its early look. We don’t know yet what the game does when the story adds a box you already have, so keep a copy of your save.')}</p>
      </details>);
    if ((x.kind === 'bank' || x.kind === 'pending') && (x.maxStacks || 0) > x.max)
      // folded under the card ("Need more than $2,000,000?"), open while it is on, its risk shown even when folded
      out.push(<details key="st" className="mc-more" open={stacksOn(x) || undefined}>
        <summary><Icon n="chevron-down" /><span>{t('Need more than {0}?', money(x.max))}</span><Risk kind={optRisk(x)} /></summary>
        <label className="chip sw"><input type="checkbox" role="switch" checked={stacksOn(x)} disabled={x.kind === 'pending' && x.value > x.max}
          onChange={e => setStacks(x, e.target.checked)} />{t('Allow more than {0}', money(x.max))}</label>
        <p>{x.kind === 'pending'
          ? t('Up to {0}. Above {1}, the deposits are queued in larger amounts: the game may refuse them. Not tested on a PS5 yet. Keep a copy of your save.', money(x.maxStacks!), money(x.max))
          : t('Up to {0}. Above {1}, the money goes into extra stacks the game may not let you spend: a player couldn’t pay by phone with it. With many stacks, the game can nearly freeze when it pays.', money(x.maxStacks!), money(x.max))}</p>
      </details>);
    // the bed stash itself is untested: said at the card's foot, where the other cards have their option
    if (x.kind === 'stash') out.push(<div key="st" className="mc-more mc-foot"><span>{t('Editing this account')}</span><Risk kind="untested" /></div>);
    return out.length ? out : null;
  };
  const card = (x: MoneyItem) => {
    const now = moneyNow(x), cash = x.kind === 'cash', who: Who = x.inv === 0 ? 'lucia' : 'jason';
    const steps: [string, number][] = cash ? [['+1 k', 1e3], ['+5 k', 5e3]] : [['+100 k', 1e5], ['+1 M', 1e6]];
    return <AmountCard key={key(x)} cls={(cash ? 'is-' + who : 'k-' + x.kind) + (stacksOn(x) ? ' xp-on' : '')}
      face={cash ? <span className="duo"><Avatar who={who} /></span> : <span className="ic"><Icon n={KIND[x.kind][1]} /></span>}
      title={cash ? (who === 'lucia' ? 'Lucia' : 'Jason') : t(KIND[x.kind][0])}
      hint={cash ? t(who === 'lucia' ? 'What Lucia carries on her.' : 'What Jason carries on him.') : t(HINT[x.kind])}
      now={now} saved={moneySaved(x)} max={limit(x)} onSet={v => setMoney([[x, v]])}
      shortcuts={[...steps.map(([l, n]): [string, () => void] => [l, () => setMoney([[x, now + n]])]), [t('Max'), () => setMoney([[x, limit(x)]])]]}>{extra(x)}</AmountCard>;
  };
  const cash = items.filter(x => x.kind === 'cash'), shared = items.filter(x => x.kind !== 'cash');
  const risks = shared.flatMap((x): RiskKind[] => x.kind === 'stash' ? ['untested'] : [...((x.maxStacks || 0) > x.max ? [optRisk(x)] : []), ...(x.tiers?.length ? ['untested' as const] : [])]);
  const total = shared.reduce((a, x) => a + moneyNow(x), 0);
  return <>
    <PageHead id="money" noWho lead={t('Type an amount or use the shortcuts. The old amount stays shown until you save.')} />
    <div className="presets">
      <Chip onClick={() => addBank(1e6)}>{t('+1 M in the bank')}</Chip>
      <Chip onClick={() => addBank(1e7)}>{t('+10 M in the bank')}</Chip>
      <Chip onClick={maxAll}>{t('Everything to the maximum')}</Chip>
      <Chip onClick={resetMoney}>{t('Put it back as before')}</Chip>
    </div>
    {cash.length ? <div className="mc-grid">{cash.map(card)}</div> : null}
    {shared.length ? <section className="who-block">
      <h2 className="who-h"><Duo />{t('Shared by Lucia and Jason')}<span className="num">{money(total)}</span></h2>
      <div className="mc-grid two">{shared.map(card)}</div>
    </section> : null}
    <RiskLegend kinds={risks} />
  </>;
}

const pendingHas = (x: MoneyItem) => !!pendingOf(get())?.money?.[key(x)];   // an edit of it waits in the draft

function Ps5({ s }: { s: Slot }) {
  const st = useS(), e = st.state!, n = pendingN(st);
  return <>
    <PageHead id="ps5" lead={t('Your PS5 sends the save to this computer, you edit it, then the PS5 takes it back. Nothing is installed on the console.')} />
    <div className="loop">
      <div className="card lp"><span className="ic"><Icon n="download" /></span><h3>{t('Download a save')}</h3>
        <p>{e.localEdit ? t('A file is open on its own, without a PS5.') : t('The open save comes from your PS5.')}</p>
        <Classic kind="sec" icon="download">{t('Download (classic interface)')}</Classic></div>
      <div className="card lp"><span className="ic"><Icon n="upload" /></span><h3>{t('Send back to the PS5')}</h3>
        <p>{n ? t('Changes to save first: {0}.', n) : s.modified ? t('The changes are saved and ready.') : t('Nothing to send back yet.')}</p>
        <Classic kind={s.modified && !n ? 'pri' : 'sec'} icon="send">{t('Send back (classic interface)')}</Classic></div>
    </div>
    <div className="sec-t"><h2>{t('One-time setup')}</h2></div>
    <Setup st={e} noPs5={t('No PS5 chosen')} signed={t('Your PSN password is never asked for')} />
  </>;
}

export const PAGES: Record<string, (p: { s: Slot }) => ReactNode> = { home: Home, money: Money, ps5: Ps5, consumables: Consumables, ammo: Ammo, garage: Garage, car: CarPage,
  stats: Stats, all: AllStats, data: SaveData, completion: Completion, missions: Missions, trophies: Trophies, world: World, skills: Skills, teleport: Teleport, fix: Fix, body: Body, npcswap: NpcSwap, wardrobe: Wardrobe };
