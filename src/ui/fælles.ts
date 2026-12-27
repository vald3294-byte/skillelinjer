// Fælles tilstand og småting til alle paneler
import { h, tal, type VN, type Tip, type Børn } from './dom';
import { sim } from './bro';
import { ikon } from './ikon';
import { flagSvg } from './flag';
import { lyd } from './lyd';
export interface Tilstand { top: any; beg: any; nyh: any[]; enh: any; fart: number; sidstFart: number; spol: boolean; panel: { navn: string; a: any[] } | null; d: any; kort: any; reg: number; regD: any; valgt: Set<number>; hær: number; mode: any; fane: Record<string, any>; visning: string; fredV: Record<string, { krav: string; reg: number[] }>; guide: boolean; stop: string[]; nyhÅben: boolean; menu: string; prøve: any; iSpil: boolean; res: any; begSkjult: boolean }
export const U: Tilstand = { top: null, beg: null, nyh: [], enh: null, fart: 0, sidstFart: 3, spol: false, panel: null, d: null, kort: null, reg: -1, regD: null, valgt: new Set(), hær: 0, mode: null, fane: {}, visning: 'lande', fredV: {}, guide: false, stop: [], nyhÅben: false, menu: '', prøve: null, iSpil: false, res: null, begSkjult: false };
export const F: { gentegn: () => void; flyvTil: (r: number, z?: number) => void; åbn: (n: string | null, a?: any[]) => void; sætMode: (m: any) => void; vælgReg: (r: number) => void; opfrisk: () => void } = {} as any;
export function toast(t: string, slags = '') { const el = document.createElement('div'); el.className = 'toast ' + slags; el.textContent = t; el.setAttribute('role', 'status'); const r = document.getElementById('toasts')!; r.appendChild(el); while (r.children.length > 4) r.firstChild!.remove(); setTimeout(() => el.classList.add('væk'), 3800); setTimeout(() => el.remove(), 4300); }
export async function kom(n: string, ...a: any[]) { const r = await sim('kom', { n, a }); if (r?.t) toast(r.t, r.ok ? '' : 'fejl'); lyd(r?.ok ? (r.t ? 'godt' : 'klik') : 'fejl'); F.opfrisk(); return r; }
export const Ik = (n: string, k = '') => h('i.ik', { html: ikon(n), class: k, 'aria-hidden': 'true' });
export const flag = (id: string, farve?: string, k = '') => h('span.flag', { html: flagSvg(id, farve), class: k });
export const knap = (t: Børn, f: () => void, o: { dis?: string | null | false; tip?: Tip | string; k?: string; label?: string } = {}) => h('button', { class: 'kn ' + (o.k || '') + (o.dis ? ' dis' : ''), 'aria-disabled': o.dis ? 'true' : null, 'aria-label': o.label, onClick: () => { if (o.dis) { lyd('fejl'); toast(o.dis, 'fejl'); return; } lyd('klik'); f(); }, tip: o.dis ? { ...(typeof o.tip === 'object' ? o.tip : { b: o.tip }), liste: [...((typeof o.tip === 'object' && o.tip.liste) || []), `Kan ikke nu: ${o.dis}`] } : o.tip }, t);
export const bar = (p: number, k = '', tip?: Tip | string) => h('span.bar', { class: k, tip }, h('span', { style: `width:${Math.max(0, Math.min(100, p * 100)).toFixed(1)}%` }));
export const stat = (navn: string, v: Børn, tip?: Tip | string, k = '') => h('div.stat', { tip, class: k }, h('span', null, navn), h('b', null, v));
export const land = (l: any, k = '') => h('button.landk', { class: k, onClick: () => { lyd('klik'); F.åbn('landInfo', [l.id]); } }, flag(l.id, l.farve), h('span', null, l.navn));
export const auto = (nøgle: string, til: boolean, t: string) => h('label.auto', { tip: { t: 'Staben hjælper', b: t } }, h('input', { type: 'checkbox', checked: til, onChange: (e: any) => kom('auto', nøgle, e.target.checked) }), 'Lad staben klare det');
export const faner = (n: string, l: [string, string][], std: string) => h('div.faner', { role: 'tablist' }, l.map(([k, t]) => h('button', { role: 'tab', class: (U.fane[n] || std) === k ? 'på' : '', 'aria-selected': (U.fane[n] || std) === k, onClick: () => { lyd('klik'); U.fane[n] = k; F.gentegn(); } }, t)));
export const afsnit = (t: string, ...c: Børn[]): VN => h('section', null, h('h3', null, t), c);
export const tom = (t: string) => h('p.tom', null, t);
const MD = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']; export const kortDato = (d: number) => { const t = new Date(Date.UTC(1936, 0, 1) + d * 864e5); return `${t.getUTCDate()}. ${MD[t.getUTCMonth()]} ${t.getUTCFullYear()}`; };
export const varighed = (d: number) => (d < 0 ? 'venter' : d < 60 ? `${tal(d)} dage` : d < 730 ? `${tal(d / 30.4)} mdr.` : `${tal(d / 365, 1)} år`);
export const farveTal = (v: number, t: string) => h('b', { class: v > 0.0001 ? 'pos' : v < -0.0001 ? 'neg' : '' }, t);
