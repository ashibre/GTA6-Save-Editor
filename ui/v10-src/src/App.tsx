// The whole page: the frame around it (shell.tsx), the page shown (pages/), and the classic page in its frame for every
// section not rebuilt here yet.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useS, slotOf, pendingOf } from './store';
import { t, when } from './i18n';
import { setFrame, tell, frameGo, frameTab, rewatch } from './bridge';
import { NATIVE } from './menu';
import { PageHead, Empty, Icon } from './blocks/blocks';
import { PAGES, NoSave } from './pages/pages';
import { Side, Top, Rail, Toast } from './shell';
import { Search } from './search';

export function App() {
  const st = useS(), s = slotOf(st), e = st.state, native = NATIVE.has(st.page);
  const framed = !!(e && s && !s.decrypt && !native);
  const [find, setFind] = useState(false);
  const view = useRef<HTMLDivElement>(null);

  // the page-wide classes the styles read
  useEffect(() => {
    const r = document.documentElement;
    r.classList.toggle('side-off', !st.side);
    r.classList.toggle('rail-off', !st.rail);
    r.classList.toggle('has-pending', !!(st.CL?.dirty && st.CL.file === st.file));   // on a phone, the column's Save bar shows then
    r.removeAttribute('data-theme');                  // dark only: the light theme was dropped
    r.lang = st.lang; r.dir = st.lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.toggle('framed', framed);
  });
  // the frame starts under the page's header, wherever that ends at this width
  useLayoutEffect(() => {
    const place = () => view.current && document.documentElement.style.setProperty('--frame-top', Math.round(view.current.getBoundingClientRect().bottom) + 'px');
    place();
    const ro = new ResizeObserver(place); if (view.current) ro.observe(view.current);
    addEventListener('resize', place);
    return () => { ro.disconnect(); removeEventListener('resize', place); };
  });
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); setFind(f => !f); }
      if (ev.key === 'Escape') setFind(false);
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);

  // the classic page: made once a save is open, then kept, with its drafts, for the whole visit (never redrawn)
  const [src] = useState(() => `../index.html?embed=1&tab=${encodeURIComponent(frameTab(st.page) || 'money')}&who=${st.who}&slot=${encodeURIComponent(st.file || '')}`);
  const frameOn = !!e?.slots?.length;

  let page;
  if (!e) page = <Empty icon="spinner" title={st.lost ? t('The engine is not answering') : t('Connecting to the engine…')}>
    {st.lost ? t('The editor must be running on this computer. Start it again, then reload the page.') : null}</Empty>;
  else if (!s && st.page !== 'ps5') page = <NoSave st={e} />;
  else if (s?.decrypt && st.page !== 'ps5') page = <PageHead id={st.page} lead={t('This save is not decrypted yet. Open it in the classic interface to decrypt it, then come back here.')} />;
  else if (native) { const Page = PAGES[st.page]; page = <Page s={s || { file: '' }} />; }
  else page = <PageHead id={st.page} />;

  return <>
    <Side onFind={() => setFind(true)} />
    <Top />
    <main>
      <div className="wrap" id="view" ref={view}><Kept />{page}</div>
      <div className="frame" id="frame">{frameOn ? <iframe id="classic" title="GTA6 Save Editor" src={src} ref={setFrame}
        onLoad={() => { tell({ sg: 'theme', light: false }); frameGo(); rewatch(); }}   /* dark only: the classic page too */ /> : null}</div>
    </main>
    <Rail />
    <Toast />
    <Search open={find} onClose={() => setFind(false)} />
  </>;
}

// changes left unsaved when the page last closed or reloaded: keep them, or drop them
function Kept() {
  const k = pendingOf(useS())?.keep, answer = (yes: boolean) => tell({ sg: 'keep', key: k!.key, yes });
  return k ? <div className="card kept" role="status"><Icon n="save" /><div><b>{t('Unsaved changes from {0}: {1}', when(new Date(k.at * 1000).toISOString()), k.n)}</b>
    <small>{t('They weren’t saved before the page closed. Keep them to carry on where you left off.')}</small></div>
    <button className="btn pri sm" onClick={() => answer(true)}>{t('Keep them')}</button><button className="btn sec sm" onClick={() => answer(false)}>{t('Discard')}</button></div> : null;
}
