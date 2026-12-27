/// <reference lib="webworker" />
import { klarStart } from './okonomi';
// Simulationens tråd. Tiden går her, så kortet aldrig hakker.
import type { Verden } from './typer';
import { nyVerden, opdatérDiv, snavset, land } from './verden';
import { døgn } from './tick';
import { kommando } from './kommandoer';
import * as V from './view';
import { datoTekst } from './data2';
import { gemSpil, hentSpil, listeSpil, sletSpil, pakUd, pak } from './gem';

let w: Verden | null = null, fart = 0, spol = false, sidstPost = 0, nyhN = -1, kortNøgle = '', visning = 'lande', visOm: string | undefined, autoGem = true, sidstGem = 0, sidstAuto = 0;
let panel: { navn: string; a: any[] } | null = null;
const FART = [0, 1, 3, 8, 20, 45]; const post = (m: any) => (self as any).postMessage(m);
const VIS: Record<string, (w: Verden, ...a: any[]) => any> = V as any;

function kort(tving = false) { if (!w) return; const f = V.kortFarver(w, visning, visOm); const n = visning + (visOm || '') + f.tone.join('') + f.ctrl.join() + f.ejer.join() + Object.values(f.navne).join(); if (!tving && n === kortNøgle) return; kortNøgle = n; post({ k: 'kort', f }); }
function vis(alt = false) {
  if (!w) return; sidstPost = performance.now(); const m: any = { k: 'stat', top: V.top(w), beg: V.begivenhed(w), fart, spol, enh: V.kortEnheder(w) }; if (panel) { try { m.panel = { navn: panel.navn, a: panel.a, d: VIS[panel.navn](w, ...panel.a) }; } catch (e) { console.error('panel', panel.navn, e); } }
  const n = w.nyheder.length ? w.nyheder[w.nyheder.length - 1].d * 1000 + w.nyheder.length : 0; if (alt || n !== nyhN) { nyhN = n; m.nyh = V.nyheder(w); } post(m); kort(alt);
}
let rest = 0, sidstT = 0, kører = false;
function løkke() {
  kører = false; if (!w || (!fart && !spol)) return; const nu = performance.now(); const dt = Math.min(250, nu - sidstT); sidstT = nu; rest += (spol ? 150 : FART[fart]) * dt / 1000; rest = Math.min(rest, spol ? 40 : 14); const slut = nu + 45;
  while (rest >= 1 && performance.now() < slut) {
    rest--; døgn(w); if (w.stop.length) { const grund = w.stop.slice(); w.stop = []; fart = 0; spol = false; rest = 0; post({ k: 'stop', grund }); vis(true); if (w.slut) post({ k: 'slut', r: V.resultat(w) }); auto(); return; }
    if (w.begivenheder.some((b) => b.land === w!.spiller)) { fart = 0; spol = false; rest = 0; vis(true); return; }
  }
  if (performance.now() - sidstPost > (spol ? 400 : 260)) vis(); auto(); start();
}
function start() { if (kører) return; kører = true; setTimeout(løkke, spol ? 0 : 12); }
async function auto() { if (!w || !autoGem || performance.now() - sidstAuto < 60000 || w.dag - sidstGem < 30) return; sidstAuto = performance.now(); sidstGem = w.dag; try { await gem('auto', 'Automatisk'); } catch (e) { post({ k: 'gemfejl', t: String(e) }); } }
async function gem(id: string, navn: string) { if (!w) return; const c = w.L[w.spiller]; await gemSpil({ id, navn, land: w.spiller, landnavn: c.navn, dag: w.dag, dato: datoTekst(w.dag), tid: Date.now(), hist: w.historisk }, JSON.stringify(w)); }
function klar(x: Verden) { w = x; snavset(w); opdatérDiv(w); fart = 0; spol = false; rest = 0; nyhN = -1; kortNøgle = ''; sidstGem = w.dag; sidstAuto = performance.now(); panel = null; visning = 'lande'; visOm = undefined; w.stop = []; }

type Msg = { id: number; k: string; [k: string]: any };
const H: Record<string, (m: Msg) => any> = {
  ny: (m) => { klar(nyVerden({ seed: m.seed, spiller: m.land, historisk: m.historisk, svær: m.svær })); klarStart(w!); for (const k of m.auto || []) w!.L[m.land].ai[k] = 1; vis(true); return true; },
  hent: async (m) => { const s = await hentSpil(m.gem); klar(JSON.parse(s)); vis(true); if (w!.slut) post({ k: 'slut', r: V.resultat(w!) }); return true; },
  fil: async (m) => { const x = JSON.parse(await pakUd(m.data)); if (!x || !Array.isArray(x.R) || !x.L || x.R.length !== 593 || !x.L[x.spiller]) throw new Error('Filen er ikke et gemt spil fra Skillelinjer'); klar(x); vis(true); if (w!.slut) post({ k: 'slut', r: V.resultat(w!) }); return true; },
  gem: async (m) => { await gem(m.gem || 'g' + Date.now(), m.navn); return true; }, slet: (m) => sletSpil(m.gem), liste: () => listeSpil(),
  eksport: async (m) => { const s = m.gem ? await hentSpil(m.gem) : JSON.stringify(w); return { data: await pak(s), navn: m.gem || (w ? `${w.spiller}-${datoTekst(w.dag).replace(/[. ]+/g, '-')}` : 'spil') }; },
  fart: (m) => { if (!w || w.slut || w.fred || !land(w, w.spiller) && !w.tabt && !w.L[w.spiller].eksil && false) return false; if (w.begivenheder.some((b) => b.land === w!.spiller)) { fart = 0; spol = false; vis(true); return false; } fart = m.n; spol = !!m.spol; sidstT = performance.now(); rest = Math.max(rest, fart || spol ? 0.9 : 0); start(); vis(); return true; },
  kom: (m) => { if (!w) return { ok: false }; const r = kommando(w, m.n, m.a); if (w.stop.length) { const g = w.stop.slice(); w.stop = []; if (m.n !== 'svar') post({ k: 'stop', grund: g }); } vis(true); return r; },
  panel: (m) => { panel = m.navn ? { navn: m.navn, a: m.a || [] } : null; if (w && panel) vis(); return true; },
  spørg: (m) => (w ? VIS[m.navn](w, ...(m.a || [])) : null),
  visning: (m) => { visning = m.v; visOm = m.om; kort(true); return true; }, opsæt: (m) => { if (m.auto !== undefined) autoGem = m.auto; return true; }, resultat: () => (w ? V.resultat(w) : null),
  // kun til prøver: spol til en bestemt dag uden stop
  _spring: (m) => { while (w && w.dag < m.dag && !w.slut) { døgn(w); w.stop = []; if (w.fred) kommando(w, 'fred', [{}]); while (w.begivenheder.some((b) => b.land === w!.spiller)) kommando(w, 'svar', [w.begivenheder.findIndex((b) => b.land === w!.spiller), 0]); } vis(true); if (w?.slut) post({ k: 'slut', r: V.resultat(w) }); return w?.dag; },
};
self.onmessage = async (e: MessageEvent<Msg>) => { const m = e.data; try { const r = await H[m.k](m); post({ k: 'svar', id: m.id, r }); } catch (err: any) { post({ k: 'svar', id: m.id, fejl: String(err?.message || err) }); if (m.k !== 'fil') console.error(err); } };
