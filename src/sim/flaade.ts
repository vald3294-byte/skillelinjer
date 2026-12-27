// Flåder: kontrol over havzoner, søslag, konvojjagt
import type { Verden, Flåde } from './typer';
import { REG, HAV, HAVNABO, UD, årAf, km } from './data2';
import { cache, klem, venner, iKrig, fjender, M, kvalFaktor, flådeKraft, nyhed, rnd, medKrig, land } from './verden';
import { havFly } from './luft';

const N = HAV.length;
interface Z { o: Float32Array; asw: Float32Array; ub: Float32Array }
const zc = new WeakMap<Verden, { dag: number; m: Map<string, Z> }>();
export const flådeSnavs = (w: Verden) => zc.delete(w);
function zoner(w: Verden) {
  let e = zc.get(w); if (e && w.dag - e.dag < 3 && w.dag >= e.dag) return e.m; const m = new Map<string, Z>(); e = { dag: w.dag, m }; zc.set(w, e);
  for (const f of w.F) { if (f.mission === 'havn' || f.org < 0.15) continue; let z = m.get(f.c); if (!z) m.set(f.c, (z = { o: new Float32Array(N), asw: new Float32Array(N), ub: new Float32Array(N) })); const l = f.zoner.filter((x) => iRækkevidde(w, f, x)); const nz = Math.max(1, l.length); const k = flådeKraft(w, f.c, f.skibe, f.kval) * f.org; let asw = 0; for (const s in f.skibe) asw += f.skibe[s] * UD.skibe[s].asw; asw *= kvalFaktor(f.kval) * (1 + M(w, f.c, 'asw')) * f.org * (f.mission === 'eskorte' ? 1.6 : 0.5); const ub = (f.skibe['ubåd'] || 0) * kvalFaktor(f.kval) * (1 + M(w, f.c, 'ubådskraft')) * f.org * (f.mission === 'jagt' ? 1 : 0.25);
    for (const x of l) { z.o[x] += (k * (f.mission === 'patrulje' ? 1 : f.mission === 'eskorte' ? 0.6 : 0.3)) / Math.pow(nz, 0.75); z.asw[x] += asw / nz; z.ub[x] += ub / nz; } }
  return m;
}
export function iRækkevidde(w: Verden, f: Flåde, z: number) { const r = 3 + (f.skibe['hangarskib'] ? 1 : 0) + (årAf(w.dag) > 1950 ? 3 : 1); const st = REG[f.base].hav; if (st.includes(z)) return true; const set = new Set(st); let q = [...st]; for (let d = 1; d <= r; d++) { const n: number[] = []; for (const a of q) for (const b of HAVNABO[a]) if (!set.has(b)) { if (b === z) return true; set.add(b); n.push(b); } q = n; } return false; }
/** Andel af kontrollen i en havzone, 0..1. Uden fjender er havet frit. */
export function havKontrol(w: Verden, t: string, z: number): number {
  const c = cache(w); let a = c.hav.get(t); if (!a || w.dag - (a as any).dag >= 3 || w.dag < (a as any).dag) {
    a = new Float32Array(N); (a as any).dag = w.dag; const m = zoner(w); const v = new Float32Array(N), f = new Float32Array(N); const fj = fjender(w, t); for (const [c2, q] of m) { const e = fj.has(c2), ven = !e && venner(w, t, c2); if (!e && !ven) continue; const o = e ? f : v; for (let i = 0; i < N; i++) o[i] += q.o[i] + q.ub[i] * 1.2; } for (let i = 0; i < N; i++) { if (fj.size) { v[i] += havFly(w, t, i, false); f[i] += havFly(w, t, i, true); } a[i] = v[i] + f[i] < 1 ? 0.55 : (v[i] + 0.55) / (v[i] + f[i] + 1); } c.hav.set(t, a); }
  return a[z];
}
export function havLinjer(w: Verden, z: number): { land: string; o: number; ub: number; asw: number }[] { const l: { land: string; o: number; ub: number; asw: number }[] = []; for (const [t, q] of zoner(w)) if (q.o[z] + q.ub[z] + q.asw[z] > 0.5) l.push({ land: t, o: q.o[z], ub: q.ub[z], asw: q.asw[z] }); return l.sort((a, b) => b.o + b.ub - a.o - a.ub); }

const rc = new WeakMap<Verden, Map<string, [number, number[]]>>();
/** Handelsrute over havet mellem to lande (zoner) */
export function handelsrute(w: Verden, a: string, b: string): number[] {
  let m = rc.get(w); if (!m) rc.set(w, (m = new Map())); const k = a < b ? a + b : b + a; const e = m.get(k); if (e && w.dag - e[0] < 200 && w.dag >= e[0]) return e[1]; const A = kyst(w, a, w.L[b].hovedstad), B = kyst(w, b, w.L[a].hovedstad); let r: number[] = []; if (A >= 0 && B >= 0) { const mål = new Set(REG[B].hav), fra = new Map<number, number>(); const q = [...REG[A].hav]; q.forEach((z) => fra.set(z, -1)); for (let i = 0; i < q.length; i++) { if (mål.has(q[i])) { for (let x = q[i]; x !== -1; x = fra.get(x)!) r.push(x); break; } for (const n of HAVNABO[q[i]]) if (!fra.has(n)) { fra.set(n, q[i]); q.push(n); } } } m.set(k, [w.dag, r]); return r;
}
function kyst(w: Verden, t: string, _mod: number) { const h = REG[w.L[t].hovedstad]; let b = -1, bd = 1e9; for (let i = 0; i < REG.length; i++) if (w.R[i].ctrl === t && REG[i].hav.length && w.R[i].havn) { const d = km(REG[i], h) - w.R[i].havn * 60; if (d < bd) { bd = d; b = i; } } return b; }

export function flådeDag(w: Verden) {
  for (const f of w.F) { f.org = Math.min(1, f.org + (f.mission === 'havn' ? 0.03 : 0.008)); if (f.mission !== 'havn') w.L[f.c].ai.fbrug = (w.L[f.c].ai.fbrug || 0) + 1; }
  if (w.dag % 5) return; if (!w.krige.length) return; const m = zoner(w);
  // søslag
  const par: [string, string][] = []; const l = [...m.keys()]; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (iKrig(w, l[i], l[j])) par.push([l[i], l[j]]);
  for (const [a, b] of par) { const A = m.get(a)!, B = m.get(b)!; for (let z = 0; z < N; z++) if (A.o[z] > 3 && B.o[z] > 3) { if (rnd(w) > 0.1) continue; søslag(w, a, b, z); } }
  // konvojjagt
  const tab: Record<string, number> = {}; for (const h of w.handler) if (h.sø && fjender(w, h.til).size) { const r = handelsrute(w, h.til, h.fra); if (!r.length) continue; let risiko = 0; for (const e of fjender(w, h.til)) { const q = m.get(e); if (!q) continue; for (const z of r) { const u = q.ub[z] + q.o[z] * 0.25; if (u < 0.3) continue; let asw = 0; for (const [c2, q2] of m) if (venner(w, h.til, c2)) asw += q2.asw[z] + q2.o[z] * 0.3; const chance = u / (u + 6 + asw * 1.1); risiko += chance * Math.min(1, u / 12); tab['u' + e] = (tab['u' + e] || 0) + Math.min(u, asw) * 0.0012; } } if (risiko > 0) { const n = (h.n / 2.5) * Math.min(0.12, risiko * 0.035) * (1 - Math.min(0.7, M(w, h.til, 'konvojværn'))); tab[h.til] = (tab[h.til] || 0) + n; } }
  for (const k in tab) if (k[0] === 'u' && k.length === 4) { let n = tab[k]; const t = k.slice(1); for (const f of w.F) if (f.c === t && f.skibe['ubåd'] && f.mission === 'jagt') { f.skibe['ubåd'] = Math.max(0, f.skibe['ubåd'] - Math.min(n, f.skibe['ubåd'] * 0.02)); break; } } else { const c = w.L[k]; if (!c) continue; const n = Math.min(c.konvoj, tab[k]); c.konvoj -= n; c.ai.konvojTab = (c.ai.konvojTab || 0) + n; for (const kr of medKrig(w, k)) { kr.tab['konvoj' + k] = (kr.tab['konvoj' + k] || 0) + n; } }
  w.F = w.F.filter((f) => Object.values(f.skibe).some((n) => n >= 0.5) || f.c === w.spiller); zc.delete(w);
}
function søslag(w: Verden, a: string, b: string, z: number) {
  const fa = w.F.filter((f) => f.zoner.includes(z) && f.mission !== 'havn' && venner(w, f.c, a) && iKrig(w, f.c, b)), fb = w.F.filter((f) => f.zoner.includes(z) && f.mission !== 'havn' && venner(w, f.c, b) && iKrig(w, f.c, a)); if (!fa.length || !fb.length) return; const kr = (l: Flåde[]) => l.reduce((s, f) => s + (flådeKraft(w, f.c, f.skibe, f.kval) * f.org) / Math.sqrt(f.zoner.length), 0); const A = kr(fa) * (0.7 + rnd(w) * 0.6) + havFly(w, a, z, false), B = kr(fb) * (0.7 + rnd(w) * 0.6) + havFly(w, b, z, false);
  const slå = (l: Flåde[], ratio: number) => { let sænk: Record<string, number> = {}; for (const f of l) { const p = klem(0.035 * Math.pow(ratio, 0.9), 0.004, 0.22); f.org = Math.max(0.05, f.org - p * 2.5); for (const k in f.skibe) { const x = f.skibe[k] * p * (k === 'ubåd' ? 0.25 : k === 'slagskib' ? 0.7 : 1); const n = Math.floor(x) + (rnd(w) < x % 1 ? 1 : 0); if (n) { f.skibe[k] -= Math.min(n, f.skibe[k]); sænk[k] = (sænk[k] || 0) + n; w.L[f.c].tab += n * UD.skibe[k].mand * 0.5; if (!f.skibe[k]) delete f.skibe[k]; } } if (f.org < 0.2) f.mission = 'havn'; } return sænk; };
  const sa = slå(fa, B / Math.max(1, A)), sb = slå(fb, A / Math.max(1, B)); const tek = (s: Record<string, number>) => Object.entries(s).map(([k, n]) => `${n} ${UD.skibe[k].navn.toLowerCase()}`).join(', ') || 'ingen skibe'; const stort = (s: Record<string, number>) => (s.slagskib || 0) + (s.hangarskib || 0) + (s.krydser || 0) * 0.4; if (stort(sa) + stort(sb) >= 1 || fa.concat(fb).some((f) => f.c === w.spiller)) nyhed(w, `Søslag i ${HAV[z].navn}: ${w.L[a].navn} mistede ${tek(sa)}. ${w.L[b].navn} mistede ${tek(sb)}.`, 'krig', a, stort(sa) + stort(sb) > 2 ? 1 : 0);
}
/** AI og automatisk admiralstab */
export function flådeAI(w: Verden, t: string) {
  const fl = w.F.filter((f) => f.c === t); if (!fl.length) return; const c = land(w, t); if (!c) return; if (!fjender(w, t).size) { for (const f of fl) { f.mission = 'havn'; } return; }
  const fj = [...fjender(w, t)].filter((e) => !w.L[e].kapituleret); const vig = new Map<number, number>(); const læg = (z: number, v: number) => vig.set(z, (vig.get(z) || 0) + v); for (const h of w.handler) if (h.sø && h.til === t) for (const z of handelsrute(w, h.til, h.fra)) læg(z, h.n * 0.1); for (const z of REG[c.hovedstad].hav) læg(z, 6); for (let i = 0; i < REG.length; i++) if (REG[i].hav.length) { if (w.R[i].ctrl === t) for (const z of REG[i].hav) læg(z, 0.35 + w.R[i].mil * 0.05); } for (const h of w.H) if (h.c === t && h.ordre.type === 'landgang' && h.ordre.mål.length) for (const z of h.ordre.område || REG[h.ordre.mål[0]].hav) læg(z, 30);
  const egen = fl.reduce((s, f) => s + flådeKraft(w, t, f.skibe, f.kval), 0); let fjk = 0; for (const e of fj) for (const f of w.F) if (f.c === e) fjk += flådeKraft(w, e, f.skibe, f.kval); let ven = 0; for (const f of w.F) if (f.c !== t && venner(w, t, f.c) && fjender(w, f.c).size) ven += flådeKraft(w, f.c, f.skibe, f.kval); const stærk = egen + ven * 0.6 > fjk * 0.55;
  const sort = [...vig].sort((a, b) => b[1] - a[1]).map((x) => x[0]); let i = 0; for (const f of fl) { if (f.org < 0.35) { f.mission = 'havn'; continue; } if (f.mission === 'havn' && f.org < 0.75) continue; if (f.skibe['ubåd'] && Object.keys(f.skibe).length === 1) { f.mission = 'jagt'; const mz = new Map<number, number>(); for (const h of w.handler) if (h.sø && fj.includes(h.til)) for (const z of handelsrute(w, h.til, h.fra)) mz.set(z, (mz.get(z) || 0) + h.n); const zz = [...mz].sort((a, b) => b[1] - a[1]).map((x) => x[0]).filter((z) => iRækkevidde(w, f, z)).slice(0, 5); f.zoner = zz.length ? zz : [REG[f.base].hav[0]]; continue; }
    const kan = sort.filter((z) => iRækkevidde(w, f, z)); if (!kan.length) { f.mission = 'havn'; continue; } if (!stærk && i % 2 === 0 && fl.length > 1 && rnd(w) < 0.6) { f.mission = 'havn'; i++; continue; } f.mission = i % 3 === 2 ? 'eskorte' : 'patrulje'; const st = Math.max(0, i * 2) % Math.max(1, kan.length); f.zoner = [...kan.slice(0, 1), ...kan.slice(st, st + 3)].filter((x, j, l) => l.indexOf(x) === j); i++; }
}
