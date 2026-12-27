// Forbindelsen til simulationens tråd
const W = new Worker(new URL('../sim/arbejder.ts', import.meta.url), { type: 'module', name: 'simulation' });
let nr = 0; const vent = new Map<number, [(v: any) => void, (e: Error) => void]>(); export const lyt: Record<string, (m: any) => void> = {};
W.onmessage = (e) => { const m = e.data; if (m.k === 'svar') { const v = vent.get(m.id); vent.delete(m.id); if (m.fejl) v?.[1](new Error(m.fejl)); else v?.[0](m.r); } else lyt[m.k]?.(m); };
W.onerror = (e) => { console.error('Simulationen fejlede:', e.message); lyt.fejl?.({ t: e.message }); };
export const sim = (k: string, o: Record<string, any> = {}, flyt: Transferable[] = []): Promise<any> => new Promise((ok, nej) => { const id = ++nr; vent.set(id, [ok, nej]); W.postMessage({ ...o, k, id }, flyt); });
