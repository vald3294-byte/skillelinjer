// Befolkning, BNP, statskasse, byggeri, produktion, råstoffer og handel
import type { Verden, Land, Linje, Linjeprod } from './typer';
import { REG, NABO, UD, RES, BYG, RÅ, årAf, HAVNABO, rid } from './data2';
import { M, regAf, ctrlAf, klem, land, alle, iKrig, venner, erHjem, nyId, holdning, gen, divAf, skab, rel, nyhed, linje, stop, modSnavs, fjender, cache, harLås, medKrig } from './verden';

export interface Sum { civ: number; mil: number; dok: number; res: Record<string, number>; pop: number; bnp: number; hjemPop: number; kolPop: number; dev: number; reaktor: number; dag: number; havn: boolean; vp: number }
const sumCache = new WeakMap<Verden, Map<string, Sum>>();
export function sum(w: Verden, t: string): Sum {
  let m = sumCache.get(w); if (!m) sumCache.set(w, (m = new Map())); const g = m.get(t); if (g && w.dag - g.dag < 6 && w.dag >= g.dag) return g;
  const s: Sum = { civ: 0, mil: 0, dok: 0, res: {}, pop: 0, bnp: 0, hjemPop: 0, kolPop: 0, dev: 1, reaktor: 0, dag: w.dag, havn: false, vp: 0 }; for (const r of RES) s.res[r] = 0;
  for (const i of ctrlAf(w, t)) {
    const r = w.R[i]; const egen = r.ejer === t; const f = (egen ? 1 : 0.4 * (1 - r.modstand)) * (1 - r.skade); s.civ += r.civ * f; s.mil += r.mil * f; s.dok += r.dok * f; s.reaktor += r.reaktor * f; for (const k in r.res) s.res[k] += r.res[k] * f * (0.7 + r.infra * 0.05);
    const b = (r.pop * r.dev * (1 - r.skade * 0.7)) / 1000; s.bnp += b * (egen ? 1 : 0.3); if (egen) { s.pop += r.pop; if (erHjem(w, t, i)) s.hjemPop += r.pop; else s.kolPop += r.pop; } if (REG[i].hav.length) s.havn = true;
  }
  const syn = M(w, t, 'synteseolie'); if (syn && s.mil > 8) { s.res.olie += Math.min(syn, s.res.kul * 0.12); s.res.gummi += Math.min(syn * 0.6, s.res.kul * 0.08); }
  const rm = 1 + M(w, t, 'ressource'); for (const k in s.res) s.res[k] *= rm; s.dev = s.pop ? (s.bnp * 1000) / Math.max(1, s.pop) : 1; m.set(t, s); return s;
}
export const sumSnavs = (w: Verden, t?: string) => { const m = sumCache.get(w); if (!m) return; if (t) m.delete(t); else m.clear(); };
export const prisIndeks = (w: Verden) => 1 + Math.max(0, årAf(w.dag) - 1936) * 0.022;
export const pladser = (w: Verden, i: number) => { const r = w.R[i]; return Math.round(3 + 1.1 * Math.sqrt((r.pop * r.dev) / 1000) * (1 + r.infra * 0.05)); };
export const brugtPlads = (w: Verden, i: number) => { const r = w.R[i]; let n = r.civ + r.mil + r.dok; const c = w.L[r.ejer]; if (c) for (const b of c.bygger) if (b.reg === i && (b.type === 'civ' || b.type === 'mil' || b.type === 'dok')) n++; return n; };
export const byggepris = (w: Verden, type: string) => BYG[type].pris * prisIndeks(w) * (type === 'civ' ? 1.7 : 1);
export function kanBygge(w: Verden, t: string, type: string, i: number): string | null {
  const r = w.R[i], b = BYG[type]; if (!b) return 'Ukendt byggeri'; if (r.ctrl !== t || (r.ejer !== t && r.ejer && !['infra', 'fort', 'luft', 'havn', 'depot', 'aa'].includes(type))) return 'Du styrer ikke regionen'; if (!harLås(w, t, b.kræver)) return 'Kræver teknologien Atomreaktor';
  if (type === 'civ' || type === 'mil' || type === 'dok') { if (type === 'dok' && !REG[i].hav.length) return 'Kræver kyst'; if (brugtPlads(w, i) >= pladser(w, i)) return 'Ingen ledige byggepladser'; return null; }
  if (type === 'havn' && !REG[i].hav.length) return 'Kræver kyst'; const i2 = w.L[t].bygger.filter((x) => x.reg === i && x.type === type).length; if (((r as any)[type] as number) + i2 >= b.max) return 'Fuldt udbygget'; return null;
}
export function byg(w: Verden, t: string, type: string, reg: number) { const f = kanBygge(w, t, type, reg); if (f) return f; w.L[t].bygger.push({ id: nyId(w), type, reg, frem: 0, pris: byggepris(w, type) }); return null; }

export function forbrugLinjer(w: Verden, t: string): Linje[] { const s = sum(w, t); const f = klem(M(w, t, 'forbrug') || 0.3, 0.08, 0.5); return [[`Varer til befolkningen (${Math.round(f * 100)} % af alle fabrikker)`, Math.round((s.civ + s.mil + s.dok) * f * 10) / 10]]; }
export const byggeFab = (w: Verden, t: string) => { const s = sum(w, t); return Math.max(s.civ * 0.12, s.civ - forbrugLinjer(w, t)[0][1]); };
export const byggeFart = (w: Verden, t: string) => 8 * Math.max(0.2, 1 + M(w, t, 'byg')) * stabFaktor(w.L[t]);
export const stabFaktor = (c: Land) => klem(0.65 + c.stab * 0.006, 0.6, 1.2);
export const fabUd = (w: Verden, t: string) => 6.5 * Math.max(0.2, 1 + M(w, t, 'prod')) * stabFaktor(w.L[t]);
export const udstyrPris = (w: Verden, t: string, k: string) => { const u = UD.udstyr[k] || UD.skibe[k]; const g = k === 'konvoj' ? 1936 : Math.max(1936, gen(w, t, k)); return u.ic * (1 + (g - 1936) * 0.04); };

export function budget(w: Verden, t: string): { ind: Linje[]; ud: Linje[] } {
  const c = w.L[t], s = sum(w, t), år = 1; const b = c.bnp; const skat = klem(M(w, t, 'skat'), 0.05, 0.6) * klem(0.75 + c.stab / 250, 0.7, 1.1); const ind: Linje[] = [['Skatter', b * skat * år]], ud: Linje[] = [['Velfærd', b * klem(M(w, t, 'velfærd'), 0.01, 0.4)]];
  const fab = Math.max(6, s.civ + s.mil + s.dok), pr = b / fab; const iBrug = Math.min(s.mil, c.prod.filter((p) => !UD.skibe[p.type]).reduce((a, p) => a + p.fab, 0)), dBrug = Math.min(s.dok, c.prod.filter((p) => UD.skibe[p.type]).reduce((a, p) => a + p.fab, 0));
  ud.push(['Våbenproduktion', (iBrug * 0.2 + dBrug * 0.2) * pr]); const bf = c.bygger.length ? Math.min(byggeFab(w, t), c.bygger.length * 12) : 0; ud.push(['Byggeri', bf * pr * 0.13]);
  ud.push(['Hærens drift', c.mandBrugt * Math.max(0.8, s.dev) * 0.0022]); let sk = 0; for (const f of w.F) if (f.c === t) for (const k in f.skibe) sk += f.skibe[k] * UD.skibe[k].mand; let fl = 0; for (const e of w.W) if (e.c === t) fl += e.n; ud.push(['Flåde og fly', (sk * 0.012 + fl * 0.0012) * Math.max(1, s.dev / 4)]);
  let im = 0, ex = 0; for (const h of w.handler) { if (h.til === t) im += h.n * råPris(w, h.res); if (h.fra === t) ex += h.n * råPris(w, h.res); } if (ex) ind.push(['Salg af råstoffer', ex]); if (im) ud.push(['Køb af råstoffer', im]);
  if (c.atom) ud.push(['Atomarsenal', c.atom * 0.004 * s.dev]); const sp = Object.values(c.spioner).reduce((a, v) => a + v, 0); if (sp) ud.push(['Efterretningsvæsen', sp * 0.00002 * b]); if (c.rumProg) ud.push(['Rumprogram', b * 0.004]);
  if (c.kasse < 0) ud.push(['Renter af gæld', -c.kasse * 0.035]); return { ind, ud };
}
export const råPris = (w: Verden, r: string) => (w.pris[r] || 1) * ({ kul: 0.015, jern: 0.03, olie: 0.04, gummi: 0.05, bauxit: 0.04, metal: 0.06, uran: 0.12 } as Record<string, number>)[r] * (1 + Math.max(0, årAf(w.dag) - 1936) * 0.05);

/** Hvor tæt på de rigeste et land kan komme: startpunkt, styre, størrelse og lidt held pr. land */
function potentiale(w: Verden, t: string, nu: number, pop: number): number { const c = w.L[t]; if (c.ai.relStart === undefined) c.ai.relStart = nu; let x = w.seed * 31 + 7; for (let i = 0; i < t.length; i++) x = Math.imul(x ^ t.charCodeAt(i), 16777619); x = Math.imul(x ^ (x >>> 13), 1274126177); const held = ((x ^ (x >>> 16)) >>> 0) / 4294967296; const stor = pop > 250000; return klem(Math.max(stor ? 0.12 + held * 0.32 + (c.ideologi === 'demo' ? 0.03 : 0) : 0.24 + held * 0.5 + (c.ideologi === 'demo' ? 0.12 : 0), Math.min(1, (c.ai.relStart as number) * 1.05)), stor ? 0.12 : 0.2, 1); }
/** Årlig vækst i procent, linje for linje */
export function vækstLinjer(w: Verden, t: string): Linje[] {
  const c = w.L[t], s = sum(w, t), l: Linje[] = []; const år = årAf(w.dag); const front = 6.2 * Math.pow(1.0195, år - 1936); l.push(['Almindelig fremgang', 0.95]); const teknologi = Object.keys(c.tek).length; const vm = M(w, t, 'vækst'); let tv = 0; for (const id in c.tek) tv += TEKV(id); if (tv) l.push([`Teknologi (${teknologi} opfindelser)`, tv * 0.3]); l.push(['Love, ministre og nationale forhold', vm - tv]);
  const ind = klem((c.stab - 32) / 45, 0, 1.15); const pot = potentiale(w, t, s.dev / front, s.pop); const h = klem(1 - s.dev / (front * pot), 0, 1) * 3.6 * ind * (s.dev / (s.dev + 1.9)) * (år < 1946 ? 0.35 : år < 1980 ? (s.pop > 250000 ? 0.5 : 0.8) : 1.05); if (h > 0.02) l.push(['Indhentning af de rigeste lande', h]); const loft = s.dev / (front * pot); if (loft > 1.1) l.push([pot > 0.9 ? 'Allerede blandt de rigeste' : 'De lette fremskridt er brugt op', -Math.min(5, (loft - 1.1) * 3)]);
  if (s.pop > 250000) l.push(['Svært at styre så stort et land', -Math.min(1.3, Math.log(s.pop / 250000) * 0.62)]); if (år >= 1946) { const q = Math.floor((år - 1946) / 9); let x = w.seed * 7 + q * 131; for (let i = 0; i < t.length; i++) x = Math.imul(x ^ t.charCodeAt(i), 16777619); x = Math.imul(x ^ (x >>> 13), 1274126177); const v = (((x ^ (x >>> 16)) >>> 0) / 4294967296 - 0.5) * 1.5; l.push([v > 0 ? 'Medvind i verdensøkonomien' : 'Modvind i verdensøkonomien', v]); }
  if (c.stab < 35) l.push(['Uro og lav stabilitet', (c.stab - 35) * 0.06]); if (år < 1946) { const op = klem((s.mil / Math.max(5, s.civ + s.mil) - 0.12) * 9, 0, 3.2); if (op > 0.05) l.push(['Oprustning giver arbejde til alle', op]); } if (iKrig(w, t)) l.push(['Krig', s.mil > 20 || c.stormagt ? -0.6 : -1.5]); if (c.kasse < -c.bnp * 0.7) l.push(['Gældskrise', -Math.min(2, (-c.kasse / c.bnp - 0.7) * 2)]);
  let hb = 0; for (const x of handelAf(w).get(t) || INGEN) hb += x.n; if (hb) l.push(['Udenrigshandel', Math.min(0.4, hb * 0.004)]); for (const o of alleSanktioner(w, t)) { const v = -0.02 * Math.sqrt(w.L[o]?.bnp || 0); if (v < -0.02) l.push([`Sanktioner fra ${w.L[o].navn}`, Math.max(-0.7, v)]); }
  return l;
}
import { TEKID } from './data2'; const TEKV = (id: string) => TEKID[id]?.effekt?.vækst || 0;
export const alleSanktioner = (w: Verden, t: string) => { const l: string[] = []; for (const o in w.L) if (w.L[o].findes && w.rel[o + '>' + t]?.sanktion) l.push(o); return l.slice(0, 12); };
/** Lande, som mange flytter til efter krigen */
const INDVANDRING = new Set(['USA', 'CAN', 'AUS', 'NZL']);
/** Faldne og invalider mangler i årgangene, indtil nye vokser op */
export const varigeTab = (c: Land) => Math.max(0, c.tab - ((c.ai.helet as number) || 0)) * 0.35;
export function klarStart(w: Verden) { for (const c of alle(w)) { c.mand = Math.max(0, mandMax(w, c.id) - c.mandBrugt - varigeTab(c)); c.lev = klem(levLinjer(w, c.id).reduce((s, x) => s + x[1], 0), 0, 100); } }
export const folkevækst = (dev: number, år: number) => { let v = klem(2.45 - 0.86 * Math.log(Math.max(0.5, dev) / 0.8), -0.15, 2.5); v *= år < 1946 ? 0.5 : år < 1972 ? 1.1 : år < 1995 ? 0.98 : år < 2010 ? 0.82 : 0.7; return v; };

export function økonomiMåned(w: Verden, t: string) {
  const c = w.L[t]; if (!c.findes) return; const år = årAf(w.dag); sumSnavs(w, t); const g = klem(vækstLinjer(w, t).reduce((s, l) => s + l[1], 0), -12, 7.5); const pf = 1 / 12;
  const snit = sum(w, t).dev; for (const i of regAf(w, t)) { const r = w.R[i]; const kol = !erHjem(w, t, i) && REG[i].mod !== t; let gr = kol ? klem(g * 0.6, -4, 1.6) : g; gr += klem((snit - r.dev) / Math.max(snit, r.dev), -0.3, 0.5) * 0.6; if (r.ctrl !== t) gr = -4; gr -= r.skade * 6; r.dev = Math.max(0.3, r.dev * (1 + (gr / 100) * pf)); let p = folkevækst(r.dev, år) + (r.dev > 12 ? 0.6 : 0) + (år >= 1946 && INDVANDRING.has(t) ? 0.62 : 0) - r.skade * 1.5 - r.stråling * 4 - w.atomvinter * 3 - (r.ctrl !== t ? 0.8 : 0); r.pop = Math.max(0.5, r.pop * (1 + (p / 100) * pf)); r.skade = Math.max(0, r.skade - (r.ctrl === t && !iKrig(w, t) ? 0.035 : 0.008)); r.stråling = Math.max(0, r.stråling - 0.01); if (r.ctrl === r.ejer) r.modstand = Math.max(0, r.modstand - 0.05); }
  c.bnp = regAf(w, t).reduce((s, i) => s + (w.R[i].pop * w.R[i].dev * (1 - w.R[i].skade * 0.7)) / 1000, 0);
  // spontan opbygning af civil industri, så økonomien følger BNP
  const s = sum(w, t); if (!iKrig(w, t) && g > 1 && s.civ + s.mil + s.dok < Math.sqrt(c.bnp) * 4.2 && (w.dag / 30 | 0) % 7 === (c.navn.length % 7)) { const l = regAf(w, t).filter((i) => w.R[i].ctrl === t && brugtPlads(w, i) < pladser(w, i)); if (l.length) w.R[l.sort((a, b) => pladser(w, b) - brugtPlads(w, b) - pladser(w, a) + brugtPlads(w, a))[0]].civ++; }
  if (c.kasse < 0) c.kasse *= 0.997; if (c.kasse < -c.bnp * 2.2) { c.kasse = -c.bnp * 0.8; c.stab = Math.max(5, c.stab - 14); c.ånder = c.ånder.filter((x) => x.id !== 'bankerot'); c.ånder.push({ id: 'bankerot', navn: 'Statsbankerot', effekt: { vækst: -0.8, forbrug: 0.05 }, til: w.dag + 1500 }); modSnavs(w, t); linje(w, t, 'Staten gik bankerot', 'politik'); if (t === w.spiller) stop(w, 'Staten er gået bankerot. Långiverne taber deres penge, og tilliden er væk.'); } if (c.kasse > c.bnp * 2) c.kasse = c.bnp * 2; if (c.kasse > c.bnp * 0.35) c.kasse = c.kasse * 0.97 + c.bnp * 0.35 * 0.03;
  for (const i of regAf(w, t)) if (w.R[i].infra < Math.min(9, 1 + w.R[i].dev * 0.55) && w.R[i].ctrl === t && (w.dag + i) % 9 === 0) w.R[i].infra++;
  if (år > 1995 && s.dev > 8) w.klima += c.bnp * 1.1e-7 * (1 - klem(M(w, t, 'klima') * 0.4, 0, 0.9)); else if (år > 1950) w.klima += c.bnp * 0.9e-7; c.lev = klem(levLinjer(w, t).reduce((a, l) => a + l[1], 0), 0, 100);
}
export function levLinjer(w: Verden, t: string): Linje[] { const c = w.L[t], s = sum(w, t); const l: Linje[] = [['Velstand pr. indbygger', klem(Math.log(1 + s.dev) * 17, 0, 68)], ['Stabilitet', (c.stab - 50) * 0.18]]; const m = M(w, t, 'levevilkår'); if (m) l.push(['Love, styreform og teknologi', klem(m, -45, 40)]); if (iKrig(w, t)) l.push(['Krig', -8]); const tab = c.civTab / Math.max(1, s.pop); if (tab > 0.002) l.push(['Civile tab', -Math.min(20, tab * 300)]); return l; }

const hdC = new WeakMap<Verden, { dag: number; n: number; m: Map<string, Verden['handler']> }>(); const INGEN: Verden['handler'] = [];
export function handelAf(w: Verden) { let h = hdC.get(w); if (!h || h.dag !== w.dag || h.n !== w.handler.length) { const m = new Map<string, Verden['handler']>(); const læg = (t: string, x: any) => { let l = m.get(t); if (!l) m.set(t, (l = [])); l.push(x); }; for (const x of w.handler) { læg(x.fra, x); if (x.til !== x.fra) læg(x.til, x); } hdC.set(w, (h = { dag: w.dag, n: w.handler.length, m })); } return h.m; }
export function økonomiDag(w: Verden, t: string, dt = 1) {
  const c = w.L[t], s = sum(w, t); if (!s.pop && !c.eksil) return;
  // penge
  if ((w.dag + c.id.charCodeAt(0)) % 8 < dt || !c.indtægt) { const b = budget(w, t); c.indtægt = b.ind.reduce((a, l) => a + l[1], 0); c.udgift = b.ud.reduce((a, l) => a + l[1], 0); } c.kasse += ((c.indtægt - c.udgift) / 365) * dt;
  // mandskab
  c.ai.helet = ((c.ai.helet as number) || 0) + Math.max(0, c.tab - ((c.ai.helet as number) || 0)) * 0.00012 * dt; const mx = mandMax(w, t); c.mand += (Math.max(0, mx - c.mandBrugt - varigeTab(c)) - c.mand) * 0.012 * dt; if (c.mand < 0) c.mand = 0;
  // råstoffer
  const brug: Record<string, number> = {}; for (const k of RES) { c.råvIn[k] = s.res[k] || 0; c.råvUd[k] = 0; }
  for (const p of c.prod) { const u = UD.udstyr[p.type] || UD.skibe[p.type]; for (const r in u.res) brug[r] = (brug[r] || 0) + u.res[r] * p.fab * 0.55; } brug.olie = (brug.olie || 0) + (c.ai.olieBrug || 0) + s.dev * 0.02 * Math.sqrt(s.pop / 1000); brug.kul = (brug.kul || 0) + (s.civ + s.mil) * 0.25;
  c.ai.råBrug = 0;
  for (const h of handelAf(w).get(t) || INGEN) { if (h.til === t) c.råvIn[h.res] += h.n * (h.sø ? c.ai.konvojFaktor ?? 1 : 1); else c.råvUd[h.res] += h.n; } for (const r in brug) c.råvUd[r] += brug[r]; for (const k of RES) c.råv[k] = klem((c.råv[k] || 0) + (c.råvIn[k] - c.råvUd[k]) * dt, 0, 500 + s.civ * 8);
  // byggeri
  let cf = byggeFab(w, t); const fart = byggeFart(w, t); for (let i = 0; i < c.bygger.length && cf > 0; i++) { const b = c.bygger[i]; if (w.R[b.reg].ctrl !== t) { c.bygger.splice(i--, 1); continue; } const n = Math.min(12, cf); cf -= n; b.frem += dt * n * fart * (0.75 + w.R[b.reg].infra * 0.05); if (b.frem >= b.pris) { (w.R[b.reg] as any)[b.type]++; c.bygger.splice(i--, 1); if (t === w.spiller) nyhed(w, `${BYG[b.type].navn} færdig i ${REG[b.reg].navn}.`, 'byg', t, 0, b.reg); } }
  // produktion
  let mf = s.mil, df = s.dok; const ud = fabUd(w, t), krgUd = 5 * stabFaktor(c) * (1 + M(w, t, 'prod') * 0.6);
  for (const p of c.prod) { const skib = !!UD.skibe[p.type]; const n = Math.min(p.fab, skib ? df : mf); if (skib) df -= n; else mf -= n; if (n <= 0) continue; p.eff = Math.min(1, p.eff + 0.0035 * dt * (1.2 - p.eff)); let sat = 1; const u = UD.udstyr[p.type] || UD.skibe[p.type]; for (const r in u.res) if (c.råv[r] <= 1) sat = Math.min(sat, 0.35 + 0.65 * klem((c.råvIn[r] || 0) / Math.max(0.1, c.råvUd[r] || 0.1), 0, 1)); p.frem += dt * n * (skib ? krgUd : ud) * p.eff * sat; const pris = udstyrPris(w, t, p.type); if (p.frem >= pris) { const k = Math.floor(p.frem / pris); p.frem -= k * pris; færdig(w, t, p, k); } }
}
export const mandMax = (w: Verden, t: string) => { const s = sum(w, t); const pct = klem(M(w, t, 'mandskab'), 0.2, 18) * (1 + M(w, t, 'mandskabMod')); return (s.hjemPop + s.kolPop * 0.12) * (pct / 100); };
function færdig(w: Verden, t: string, p: Linjeprod, k: number) {
  const c = w.L[t], g = Math.max(1936, gen(w, t, p.type)); if (p.type === 'konvoj') { c.konvoj += k; return; }
  if (UD.skibe[p.type]) { let f = w.F.find((x) => x.c === t && (p.type === 'ubåd') === !!x.skibe['ubåd'] && Object.values(x.skibe).reduce((a, v) => a + v, 0) < 90); if (!f) { const base = [...ctrlAf(w, t)].filter((r) => REG[r].hav.length && w.R[r].havn > 0).sort((a, b) => w.R[b].havn - w.R[a].havn)[0]; if (base === undefined) return; f = { id: nyId(w), c: t, navn: `${w.F.filter((x) => x.c === t).length + 1}. flåde`, base, mission: 'havn', zoner: [REG[base].hav[0]], skibe: {}, kval: g, org: 0.6, i: 0 }; w.F.push(f); } const tot = Object.keys(f.skibe).reduce((a, q) => a + f!.skibe[q] * UD.skibe[q].ic, 0), ny = k * UD.skibe[p.type].ic; f.kval = (f.kval * tot + g * ny) / (tot + ny); f.skibe[p.type] = (f.skibe[p.type] || 0) + k; if (t === w.spiller && UD.skibe[p.type].ic > 3000) nyhed(w, `Nyt skib til ${f.navn}: ${UD.skibe[p.type].navn.toLowerCase()}.`, 'byg', t); return; }
  const l = c.lager[p.type] || 0; c.kval[p.type] = (c.kval[p.type] * (l + besat(w, t, p.type)) + g * k) / (l + besat(w, t, p.type) + k); c.lager[p.type] = l + k;
}
/** Udstyr ude hos divisionerne, så kvaliteten blandes rigtigt */
const besatC = new WeakMap<Verden, Map<string, [number, Record<string, number>]>>();
export function besat(w: Verden, t: string, k: string): number { let m = besatC.get(w); if (!m) besatC.set(w, (m = new Map())); let e = m.get(t); if (!e || w.dag - e[0] > 20 || w.dag < e[0]) { const u: Record<string, number> = {}; for (const d of divAf(w, t)) { const s = skab(w.L[t], d.tpl); if (!s) continue; const b = behov(s); for (const q in b) u[q] = (u[q] || 0) + b[q] * d.str; } e = [w.dag, u]; m.set(t, e); } return e[1][k] || 0; }
export function behov(s: { bat: Record<string, number>; støtte: string[] }): Record<string, number> { const u: Record<string, number> = {}; for (const b in s.bat) for (const k in UD.bataljoner[b].udstyr) u[k] = (u[k] || 0) + UD.bataljoner[b].udstyr[k] * s.bat[b]; for (const b of s.støtte) for (const k in UD.støtte[b].udstyr) u[k] = (u[k] || 0) + UD.støtte[b].udstyr[k]; return u; }
export const mandskabAf = (s: { bat: Record<string, number>; støtte: string[] }) => { let n = 0; for (const b in s.bat) n += UD.bataljoner[b].mand * s.bat[b]; for (const b of s.støtte) n += UD.støtte[b].mand; return n; };

// ---------- handel ----------
export function overskud(w: Verden, t: string, res: string) { const c = w.L[t], s = sum(w, t); const p = s.res[res] || 0; if (p <= 0) return 0; const u = klem(M(w, t, 'udbud'), 0, 0.95); if (u <= 0) return 0; let ex = 0; for (const h of w.handler) if (h.fra === t && h.res === res) ex += h.n; const eget = (c.råvUd[res] || 0) - ex; return Math.max(0, Math.max(p * u, p - eget) - ex); }
export function handelMulig(w: Verden, til: string, fra: string): boolean { if (til === fra || !w.L[fra]?.findes || w.L[fra].kapituleret || iKrig(w, til, fra) || w.rel[fra + '>' + til]?.sanktion || w.rel[til + '>' + fra]?.sanktion) return false; return holdning(w, fra, til) > -70 || venner(w, fra, til); }
export function handelSø(w: Verden, a: string, b: string): boolean | null { const A = ctrlAf(w, a); if (A.some((r) => NABO[r].some((n) => w.R[n].ctrl === b))) return false; const ra = w.L[a].hovedstad; if (landvej(w, a, b)) return false; if (!sum(w, a).havn || !sum(w, b).havn) return null; void ra; return true; }
const lvC = new WeakMap<Verden, Map<string, [number, boolean]>>();
function landvej(w: Verden, a: string, b: string) { let m = lvC.get(w); if (!m) lvC.set(w, (m = new Map())); const k = a + b, e = m.get(k); if (e && w.dag - e[0] < 90 && w.dag >= e[0]) return e[1]; const mål = w.L[b].hovedstad, st = w.L[a].hovedstad; const set = new Set([st]), q = [st]; let ok = false; for (let i = 0; i < q.length; i++) { if (q[i] === mål) { ok = true; break; } for (const n of NABO[q[i]]) if (!set.has(n)) { const c = w.R[n].ctrl; if (iKrig(w, a, c) || iKrig(w, b, c)) continue; set.add(n); q.push(n); } } m.set(k, [w.dag, ok]); return ok; }
export function lavHandel(w: Verden, til: string, fra: string, res: string, n: number, spiller = false): string | null { if (!handelMulig(w, til, fra)) return 'De vil ikke handle med os'; const o = overskud(w, fra, res); n = Math.min(n, o); if (n < 0.5) return 'Intet overskud'; const sø = handelSø(w, til, fra); if (sø === null) return 'Ingen rute'; const g = w.handler.find((h) => h.til === til && h.fra === fra && h.res === res); if (g) g.n += n; else w.handler.push({ id: nyId(w), fra, til, res, n, sø, spiller }); return null; }
export function handelTjek(w: Verden) {
  w.handler = w.handler.filter((h) => land(w, h.fra) && land(w, h.til) && handelMulig(w, h.til, h.fra) && !w.L[h.til].kapituleret);
  const eks = new Map<string, number>(); for (const h of w.handler) eks.set(h.fra + h.res, (eks.get(h.fra + h.res) || 0) + h.n); for (const h of w.handler) { const u = klem(M(w, h.fra, 'udbud'), 0, 0.95), p = sum(w, h.fra).res[h.res] || 0; const e = eks.get(h.fra + h.res)!; const lov = Math.max(p * u, p * 0.9 - ((w.L[h.fra].råvUd[h.res] || 0) - e)) * (u > 0 ? 1 : 0); if (e > lov + 0.5) h.n *= Math.max(0, lov / e); } w.handler = w.handler.filter((h) => h.n > 0.4);
  for (const c of alle(w)) { const brug = w.handler.reduce((s, h) => s + (h.til === c.id && h.sø ? h.n / 2.5 : 0), 0); c.ai.konvojBrug = brug; c.ai.konvojFaktor = brug > 0 ? klem(c.konvoj / brug, 0.05, 1) : 1; }
  // verdenspriser
  for (const r of RES) { let u = 0, e = 0; for (const c of alle(w)) { u += sum(w, c.id).res[r] || 0; e += Math.max(0, c.råvUd[r] || 0); } w.pris[r] = klem((w.pris[r] || 1) * 0.8 + 0.2 * klem((e * 0.8) / Math.max(1, u), 0.4, 3), 0.4, 3); }
}
export function autoHandel(w: Verden, t: string) {
  const c = w.L[t]; for (const r of RES) { if (r === 'uran' && !harLås(w, t, 'reaktor')) continue; const net = (c.råvIn[r] || 0) - (c.råvUd[r] || 0); if (net < -0.5 && c.råv[r] < 250) { let mg = -net * 1.15; const l = alle(w).filter((o) => o.id !== t && overskud(w, o.id, r) > 1 && handelMulig(w, t, o.id)).map((o) => ({ o: o.id, v: Math.min(mg, overskud(w, o.id, r)) + holdning(w, o.id, t) * 0.05 - (handelSø(w, t, o.id) ? 6 : 0) + (venner(w, t, o.id) ? 8 : 0) })).sort((a, b) => b.v - a.v); for (const x of l.slice(0, 4)) { if (mg < 0.5) break; const n = Math.min(mg, overskud(w, x.o, r)); if (!lavHandel(w, t, x.o, r, n)) mg -= n; } } else if (net > 4 && c.råv[r] > 350) { const h = w.handler.find((h) => h.til === t && h.res === r); if (h) h.n = Math.max(0, h.n - net * 0.5); } }
}
export function råstoffund(w: Verden) { const å = årAf(w.dag); for (const f of RÅ.fund) if (f.år === å) { const i = rid(f.region), r = w.R[i]; r.res[f.res] = (r.res[f.res] || 0) + f.mængde; if (f.mængde >= 10) { if (r.ejer === w.spiller) { nyhed(w, `Store forekomster af ${f.res} er fundet i ${REG[i].navn}!`, 'økonomi', r.ejer, 1, i); linje(w, r.ejer, `Fund af ${f.res} i ${REG[i].navn}`); } } } }
void HAVNABO; void rel; void stop; void modSnavs; void fjender; void cache; void medKrig;
