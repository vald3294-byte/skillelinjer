import '@fontsource/saira-condensed/700.css'; import '@fontsource/ibm-plex-sans/400.css';
import { Kort } from './map/kort'; import { REG, EJER, LAND } from './sim/data';
(async () => { await document.fonts.load('700 72px "Saira Condensed"'); await document.fonts.load('12px "IBM Plex Sans"'); const k = new Kort(); await k.start(document.getElementById('k')!, false);
const e = REG.map((r) => EJER[r.id]); k.sætFarver(e.map((x) => LAND[x].farve), e.map(() => null), e, e, (l) => LAND[l].farve, 0.43, 0.12); k.sætNavne(e, (i) => LAND[i].navn);
k.sætEnheder([{ reg: 10, land: 'DEU', farve: '#6b7078', n: 12, org: .8, type: 'inf', ids: [] }]); (window as any).k = k; })();
