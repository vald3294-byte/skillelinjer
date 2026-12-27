import type { Verden } from './typer';
import { MÅL, MÅLID, årAf } from './data2';
import type { Mål } from './data2';
import { land, rnd, nyhed, linje, klem } from './verden';
import { opfyldt, udfør } from './effekter';
const cacheM = new Map<string, Mål[]>();
export const træ = (t: string): Mål[] => { let l = cacheM.get(t); if (!l) { const egne = MÅL.filter((m) => m.land?.includes(t)); const f = MÅL.filter((m) => !m.land && !((m as any).ikke || []).includes(t) && !(egne.length && (m as any).kunUdenTræ)); l = [...egne, ...f]; cacheM.set(t, l); } return l; };
export function målMulig(w: Verden, t: string, id: string): string | null { const c = w.L[t], m = MÅLID[id]; if (!m || (m.land && !m.land.includes(t))) return 'Ukendt mål'; if (c.mål[id]) return 'Gennemført'; for (const k of m.kræver || []) if (!c.mål[k]) return `Kræver “${MÅLID[k]?.navn}”`; if (m.enten && !m.enten.some((k) => c.mål[k])) return `Kræver ${m.enten.map((k) => `“${MÅLID[k]?.navn}”`).join(' eller ')}`; for (const k of m.udelukker || []) if (c.mål[k] || c.aktivtMål?.id === k) return `Udelukket af “${MÅLID[k]?.navn}”`; if (m.fra && årAf(w.dag) < m.fra) return `Tidligst ${m.fra}`; if ((m as any).til && årAf(w.dag) > (m as any).til) return `Senest ${(m as any).til}`; if (m.hvis && !opfyldt(w, t, m.hvis)) return (m as any).hvisTekst || 'Betingelserne er ikke opfyldt'; return null; }
export function vælgMål(w: Verden, t: string, id: string): string | null { const c = w.L[t]; if (c.aktivtMål) return 'Et mål er i gang'; const f = målMulig(w, t, id); if (f) return f; c.aktivtMål = { id, frem: 0 }; return null; }
export function målUge(w: Verden, t: string) {
  const c = w.L[t]; if (c.kapituleret) return; const a = c.aktivtMål; if (a) { const m = MÅLID[a.id]; if (!m) { c.aktivtMål = null; return; } a.frem += 7; if (a.frem >= m.dage) { c.aktivtMål = null; c.mål[m.id] = 1; if (t === w.spiller) { nyhed(w, `Nationalt mål nået: ${m.navn}.`, 'mål', t, 1); linje(w, t, m.navn, 'mål'); } udfør(w, t, m.effekt, m.navn); } return; }
  if (t === w.spiller && !c.ai.autoMål) return; if (!land(w, t)) return; const l = træ(t).filter((m) => !målMulig(w, t, m.id)); if (!l.length) return; let b: Mål | null = null, bv = 0; for (const m of l) { let v = 1 + rnd(w) * 1.2; if (w.historisk) { if (m.hist === 0) continue; if (m.hist) v += 10 - klem((m.hist - 1936) * 0.05, 0, 9); if (m.hist && årAf(w.dag) < m.hist - 1) continue; } else v *= (m as any).ai ?? 1; if (v > bv) { bv = v; b = m; } } if (b) c.aktivtMål = { id: b.id, frem: 0 };
}
