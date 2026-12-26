// The frame around every page: the menu on the left, the top bar, the changes column on the right, the toast.
import { useEffect, useState } from 'react';
import { useS, set, keep, slotOf, saveName, pendingOf, pendingN } from './store';
import { t, num, when, LANGS, loadLang, LKEY } from './i18n';
import { tell, frameGo, reloadFrame } from './bridge';
import { MENU, GROUP, WORLD } from './menu';
import { Icon } from './blocks/blocks';
import { go } from './pages/pages';
import { undoMoney } from './money';

export async function setLang(code: string, save = true) {
  code = await loadLang(code);
  if (save) keep(LKEY, code);
  set({ lang: code });
  if (save) reloadFrame();                      // the classic page reads the language as it loads
}

// the page a changed line is on: its group's, World's being two pages
const pageOf = (g: string, label = '') => g === 'World' && !WORLD.some(x => label.startsWith(x) || label.startsWith(t(x))) ? 'skills' : GROUP[g]?.[0];

export function Side({ onFind }: { onFind: () => void }) {
  const st = useS(), c = pendingOf(st);
  const counts: Record<string, number> = {};
  for (const [g, l] of c?.dirty ? c.groups : []) for (const x of l) { const p = pageOf(g, x.label); if (p) counts[p] = (counts[p] || 0) + 1; }
  const here = st.page === 'car' ? 'garage' : st.page.replace(/-classic$/, '');   // a car's Customize page is the Garage's
  return <aside className={'side' + (st.sideOpen ? ' open' : '')} id="side">
    <div className="side-top"><img src="logo.svg" alt="GTA6 Save Editor" className="logo" />
      <button className={'home' + (st.page === 'home' ? ' on' : '')} onClick={() => go('home')}><Icon n="grid" /><span>{t('Home')}</span></button></div>
    <button className="sfind" id="findbtn" title={t('Find a page or an action')} onClick={onFind}><Icon n="search" /><span>{t('Search or do…')}</span><kbd>Ctrl K</kbd></button>
    <nav className="menu" id="menu" aria-label={t('Pages')}>
      {MENU.map(([g, its]) => <div key={g} style={{ display: 'contents' }}>
        <p className="grp">{t(g)}{g === 'Character' ? <span className={'who-now is-' + st.who}>{st.who === 'jason' ? 'Jason' : 'Lucia'}</span> : null}</p>
        {its.map(p => <button key={p.id} className="it" data-page={p.id} aria-current={p.id === here ? 'page' : undefined} onClick={() => go(p.id)}>
          <Icon n={p.i} />{t(p.t)}
          {p.xp ? <span className="xp" title={t('Experimental')}>{t('BETA')}</span> : null}
          {counts[p.id] ? <span className="c">{counts[p.id]}</span> : null}
        </button>)}
      </div>)}
    </nav>
  </aside>;
}

export function Top() {
  const st = useS(), e = st.state, s = slotOf(st), slots = e?.slots || [];
  const [pop, setPop] = useState<'' | 'saves' | 'lang'>('');
  useEffect(() => {                                   // a click elsewhere, or Esc, closes the open list
    if (!pop) return;
    const off = (ev: Event) => { if (ev instanceof KeyboardEvent ? ev.key === 'Escape' : !(ev.target as Element).closest('.savewrap, .langwrap')) setPop(''); };
    addEventListener('click', off); addEventListener('keydown', off);
    return () => { removeEventListener('click', off); removeEventListener('keydown', off); };
  }, [pop]);
  const open = !!(e?.hasSession || e?.localEdit), edited = slots.some(x => x.modified), pending = !!pendingN(st);
  const steps: [string, string][] = [[t('Downloaded'), open ? 'ok' : 'now'], [t('Edit'), !open ? '' : edited && !pending ? 'ok' : 'now'], [t('Send back'), open && edited && !pending ? 'now' : '']];
  const menuBtn = () => innerWidth > 900 ? (keep('v10-side', st.side ? 'off' : 'on'), set({ side: !st.side })) : set({ sideOpen: !st.sideOpen });
  const n = pendingN(st);
  return <header className="top">
    <button className="tb menubtn" id="menubtn" title={t('Show or hide the menu')} aria-label={t('Menu')} onClick={menuBtn}><Icon n="panel" /></button>
    <div className="savewrap">
      <button className="savesel" id="savesel" aria-haspopup="listbox" aria-expanded={pop === 'saves'} disabled={!slots.length} onClick={() => setPop(pop === 'saves' ? '' : 'saves')}>
        <Icon n="save" /><span><b>{saveName(s)}</b><small>{[s?.subtitle, when(s?.savedAt)].filter(Boolean).join(' · ') || (e ? t('Download a save from your PS5') : t('Connecting to the engine…'))}</small></span><Icon n="chevron-down" /></button>
      <div className="menu-pop savelist" id="savelist" hidden={pop !== 'saves'}>{slots.map(x =>
        <button key={x.file} aria-selected={x.file === st.file} onClick={() => { set({ file: x.file }); setPop(''); frameGo(); }}>
          <Icon n="save" /><span><b>{saveName(x)}</b><small>{x.subtitle || ''}{x.decrypt ? ' · ' + t('not decrypted yet') : ''}</small></span>
          {x.modified ? <small>{t('edited')}</small> : null}</button>)}</div>
    </div>
    <span className="sp" />
    <button className="steps" id="steps" title={t('Your PS5 and sending back')} onClick={() => go('ps5')}>
      <span className="ps"><Icon n={e?.localEdit && !e.console ? 'pc' : 'console'} />
        {e?.console ? <>{e.console.name || 'PS5'}<span className={'dot' + (e.paired ? '' : ' off')} title={e.paired ? t('Paired') : t('Not paired yet')} /></> : e?.localEdit ? t('File') : t('No PS5')}</span>
      <ol>{steps.map(([l, c], i) => <li key={i} className={c}><i>{c === 'ok' ? '✓' : i + 1}</i>{l}</li>)}</ol>
    </button>
    <span className="sp" />
    <div className="tools">
      <a className="tb" href="../index.html#help" title={t('Help (classic interface)')} aria-label={t('Help')}><Icon n="help" /></a>
      <a className="tb" href="https://discord.gg/savegarage" target="_blank" rel="noopener noreferrer" title="Discord" aria-label="Discord"><Icon n="discord" /></a>
      <span className="langwrap">
        <button className="tb" id="langbtn" title={t('Language')} aria-label={t('Language')} aria-haspopup="listbox" onClick={() => setPop(pop === 'lang' ? '' : 'lang')}><Icon n="language" /></button>
        <div className="menu-pop langlist" id="langlist" hidden={pop !== 'lang'}>{LANGS.map(([c, name]) =>
          <button key={c} data-lang={c} lang={c} aria-selected={c === st.lang} onClick={() => { setPop(''); setLang(c); }}>{name}</button>)}</div>
      </span>
      <a className="tb" href="../index.html" title={t('Classic interface')} aria-label={t('Classic interface')}><Icon n="external" /></a>
      <button className="tb railbtn" id="railbtn" title={t('Show or hide the changes')} aria-label={t('Changes')} onClick={() => { keep('v10-rail', st.rail ? 'off' : 'on'); set({ rail: !st.rail }); }}>
        <Icon n="panel" className="flip" /><span className="n" id="dn2" hidden={!n}>{n}</span></button>
    </div>
  </header>;
}

// the changes column: the classic page's draft of this save, by section
export function Rail() {
  const st = useS(), s = slotOf(st), c = pendingOf(st), n = pendingN(st), busy = !!c?.busy;
  const note = c?.msg ? c.msg
    : busy && !c?.saving ? t('A task is running (download, send…). Save waits for it to finish.')
    : !n && s?.modified ? t('Everything is saved. Next step: send it back to the PS5.')
    : t('Nothing is written to the save until you click Save.');
  return <aside className="rail" aria-label={t('Changes')}>
    <div className="rail-h"><h2>{t('Changes')}</h2><span className={'n' + (n ? '' : ' z')} id="dn">{n}</span></div>
    <div className="pop" id="pop">{!n || !c
      ? <div className="empty-r"><Icon n={s?.modified ? 'check-circle' : 'pencil'} /><b>{s?.modified ? t('Everything is saved') : t('Nothing changed')}</b>
          {s?.modified ? t('Next step: send it back to the PS5.') : t('Each change will show here, sorted by category, with the before and after.')}</div>
      : c.groups.map(([g, l]) => <div key={g} style={{ display: 'contents' }}>
          <h4><Icon n={GROUP[g]?.[1] || 'pencil'} />{t(g)}<span className="gc">{l.length}</span>
            {GROUP[g] ? <button className="go" onClick={() => go(pageOf(g, l[0]?.label))}>{t('See')}</button> : null}</h4>
          <Lines l={l} group={g} file={s!.file} busy={busy} />
        </div>)}</div>
    <div className="rail-f"><p id="railnote">{note}</p>
      <div className="btns">
        <button className="btn sec sm" id="dundo" disabled={!n || busy} onClick={() => tell({ sg: 'discard' })}>{t('Undo all')}</button>
        <button className="btn pri sm" id="dsave" disabled={!n || busy} onClick={() => tell({ sg: 'save' })}><Icon n={c?.saving ? 'spinner' : 'save'} />{c?.saving ? t('Saving…') : t('Save')}</button>
      </div></div>
  </aside>;
}

// one section's lines: a trophy can add over a thousand, so the first ones and the rest on demand
function Lines({ l, group, file, busy }: { l: { label: string; change: string; money?: string }[]; group: string; file: string; busy: boolean }) {
  const [max, setMax] = useState(12);
  return <><ul>{l.slice(0, max).map((x, i) => <li key={i}>
    <div><b>{x.label}</b><small><span className="ba">{x.change}</span></small></div>
    <button title={t('Undo this change')} aria-label={t('Undo this change') + ': ' + x.label} disabled={busy}
      onClick={() => x.money ? undoMoney(x.money) : tell({ sg: 'undo', file, group, label: x.label, change: x.change })}><Icon n="undo" /></button>
  </li>)}</ul>{l.length > max ? <button className="chip rail-m" onClick={() => setMax(max + 100)}>{t('Show more ({0} left)', num(l.length - max))}</button> : null}</>;
}

export function Toast() {
  const { toast } = useS();
  return <div className={'toast' + (toast ? ' on' : '')} id="toast" role="status" aria-live="polite">{toast ? <><Icon n="check" />{toast}</> : null}</div>;
}
