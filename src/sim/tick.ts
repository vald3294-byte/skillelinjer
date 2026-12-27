// Ét døgn i verden
import type { Verden } from './typer';
import { SLUTDAG, datoAf, årAf } from './data2';
import { alle, iKrig, divAf, mods, opdatérDiv, linje, land, cache, nyhed, forholdTjek } from './verden';
import { økonomiDag, økonomiMåned, handelTjek, råstoffund, sum } from './okonomi';
import { hærDag, træningDag } from './haer';
import { hærPlan, hærAI } from './plan';
import { flådeDag, flådeAI } from './flaade';
import { luftDag, luftAI, luftForsyning } from './luft';
import { politikUge, nedlov } from './politik';
import { forskDag, forskAI } from './forskning';
import { målUge } from './maal';
import { begDag } from './begivenheder';
import { koldUge, verdenUge, oprørVandt } from './koldkrig';
import { diploMåned, kravDag } from './diplomati';
import { krigstilstand, krigSlutTjek, forsvind } from './krig';
import { byggeAI, produktionAI, hærstørrelseAI, loveAI, udenrigsAI, handelAI } from './ai';
import { hærstyrke } from './verden';

const krig0 = (w: Verden, t: string) => iKrig(w, t);
export function døgn(w: Verden) {
  if (w.slut || w.fred) return; w.dag++; const d = w.dag; forholdTjek(w); begDag(w); if (w.krige.length) { for (const k of w.krige) if (d - k.sidst === 1 && k.slut === undefined) void 0; }
  hærDag(w); flådeDag(w); luftDag(w); if (w.tabt) oprørVandt(w);
  const l = Object.values(w.L); for (let i = 0; i < l.length; i++) {
    const c = l[i]; if (!c.findes) continue; const t = c.id, spil = t === w.spiller, a = c.ai; const dt = spil ? 1 : krig0(w, t) ? 2 : 4; if ((d + i) % dt === 0) økonomiDag(w, t, dt); if (c.træner.length) træningDag(w, t); forskDag(w, t); const f = (d + i) % 7, krig = iKrig(w, t), rolig = !spil && !krig && !c.stormagt, uge2 = !rolig || (d + i) % 14 === 0;
    if (f === 0) { politikUge(w, t); målUge(w, t); koldUge(w, t); luftForsyning(w, t); if (uge2) { if (!spil || a.autoForsk) forskAI(w, t); if (!spil || a.autoByg) byggeAI(w, t); if (!spil || a.autoHær) hærstørrelseAI(w, t); } }
    if ((d + i) % (rolig ? 28 : 14) === 3) { if (!spil || a.autoProd) produktionAI(w, t); if (!spil || a.autoLove) loveAI(w, t); if (!spil) udenrigsAI(w, t); else a.trussel = 0; } if ((d + i) % 30 === 5) { if (!spil || a.autoHandel) handelAI(w, t); nedlov(w, t); økonomiMåned(w, t); }
    if (krig ? (d + i) % 6 === 1 : (d + i) % 45 === 1) { if (!spil || a.autoGeneral) hærAI(w, t); } if (krig ? (d + i) % 10 === 2 : (d + i) % 60 === 2) { if (!spil || a.autoFlåde) flådeAI(w, t); if (!spil || a.autoFly) luftAI(w, t); }
  }
  for (const h of w.H) if ((d + h.id) % (iKrig(w, h.c) ? (h.c === w.spiller ? 2 : 3) : h.c === w.spiller ? 6 : 25) === 0) hærPlan(w, h);
  if (d % 7 === 0) { verdenUge(w); kravDag(w); krigSlutTjek(w); } if (d % 15 === 0) handelTjek(w); if (d % 30 === 0) { diploMåned(w); krigstilstand(w); for (const c of alle(w)) c.kasse = Math.min(c.kasse, c.bnp * 2); for (const c of alle(w)) if (c.id !== w.spiller && !c.eksil && !iKrig(w, c.id) && !w.R.some((r) => r.ejer === c.id)) forsvind(w, c.id); for (const c of alle(w)) if (c.ai.dødePop) { const s = sum(w, c.id).hjemPop; const p = Math.min(0.02, c.ai.dødePop / Math.max(1, s)); for (const r of w.R) if (r.ejer === c.id) r.pop *= 1 - p; c.ai.dødePop = 0; } }
  const t = datoAf(d); if (t.getUTCDate() === 1 && t.getUTCMonth() === 0) år(w); if (d >= SLUTDAG) { w.slut = true; årsstatus(w, 2027); w.stop.push('Året er 2026. Din tid ved magten er forbi.'); }
}
function årsstatus(w: Verden, å: number) { for (const c of alle(w)) { c.hist.push({ år: å - 1, bnp: Math.round(c.bnp * 10) / 10, pop: Math.round(sum(w, c.id).pop), mil: Math.round(hærstyrke(w, c.id)), stab: Math.round(c.stab), lev: Math.round(c.lev) }); } }
function år(w: Verden) { råstoffund(w); årsstatus(w, årAf(w.dag)); const s = w.L[w.spiller]; if (s?.findes) { const pl = alle(w).sort((a, b) => b.bnp - a.bnp).findIndex((c) => c.id === s.id) + 1; if (årAf(w.dag) % 10 === 0) { linje(w, s.id, `${årAf(w.dag)}: verdens ${pl}. største økonomi`, 'andet'); nyhed(w, `Nyt årti: Vi er verdens ${pl}. største økonomi.`, 'økonomi', s.id, 1); } } }
void divAf; void mods; void opdatérDiv; void land; void cache;
