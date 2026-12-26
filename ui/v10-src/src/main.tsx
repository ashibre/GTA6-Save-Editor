import { createRoot } from 'react-dom/client';
import './v10.css';      // the mockup's styles (_preview/v10.html)
import './extra.css';    // what the real page adds to them
import { App } from './App';
import { firstLang } from './i18n';
import { setLang } from './shell';
import { poll } from './bridge';

const { code, stored } = firstLang();
// a first choice is stored at once, so the classic page in the frame starts in the same language
setLang(code, !stored).then(() => { createRoot(document.getElementById('root')!).render(<App />); poll(); });
