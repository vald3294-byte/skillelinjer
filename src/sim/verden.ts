// Verdens tilstand og små hjælpere som alle moduler bruger
import type { Verden, Region, Land, Mods, Linje, Division, Krig, Relation, Ideologi, Nyhed } from './typer';
import { REG, EJER, LANDE, LAND, TERR, RÅ, NABO, rid, UD, LOV, LOVE, MINTYPE, MIN, TEKID, HISTORIE, dagAf, årAf, datoAf, MODREG, km, REL_IDEO } from './data2';

export const klem = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export function rnd(w: Verden) { w.rng = (w.rng + 0x6d2b79f5) | 0; let t = Math.imul(w.rng ^ (w.rng >>> 15), 1 | w.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const vælgTilf = <T>(w: Verden, l: T[]): T => l[Math.floor(rnd(w) * l.length)];
export const nyId = (w: Verden) => ++w.id;
export const land = (w: Verden, t: string): Land | undefined => { const c = w.L[t]; return c && c.findes ? c : undefined; };
const alC = new WeakMap<Verden, { dag: number; l: Land[] }>();
export const alleSnavs = (w: Verden) => { alC.delete(w); };
export const alle = (w: Verden): Land[] => { let a = alC.get(w); if (!a || a.dag !== w.dag) alC.set(w, (a = { dag: w.dag, l: Object.values(w.L).filter((c) => c.findes) })); return a.l.slice(); };

// ---------- midlertidige opslag (gemmes ikke) ----------
export interface Cache { regAf: Map<string, number[]>; ctrlAf: Map<string, number[]>; divI: Division[][]; divAf: Map<string, Division[]>; fjender: Map<string, Set<string>>; mods: Map<string, Mods>; modDag: Map<string, number>; regDirty: boolean; krigDirty: boolean; forsyn: Map<string, Float32Array>; luft: Map<string, Float32Array>; hav: Map<string, Float32Array>; fh: Uint8Array | null; ix: Map<string, number>; tags: string[]; rf: Map<string, Uint8Array>; front: Map<string, number[]>; nab: Map<string, Set<string>>; gen: Map<string, number> }
const caches = new WeakMap<Verden, Cache>();
export function cache(w: Verden): Cache { let c = caches.get(w); if (!c) { c = { regAf: new Map(), ctrlAf: new Map(), divI: [], divAf: new Map(), fjender: new Map(), mods: new Map(), modDag: new Map(), regDirty: true, krigDirty: true, forsyn: new Map(), luft: new Map(), hav: new Map(), fh: null, ix: new Map(), tags: [], rf: new Map(), front: new Map(), nab: new Map(), gen: new Map() }; caches.set(w, c); opdatérDiv(w); } return c; }
export function regAf(w: Verden, t: string): number[] { const c = cache(w); if (c.regDirty) friskReg(w, c); return c.regAf.get(t) || []; }
export function ctrlAf(w: Verden, t: string): number[] { const c = cache(w); if (c.regDirty) friskReg(w, c); return c.ctrlAf.get(t) || []; }
function friskReg(w: Verden, c: Cache) { c.regAf.clear(); c.ctrlAf.clear(); w.R.forEach((r, i) => { let l = c.regAf.get(r.ejer); if (!l) c.regAf.set(r.ejer, (l = [])); l.push(i); l = c.ctrlAf.get(r.ctrl); if (!l) c.ctrlAf.set(r.ctrl, (l = [])); l.push(i); }); c.regDirty = false; }
export const snavset = (w: Verden) => { alleSnavs(w); const c = cache(w); c.regDirty = true; c.rf.clear(); c.front.clear(); c.nab.clear(); };
export function opdatérDiv(w: Verden) { const c = cache(w); c.divI = w.R.map(() => []); c.divAf.clear(); for (const d of w.D) { if (!d.hav) c.divI[d.reg].push(d); let l = c.divAf.get(d.c); if (!l) c.divAf.set(d.c, (l = [])); l.push(d); } }
/** En division er flyttet: ret kun de to regioner */
export function flytDiv(w: Verden, d: Division, til: number) { const c = cache(w); c.divI[d.reg] = c.divI[d.reg].filter((x) => x !== d); d.reg = til; c.divI[til] = [...c.divI[til], d]; }
export const divAf = (w: Verden, t: string) => cache(w).divAf.get(t) || [];
export const divI = (w: Verden, r: number) => cache(w).divI[r];
export function fjender(w: Verden, t: string): Set<string> {
  const c = cache(w); if (c.krigDirty) { c.fjender.clear(); for (const k of w.krige) for (const a of k.a) for (const d of k.d) { let s = c.fjender.get(a); if (!s) c.fjender.set(a, (s = new Set())); s.add(d); s = c.fjender.get(d); if (!s) c.fjender.set(d, (s = new Set())); s.add(a); } c.krigDirty = false; }
  return c.fjender.get(t) || TOM;
}
const TOM = new Set<string>();
export const iKrig = (w: Verden, a: string, b?: string): boolean => { const f = fjender(w, a); return f.size > 0 && (b === undefined || f.has(b)); };
export const krigSnavs = (w: Verden) => { alleSnavs(w); const c = cache(w); c.krigDirty = true; c.fh = null; c.rf.clear(); c.front.clear(); };
export const herreAf = (w: Verden, t: string): string => { const h = w.L[t]?.herre; return h && w.L[h]?.findes ? h : t; };
export const blokAf = (w: Verden, t: string) => { const b = w.L[t]?.blok; return b == null ? undefined : w.blokke.find((x) => x.id === b); };
/** Er a og b på samme side (eget land, over-/undersåt, samme alliance, medkrigsførende)? */
export function venner(w: Verden, a: string, b: string): boolean { return a === b || forhold(w, a, b) === 1; }
const MAXL = 256;
/** Forholdet mellem to lande: 1 = samme side, 2 = krig, 3 = fri adgang, 4 = intet. Gemmes, til noget ændrer sig. */
export function forhold(w: Verden, a: string, b: string): number {
  if (a === b) return 1; const c = cache(w); let m = c.fh; if (!m) m = c.fh = new Uint8Array(MAXL * MAXL); let i = c.ix.get(a), j = c.ix.get(b); if (i === undefined) { c.ix.set(a, (i = c.ix.size % MAXL)); } if (j === undefined) { c.ix.set(b, (j = c.ix.size % MAXL)); } const k = i * MAXL + j; const v = m[k]; if (v) return v;
  return (m[k] = iKrig(w, a, b) ? 2 : ven0(w, a, b) ? 1 : w.rel[a + '>' + b]?.adgang ? 3 : 4);
}
/** Forholdet mellem et land og dem, der styrer hver region (se forhold) */
export function regForhold(w: Verden, t: string): Uint8Array { const c = cache(w); let a = c.rf.get(t); if (a) return a; a = new Uint8Array(w.R.length); let sc = '', sv = 0; for (let i = 0; i < a.length; i++) { const q = w.R[i].ctrl; if (q !== sc) { sc = q; sv = forhold(w, t, q); } a[i] = sv; } c.rf.set(t, a); return a; }
/** Lande vi grænser op til på land */
export function naboer(w: Verden, t: string): Set<string> { const c = cache(w); let s = c.nab.get(t); if (!s) { s = new Set(); for (const i of ctrlAf(w, t)) for (const n of NABO[i]) { const q = w.R[n].ctrl; if (q !== t) s.add(q); } c.nab.set(t, s); } return s; }
/** Én region har skiftet magthaver: ret kun det nødvendige */
export function snavsetReg(w: Verden, i: number) { const c = cache(w); c.regDirty = true; c.front.clear(); c.nab.clear(); const q = w.R[i].ctrl; for (const [t, a] of c.rf) a[i] = forhold(w, t, q); }
const sigC = new WeakMap<Verden, string>();
/** Nulstil kun, hvis alliancer, overherrer eller adgang har ændret sig siden i går */
export function forholdTjek(w: Verden) { let s = '' + w.krige.length; for (const t in w.L) { const c = w.L[t]; if (c.findes && (c.herre || c.blok != null)) s += t + (c.herre || '') + c.blok; } if (sigC.get(w) !== s || w.dag % 10 === 0) { sigC.set(w, s); nulForhold(w); } }
export const nulForhold = (w: Verden) => { const c = cache(w); c.fh = null; c.rf.clear(); c.front.clear(); };
function ven0(w: Verden, a: string, b: string): boolean {
  const la = w.L[a], lb = w.L[b]; if (!la || !lb) return false; if (la.herre === b || lb.herre === a || (la.herre && la.herre === lb.herre)) return true; if (la.blok != null && la.blok === lb.blok) return true;
  for (const f of fjender(w, a)) if (fjender(w, b).has(f)) { for (const k of w.krige) if ((k.a.includes(a) && k.a.includes(b)) || (k.d.includes(a) && k.d.includes(b))) return true; break; }
  return false;
}
export const adgang = (w: Verden, t: string, r: number) => { const c = w.R[r].ctrl; return venner(w, t, c) || iKrig(w, t, c) || !!w.rel[t + '>' + c]?.adgang; };
export const medKrig = (w: Verden, t: string): Krig[] => w.krige.filter((k) => k.a.includes(t) || k.d.includes(t));
export const side = (k: Krig, t: string) => (k.a.includes(t) ? k.a : k.d); export const modside = (k: Krig, t: string) => (k.a.includes(t) ? k.d : k.a);

// ---------- nyheder ----------
export function nyhed(w: Verden, t: string, k = 'verden', landet?: string, vigtig = 0, reg?: number) { w.nyheder.push({ d: w.dag, t, k, land: landet, vigtig, reg } as Nyhed); if (w.nyheder.length > 220) w.nyheder.splice(0, 60); }
export function linje(w: Verden, t: string, tekst: string, k = 'andet') { const c = w.L[t]; if (!c) return; c.tidslinje.push({ d: w.dag, t: tekst, k }); if (c.tidslinje.length > 160) { const i = c.tidslinje.findIndex((x) => x.k === 'andet' || x.k === 'lille'); c.tidslinje.splice(i < 0 ? 0 : i, 1); } }
export const stop = (w: Verden, t: string) => { if (!w.stop.includes(t)) w.stop.push(t); };
export function spænd(w: Verden, v: number, t: string) { w.spænding = klem(w.spænding + v, 0, 100); if (Math.abs(v) >= 0.5) { w.spændLog.push({ d: w.dag, t, v }); if (w.spændLog.length > 25) w.spændLog.shift(); } }

// ---------- modifikatorer ----------
const IDEOMOD: Record<string, { navn: string; e: Mods }> = {
  demo: { navn: 'Demokrati', e: { forskning: 0.05, vækst: 0.25, stab: 4, kravtid: 0.5, levevilkår: 8 } }, komm: { navn: 'Kommunisme', e: { byg: 0.08, mandskab: 1, vækst: -0.35, kontraspion: 0.15, levevilkår: -6 } },
  fasc: { navn: 'Fascisme', e: { krigsstøtte: 12, kravtid: -0.3, prod: 0.05, vækst: -0.3, kontraspion: 0.1, levevilkår: -12 } }, auto: { navn: 'Autoritært styre', e: { stab: 2, vækst: -0.12, levevilkår: -4 } },
};
const TEKMOD: Record<string, string[]> = {}, TEKGEN: Record<string, [string, number][]> = {}, TEKLÅS: Record<string, string[]> = {};
for (const id in TEKID) { const T = TEKID[id]; for (const k in T.effekt || {}) (TEKMOD[k] ||= []).push(id); for (const k in T.gen || {}) (TEKGEN[k] ||= []).push([id, (T.gen as any)[k]]); for (const k of T.lås || []) (TEKLÅS[k] ||= []).push(id); }
const tekC = new WeakMap<Land, { n: number; m: Mods }>();
function tekSum(c: Land): Mods { let n = 0; for (const k in c.tek) if (k) n++; const g = tekC.get(c); if (g && g.n === n) return g.m; const m: Mods = {}; for (const t in c.tek) { const e = TEKID[t]?.effekt; for (const k in e) m[k] = (m[k] || 0) + e[k]; } tekC.set(c, { n, m }); return m; }
/** nøgle: kun kilder til én modifikator, eller '*' for alt med teknologien lagt sammen */
export function modKilder(w: Verden, c: Land, ud: (navn: string, e: Mods) => void, nøgle?: string) {
  const im = IDEOMOD[c.ideologi]; ud(im.navn, im.e);
  for (const k in c.love) { const l = LOV[k + ':' + c.love[k]]; if (l) ud(LOVE[k].navn + ': ' + l.navn, l.effekt); }
  for (const p in c.ministre) { const m = c.ministre[p]; if (m && MINTYPE[m.type]) ud(m.navn + ' (' + MINTYPE[m.type].navn + ')', MINTYPE[m.type].effekt); }
  for (const å of c.ånder) ud(å.navn, å.effekt);
  if (nøgle === '*') ud('Teknologi', tekSum(c)); else if (nøgle) { for (const t of TEKMOD[nøgle] || []) if (c.tek[t]) ud(TEKID[t].navn, TEKID[t].effekt!); } else for (const t in c.tek) { const e = TEKID[t]?.effekt; if (e) ud(TEKID[t].navn, e); }
  if (w.historisk && c.id !== w.spiller) for (const k of HISTORIE.kurs) if (k.land === c.id && w.dag >= dagAf(k.fra) && w.dag <= dagAf(k.til) && !modSpiller(w, c.id)) ud('Historisk kurs: ' + k.navn, k.effekt);
  if (c.id === w.spiller && w.svær !== 1) ud(w.svær === 0 ? 'Let sværhedsgrad' : 'Svær sværhedsgrad', w.svær === 0 ? { prod: 0.15, byg: 0.15, stab: 8, angreb: 0.1, forsvar: 0.1 } : { prod: -0.1, byg: -0.1, stab: -6, angreb: -0.05, forsvar: -0.05 });
  if (w.klima > 1) ud('Klimaforandringer', { vækst: -0.05 * (w.klima - 1), levevilkår: -(w.klima - 1) });
  if (w.atomvinter > 0) ud('Atomvinter', { vækst: -3 * w.atomvinter, levevilkår: -25 * w.atomvinter, stab: -15 * w.atomvinter });
}
const modSpiller = (w: Verden, t: string) => iKrig(w, t, w.spiller);
export function mods(w: Verden, t: string): Mods {
  const ch = cache(w); const d = ch.modDag.get(t); const m0 = ch.mods.get(t); if (m0 && d !== undefined && w.dag - d < 15 && w.dag >= d) return m0;
  const m: Mods = {}; modKilder(w, w.L[t], (_, e) => { for (const k in e) m[k] = (m[k] || 0) + e[k]; }, '*'); ch.mods.set(t, m); ch.modDag.set(t, w.dag); return m;
}
export const M = (w: Verden, t: string, k: string) => mods(w, t)[k] || 0;
export const modSnavs = (w: Verden, t: string) => { const c = cache(w); c.modDag.delete(t); c.gen.clear(); };
export const forklarMod = (w: Verden, t: string, k: string): Linje[] => { const l: Linje[] = []; modKilder(w, w.L[t], (n, e) => { if (e[k]) l.push([n, e[k]]); }, k); return l; };
/** Udstyrets årgang, dvs. hvor moderne det landet bygger lige nu er */
export function gen(w: Verden, t: string, type: string): number { const cg = cache(w).gen, nø = t + type; const f = cg.get(nø); if (f !== undefined) return f; let g = 1934; const tk = w.L[t].tek; for (const [id, v] of TEKGEN[type] || []) if (v > g && tk[id]) g = v; cg.set(nø, g); return g; }
export const kvalFaktor = (år: number) => Math.max(0.6, 1 + (år - 1936) * 0.035);
export const harLås = (w: Verden, t: string, lås?: string) => { if (!lås) return true; const tk = w.L[t].tek; if (tk[lås]) return true; for (const id of TEKLÅS[lås] || []) if (tk[id]) return true; return false; };

// ---------- relationer ----------
export const nøgle = (a: string, b: string) => a + '>' + b;
export function rel(w: Verden, a: string, b: string): Relation { const k = nøgle(a, b); return w.rel[k] || (w.rel[k] = { v: 0, grunde: [] }); }
export function mening(w: Verden, a: string, b: string, t: string, v: number, halv = 900) { const r = rel(w, a, b); const g = r.grunde.find((x) => x.t === t); if (g) { g.v = klem(g.v + v, -150, 150); g.h = halv; } else { r.grunde.push({ t, v, h: halv }); if (r.grunde.length > 12) r.grunde.shift(); } }
export function meningLinjer(w: Verden, a: string, b: string): Linje[] {
  const A = w.L[a], B = w.L[b]; const l: Linje[] = []; if (!A || !B) return l;
  if (A.ideologi === B.ideologi) l.push(['Samme styreform', 20]); else l.push(['Forskellig styreform', REL_IDEO[A.ideologi]?.[B.ideologi] ?? -15]);
  if (A.blok != null && A.blok === B.blok) l.push(['Samme alliance', 60]); if (A.herre === b || B.herre === a) l.push(['Overherre og lydstat', 40]); if (iKrig(w, a, b)) l.push(['I krig med hinanden', -150]);
  const ba = blokAf(w, a), bb = blokAf(w, b); if (ba && bb && ba !== bb && ba.ideologi !== bb.ideologi && w.dag > 3600) l.push(['Modstående blokke', -30]);
  const dl = diplB(w, b); if (dl) l.push(['Dygtigt diplomati', Math.round(dl * 40)]);
  const r = w.rel[nøgle(a, b)]; if (r) { for (const g of r.grunde) if (Math.abs(g.v) >= 1) l.push([g.t, Math.round(g.v)]); if (r.pagt) l.push(['Ikkeangrebspagt', 15]); } if (w.rel[nøgle(b, a)]?.garanti) l.push(['Garanterer vores uafhængighed', 30]); if (w.rel[nøgle(b, a)]?.sanktion) l.push(['Sanktioner mod os', -45]);
  return l;
}
const diplB = (w: Verden, t: string) => M(w, t, 'diplomati');
export const holdning = (w: Verden, a: string, b: string) => klem(meningLinjer(w, a, b).reduce((s, l) => s + l[1], 0), -200, 200);

// ---------- styrke ----------
const styC = new WeakMap<Verden, { dag: number; m: Map<string, number>; fly: Map<string, number> }>();
export function hærstyrke(w: Verden, t: string): number { const c = w.L[t]; if (!c) return 0; let h = styC.get(w); if (!h || h.dag !== w.dag) { styC.set(w, (h = { dag: w.dag, m: new Map(), fly: new Map() })); for (const e of w.W) h.fly.set(e.c, (h.fly.get(e.c) || 0) + e.n); } const f0 = h.m.get(t); if (f0 !== undefined) return f0; let s = 0; for (const d of divAf(w, t)) s += (d.str * 0.6 + d.org * 0.4) * (skab(c, d.tpl)?.v || 1); const k = kvalFaktor(c.kval['gevær'] || 1936); const fly = h.fly.get(t) || 0; const r = s * k * (1 + M(w, t, 'angreb') + M(w, t, 'forsvar')) + fly * 0.012 * k; h.m.set(t, r); return r; }
export const skab = (c: Land, id: number) => { const s = c.skabeloner.find((x) => x.id === id) || c.skabeloner[0]; if (!s) return undefined; let v = 0; for (const b in s.bat) v += s.bat[b] * (b === 'kampvogn' || b === 'helikopter' ? 0.25 : b === 'artilleri' || b === 'dronehold' ? 0.16 : 0.1); return Object.assign(s, { v: Math.max(0.3, v) }); };
export function flådestyrke(w: Verden, t: string): number { let s = 0; for (const f of w.F) if (f.c === t) s += flådeKraft(w, f.c, f.skibe, f.kval); return s; }
export function flådeKraft(w: Verden, t: string, sk: Record<string, number>, kval: number) { let s = 0; const år = årAf(w.dag); for (const k in sk) { const d = UD.skibe[k]; s += sk[k] * (d.overflade + d.luft) * (d.forældes && år > d.forældes ? Math.max(0.25, 1 - (år - d.forældes) * 0.03) : 1); } return s * kvalFaktor(kval) * (1 + M(w, t, 'flåde')); }
/** Industriel og militær vægt til AI-vurderinger, i samme enhed for alle */
export const magt = (w: Verden, t: string) => { const c = w.L[t]; if (!c) return 0; let mil = 0, civ = 0; for (const r of ctrlAf(w, t)) { mil += w.R[r].mil; civ += w.R[r].civ; } return hærstyrke(w, t) + mil * 0.9 + civ * 0.35 + (c.atom ? 60 + c.atom : 0); };

// ---------- opret land ----------
export function tomtLand(w: Verden, id: string): Land {
  const d = LAND[id]; const demo = d.ideologi === 'demo'; const st: Record<string, number> = d.støtter ? { ...d.støtter } : { demo_v: demo ? 40 : 12, demo_h: demo ? 38 : 12, komm: d.ideologi === 'komm' ? 72 : 7, fasc: d.ideologi === 'fasc' ? 60 : 5, auto: d.ideologi === 'auto' ? 62 : 8 };
  const c: Land = {
    id, navn: d.navn, farve: d.farve, findes: false, ideologi: d.ideologi, fløj: d.fløj || (st.demo_h > st.demo_v ? 'h' : 'v'), leder: d.leder, form: d.form, hovedstad: rid(d.hovedstad), støtter: st, stab: d.stabilitet, krigs: d.krigsstøtte, pk: 60, kasse: 0, bnp: 0, bnpStart: 0, mand: 0, mandBrugt: 0, tab: 0, civTab: 0,
    love: { værnepligt: d.divisioner && d.divisioner > 15 && d.krigsstøtte > 10 ? 'begrænset' : 'frivillig', økonomi: 'civil', handel: 'eksport', skat: 'moderat', social: demo ? 'grund' : 'ingen', frihed: demo ? 'frie' : d.ideologi === 'fasc' || d.ideologi === 'komm' ? 'politistat' : 'begrænset' },
    ministre: {}, ånder: [], flag: {}, lager: {}, kval: {}, råv: { kul: 150, jern: 150, olie: 120, gummi: 60, bauxit: 60, metal: 60, uran: 0 }, råvIn: {}, råvUd: {}, bygger: [], prod: [], skabeloner: UD.skabeloner.map((s) => ({ id: nyId(w), navn: s.navn, bat: { ...s.bat }, støtte: [...s.støtte], rolle: s.rolle })), træner: [], tek: {}, forsker: Array.from({ length: d.slots || 1 }, () => null), mål: {}, aktivtMål: null,
    konvoj: 0, valgårstal: 0, herre: null, blok: null, kapituleret: false, eksil: false, atom: 0, atomProg: 0, rum: {}, rumProg: null, spioner: {}, spionOp: null, cyber: 0, hist: [], tidslinje: [], indtægt: 0, udgift: 0, svigt: {}, ai: {}, stormagt: !!d.stormagt, startPop: 0, kravTæller: 0, krigstræt: 0, lev: 0, sidstValg: '', fuldKap: 0,
  };
  return c;
}
export function startMinistre(w: Verden, c: Land) { for (const post in MIN.poster) { const typer = MIN.typer.filter((t) => t.post === post); const p = MIN.personer[c.id]?.[post]; const t = vælgTilf(w, typer); c.ministre[post] = { type: t.id, navn: post === 'regering' ? c.leder : p && årAf(w.dag) < 1940 ? p[0] : 'Embedsmand' }; } }
export function generalNavn(w: Verden, t: string) { const brugt = new Set(w.H.filter((h) => h.c === t).map((h) => h.general)); if (årAf(w.dag) < 1950) for (const n of MIN.generaler[t] || []) if (!brugt.has(n)) return n; for (let i = 1; i < 40; i++) { const n = `General ${vælgTilf(w, MIN.fornavne)} ${i > 20 ? i : ''}`.trim(); if (!brugt.has(n)) return n; } return 'General'; }

export function nyVerden(o: { seed: number; spiller: string; historisk: boolean; svær?: number }): Verden {
  const w: Verden = { v: 1, seed: o.seed, rng: o.seed * 7919 + 13, dag: 0, tilfældig: false, spiller: o.spiller, historisk: o.historisk, svær: o.svær ?? 1, R: [], L: {}, D: [], H: [], F: [], W: [], krige: [], blokke: [], handler: [], rel: {}, spænding: 8, spændLog: [{ d: 0, t: 'Uro efter 1. verdenskrig og krisen i 30’erne', v: 8 }], id: 0, pris: {}, flag: {}, begivenheder: [], affyret: {}, nyheder: [], stop: [], atomBrugt: 0, klima: 0, atomvinter: 0, fn: { grundlagt: false, sag: null, historik: [] }, rumFørst: {}, planlagt: [], start: [], slut: false, fred: null, tabt: false, overlagte: 0 };
  const vægt: Record<string, number> = {}; REG.forEach((r) => (vægt[r.mod] = (vægt[r.mod] || 0) + r.bv));
  w.R = REG.map((r): Region => { const t = TERR[r.mod]; const pop = (t.bef * 1000 * r.bv) / vægt[r.mod]; const e = EJER[r.id]; return { ejer: e, ctrl: e, pop, dev: t.bnp, civ: 0, mil: 0, dok: 0, infra: klem(Math.round(1 + t.bnp * 1.1 + (r.terræn === 'by' ? 2 : 0) - (r.terræn === 'ørken' || r.terræn === 'jungle' || r.terræn === 'tundra' ? 1 : 0)), 1, 8), fort: 0, luft: t.bnp > 1.5 && pop > 900 ? 2 : 0, havn: r.hav.length ? (pop > 2500 ? 4 : pop > 500 ? 2 : 1) : 0, aa: 0, depot: 0, reaktor: 0, skade: 0, modstand: 0, stråling: 0, res: { ...(RÅ.start[r.id] || {}) }, kerne: [r.mod, ...(e !== r.mod && LAND[e]?.start1936 && !EJER_KOLONI(e, r.mod) ? [e] : [])] }; });
  for (const d of LANDE) w.L[d.id] = tomtLand(w, d.id);
  for (const d of LANDE) if (d.start1936) { const c = w.L[d.id]; c.findes = true; c.herre = d.herre || null; w.start.push(d.id); c.ånder.push(...startÅnder(d.id)); startMinistre(w, c); }
  snavset(w);
  for (const d of LANDE) if (d.start1936) udstyrLand(w, d.id, d.fabrikker, d.divisioner || 0, d.flåde, d.fly);
  const fort = (l: string[], n: number) => l.forEach((x) => (w.R[rid(x)].fort = n)); fort(['FRA_STRASBOURG', 'FRA_MELUN'], 5); fort(['CZE_PRAG', 'CZE_OSTRAVA'], 3); fort(['DEU_RHEINLAND_PFALZ', 'DEU_SAARLAND', 'DEU_BADEN_WURTTEMBERG'], 1); fort(['BEL_LIEGE', 'GRC_THESSALONIKI', 'SGP_SINGAPORE', 'GIB_GIBRALTAR', 'MLT_VALLETTA', 'FIN_LAHTI', 'USA_HAWAII'], 3);
  for (const x of ['GIB_GIBRALTAR', 'MLT_VALLETTA', 'SGP_SINGAPORE', 'USA_HAWAII', 'EGY_ALEXANDRIA', 'GBR_LONDON', 'FSM_MAJURO', 'GUM_GUAM', 'JPN_OKINAWA', 'ISL_REYKJAVIK', 'PRT_AZORES', 'MNP_CAPITOL_HILL']) { const r = w.R[rid(x)]; r.havn = Math.max(r.havn, 5); r.luft = Math.max(r.luft, 3); }
  const nyBlok = (navn: string, leder: string, medl: string[], ideologi: Ideologi) => { const b = { id: nyId(w), navn, leder, medl, ideologi }; w.blokke.push(b); medl.forEach((m) => (w.L[m].blok = b.id)); };
  nyBlok('De Allierede', 'GBR', ['GBR', 'CAN', 'AUS', 'NZL', 'ZAF', 'IND', 'FRA'], 'demo'); nyBlok('Komintern', 'SUN', ['SUN', 'MNG', 'TUV'], 'komm');
  const gar = (a: string, b: string) => (rel(w, a, b).garanti = true); gar('FRA', 'CSK'); gar('FRA', 'POL'); gar('GBR', 'EGY'); gar('GBR', 'IRQ'); gar('GBR', 'PRT'); gar('FRA', 'BEL'); gar('GBR', 'BEL'); for (const t of ['CUB', 'PAN', 'MEX', 'BRA', 'COL', 'VEN', 'NIC', 'HND', 'GTM', 'CRI', 'DOM', 'HTI', 'SLV', 'ECU', 'PER', 'BOL', 'PRY', 'CHL', 'ARG', 'URY']) gar('USA', t);
  rel(w, 'DEU', 'POL').pagt = rel(w, 'POL', 'DEU').pagt = dagAf('1939-04-28'); mening(w, 'CHN', 'JPN', 'Tabet af Manchuriet', -80, 6000); mening(w, 'FRA', 'DEU', '1. verdenskrig', -40, 4000); mening(w, 'DEU', 'FRA', 'Versailles', -50, 4000); mening(w, 'POL', 'SUN', 'Krigen 1919-21', -50, 5000); mening(w, 'CHN', 'PRC', 'Borgerkrigen', -100, 9000); mening(w, 'PRC', 'CHN', 'Borgerkrigen', -100, 9000); mening(w, 'HUN', 'ROU', 'Tabet af Transsylvanien', -60, 6000); mening(w, 'DNK', 'DEU', '1864', -15, 8000); mening(w, 'DNK', 'SWE', 'Nordisk fællesskab', 40, 20000); mening(w, 'SWE', 'DNK', 'Nordisk fællesskab', 40, 20000); mening(w, 'NOR', 'DNK', 'Nordisk fællesskab', 40, 20000); mening(w, 'DNK', 'NOR', 'Nordisk fællesskab', 40, 20000); mening(w, 'GBR', 'USA', 'Fælles sprog og handel', 50, 20000); mening(w, 'USA', 'GBR', 'Fælles sprog og handel', 40, 20000);
  // Italiens krig i Etiopien er allerede i gang
  w.krige.push({ id: nyId(w), navn: 'Den Italiensk-Etiopiske Krig', start: -90, a: ['ITA'], d: ['ETH'], mål: { ITA: { type: 'annekter', mål: 'ETH' } }, tab: {}, score: {}, sidst: 0 }); krigSnavs(w);
  for (const c of alle(w)) { const l = LAND[c.id]; if (l.valgår) c.valgårstal = c.id === 'USA' ? 1936 : c.id === 'GBR' ? 1940 : c.id === 'FRA' ? 1936 : c.id === 'DNK' ? 1939 : 1936 + (c.id.charCodeAt(1) % l.valgår); }
  return w;
}
const EJER_KOLONI = (e: string, m: string) => ({ DEU: 'DEU,POL,RUS', POL: 'POL,UKR,BLR,LTU', ROU: 'ROU,MDA,UKR', CSK: 'CZE,SVK,UKR', YUG: 'SVN,HRV,BIH,SRB,MNE,MKD,KOS', SUN: 'RUS,UKR,BLR,GEO,ARM,AZE,KAZ,UZB,TKM,KGZ,TJK', IND: 'IND,PAK,BGD', ITA: 'ITA,HRV', PRC: 'CHN', MAN: 'CHN', TIB: 'CHN', TUV: 'RUS', DNK: 'DNK,FRO,GRL', FRA: 'FRA', USA: 'USA', JPN: 'JPN', NLD: 'NLD', GBR: 'GBR,GIB,FLK' } as Record<string, string>)[e]?.split(',').includes(m) === false;
function startÅnder(t: string) {
  const å = (id: string, navn: string, effekt: Mods, til?: string) => ({ id, navn, effekt, til: til ? dagAf(til) : undefined });
  const S: Record<string, any[]> = {
    DEU: [å('versailles', 'Versaillestraktaten', { mandskab: -0.8, stab: -3 }, '1938-01-01'), å('mefo', 'Skjult gæld til oprustning', { prod: 0.1, byg: 0.15, vækst: -0.4 }, '1945-05-08')], USA: [å('isolation', 'Isolationisme', { krigsstøtte: -15, prod: -0.2 }, '1941-12-07'), å('depression', 'Den store depression', { byg: -0.2, stab: -6 }, '1940-06-01'), å('kapacitet', 'Sovende industrikæmpe', { byg: 0.1 })],
    FRA: [å('splid', 'Dyb politisk splittelse', { stab: -12, pk: -0.25, byg: -0.08 }), å('defensiv', 'Maginot-tankegang', { forsvar: 0.05, angreb: -0.12, planlægning: -0.15 }, '1944-06-01')], GBR: [å('imperium', 'Imperiets byrder', { stab: -2, konvojværn: 0.05 }), å('homefleet', 'Havenes herre', { flåde: 0.12 }, '1950-01-01')],
    SUN: [å('femaar', 'Femårsplanerne', { byg: 0.18, stab: -4 }, '1953-03-05'), å('vidder', 'Uendelige vidder', { forsvar: 0.05, forsyningFjende: 0.15 })], ITA: [å('korporativ', 'Svag industri', { prod: -0.08 })], JPN: [å('samurai', 'Hærens og flådens strid', { prod: -0.05, angreb: 0.05, pk: -0.1 }, '1945-09-02'), å('mangel', 'Fattig på råstoffer', { ressource: -0.05 })],
    CHN: [å('krigsherrer', 'Krigsherrer og splittelse', { stab: -8, angreb: -0.25, forsvar: -0.05, prod: -0.15 }, '1949-10-01'), å('korruption', 'Korruption', { byg: -0.15, skat: -0.03 }, '1949-10-01')], POL: [å('klemt', 'Klemt mellem to stormagter', { krigsstøtte: 10 }), å('cop', 'Svag industri', { prod: -0.05 }, '1939-01-01')], DNK: [å('kanslergade', 'Kanslergadeforliget', { stab: 6, levevilkår: 5 }), å('nedrust', 'Hvad skal det nytte?', { mandskab: -0.7, krigsstøtte: -8 }, '1945-05-05'), å('landbrug', 'Andelslandbrug', { vækst: 0.1 })],
    ESP: [å('spaltet', 'Et land på kanten af borgerkrig', { stab: -15 }, '1939-04-01')], PRC: [å('guerilja', 'Guerilja', { forsvar: 0.25, forsyning: -0.3 }, '1950-01-01')], FIN: [å('sisu', 'Kendt terræn', { forsvar: 0.15 })], CHE: [å('neutral', 'Evig neutralitet', { forsvar: 0.25 })], SWE: [å('neutral', 'Neutralitet', { forsvar: 0.08 })],
  };
  return S[t] || [];
}
export function udstyrLand(w: Verden, t: string, fab?: number[], div = 0, flåde?: Record<string, number>, fly?: Record<string, number>) {
  const c = w.L[t]; const rs = regAf(w, t).filter((r) => w.R[r].ctrl === t); if (!rs.length) return; const hjem = rs.filter((r) => w.R[r].kerne.includes(t) || REG[r].mod === t); const br = hjem.length ? hjem : rs;
  if (!rs.includes(c.hovedstad)) c.hovedstad = [...br].sort((a, b) => w.R[b].pop - w.R[a].pop)[0];
  let bnp = 0; for (const r of rs) bnp += (w.R[r].pop * w.R[r].dev) / 1000; c.bnp = c.bnpStart = bnp; c.startPop = rs.reduce((s, r) => s + w.R[r].pop, 0);
  const f = fab || [Math.max(1, Math.round(bnp / 9)), Math.round(bnp / 25), br.some((r) => REG[r].hav.length) && bnp > 12 ? 1 : 0];
  const læg = (k: 'civ' | 'mil' | 'dok', n: number) => { const l = br.filter((r) => k !== 'dok' || REG[r].hav.length); if (!l.length) return; const v = l.map((r) => (w.R[r].pop * w.R[r].dev) ** 0.8); const tot = v.reduce((a, b) => a + b, 0); let ak = 0, givet = 0; l.forEach((r, i) => { ak += (v[i] / tot) * n; const g = Math.round(ak) - givet; w.R[r][k] += g; givet += g; }); };
  const har = rs.reduce((s, r) => s + w.R[r].civ, 0); læg('civ', Math.max(0, f[0] - har)); if (!har) { læg('mil', f[1]); læg('dok', f[2]); }
  const hr = w.R[c.hovedstad]; hr.depot = Math.max(1, hr.depot); hr.luft = Math.max(3, hr.luft); hr.infra = Math.min(8, hr.infra + 1);
  c.kasse = bnp * 0.06; const år = årAf(w.dag); for (const k in UD.udstyr) { c.kval[k] = Math.max(1934, år - 4); c.lager[k] = 0; } for (const k in UD.skibe) c.kval[k] = Math.max(1932, år - 6); c.konvoj = Math.round(Math.min(900, (flåde ? 30 : 6) + bnp * 0.45));
  if (år >= 1940) for (const id in TEKID) if (TEKID[id].år <= år - 9) c.tek[id] = 1; for (const k in UD.udstyr) c.kval[k] = Math.max(c.kval[k], gen(w, t, k) - 2);
  c.lager['gevær'] = div * 60 + 200; c.lager['kanon'] = div * 2 + 5;
  const grænse = br.filter((r) => NABO[r].some((n) => w.R[n].ejer !== t)); const spred = grænse.length ? [...grænse, ...br.filter((r) => r === c.hovedstad), ...br.filter((r) => r === c.hovedstad)] : br;
  const inf = c.skabeloner.find((s) => s.rolle === (div > 20 || bnp > 60 ? 'inf' : 'let'))!, pan = c.skabeloner.find((s) => s.rolle === 'panser')!, mot = c.skabeloner.find((s) => s.rolle === 'motor')!; const npan = ['DEU', 'SUN', 'FRA', 'GBR', 'USA', 'ITA'].includes(t) && år < 1940 ? Math.round(div * 0.08) : 0;
  const kol = rs.filter((r) => !br.includes(r) && w.R[r].pop > 800);
  for (let i = 0; i < div; i++) { const tpl = i < npan ? pan : i < npan * 2 ? mot : inf; const reg = i >= npan * 2 && i % 6 === 5 && kol.length ? kol[i % kol.length] : spred[i % spred.length]; w.D.push({ id: nyId(w), c: t, tpl: tpl.id, reg, org: 0.8, str: 0.9, xp: 0.1, hær: 0, til: -1, frem: 0, angriber: -1, navn: `${i + 1}. ${tpl.navn}`, mål: -1, ind: 0, fs: 1 }); }
  if (flåde) { const havne = rs.filter((r) => w.R[r].havn > 2).sort((a, b) => w.R[b].havn * w.R[b].pop - w.R[a].havn * w.R[a].pop); const base = havne[0] ?? rs.find((r) => REG[r].hav.length); if (base !== undefined) { const dele = flåde.krydser > 15 ? 3 : flåde.krydser > 4 ? 2 : 1; for (let i = 0; i < dele; i++) { const sk: Record<string, number> = {}; for (const k in flåde) if (k !== 'ubåd') { const n = Math.floor(flåde[k] / dele) + (i < flåde[k] % dele ? 1 : 0); if (n) sk[k] = n; } if (Object.keys(sk).length) { const b = havne[i] ?? base; w.F.push({ id: nyId(w), c: t, navn: `${i + 1}. flåde`, base: b, mission: 'havn', zoner: [REG[b].hav[0]], skibe: sk, kval: 1932, org: 1, i: 0 }); } } if (flåde.ubåd) w.F.push({ id: nyId(w), c: t, navn: 'Ubådsflotillen', base, mission: 'havn', zoner: [REG[base].hav[0]], skibe: { ubåd: flåde.ubåd }, kval: 1933, org: 1, i: 0 }); } }
  if (fly) for (const k in fly) { let n = fly[k]; let i = 0; while (n > 0) { const a = Math.min(100, n); w.W.push({ id: nyId(w), c: t, type: k, n: a, kval: 1935, zone: -1, mission: 'reserve', mål: 100 }); n -= a; if (++i > 30) break; } }
  opdatérDiv(w);
}
export const hjemMod = (t: string): string[] => ({ SUN: ['RUS', 'UKR', 'BLR'], CSK: ['CZE', 'SVK'], YUG: ['SRB', 'HRV', 'SVN', 'BIH', 'MKD', 'MNE', 'KOS'], MAN: ['CHN'], PRC: ['CHN'], CHN: ['CHN'], TIB: ['CHN'], TUV: ['RUS'], DDR: ['DEU'], VNS: ['VNM'] } as Record<string, string[]>)[t] || [t];
export const erHjem = (w: Verden, t: string, r: number) => w.R[r].kerne.includes(t) || hjemMod(t).includes(REG[r].mod);
export { km, MODREG, datoAf };
