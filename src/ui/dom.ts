// Lille DOM-motor: h() beskriver, tegn() retter kun det, der er ændret. Forklaringer vises for alt med "tip".
export type Børn = VN | string | number | null | undefined | false | Børn[];
export interface VN { t: string; p: Record<string, any>; c: (VN | string)[]; el?: any }
export interface Tip { t?: string; b?: string; l?: [string, number][]; e?: string; d?: number; f?: number; sum?: string; liste?: string[] }
const flad = (c: Børn[], ud: (VN | string)[]) => { for (const x of c) { if (Array.isArray(x)) flad(x, ud); else if (x === null || x === undefined || x === false) continue; else ud.push(typeof x === 'object' ? x : String(x)); } return ud; };
export function h(t: string, p?: Record<string, any> | null, ...c: Børn[]): VN { const d = t.split('.'); const q: Record<string, any> = { ...(p || {}) }; if (d.length > 1) q.class = d.slice(1).join(' ') + (q.class ? ' ' + q.class : ''); return { t: d[0] || 'div', p: q, c: flad(c, []) }; }
const NS = 'http://www.w3.org/2000/svg';
const sæt = (el: any, k: string, v: any) => { if (k === 'nø') return; if (k === 'tip') { el._tip = v || null; if (v) el.setAttribute('data-tip', ''); else el.removeAttribute('data-tip'); return; } if (k.startsWith('on')) { el[k.toLowerCase()] = v || null; return; } if (k === 'html') { if (el._html !== v) { el._html = v; el.innerHTML = v; } return; } if (k === 'value') { if (document.activeElement !== el && el.value !== String(v)) el.value = v; return; } if (k === 'checked' || k === 'disabled') { el[k] = !!v; return; } if (v === null || v === undefined || v === false) el.removeAttribute(k); else el.setAttribute(k, v === true ? '' : v); };
function lav(v: VN | string, svg: boolean): Node { if (typeof v === 'string') return document.createTextNode(v); const s = svg || v.t === 'svg'; const el: any = s ? document.createElementNS(NS, v.t) : document.createElement(v.t); v.el = el; for (const c of v.c) el.appendChild(lav(c, s)); for (const k in v.p) sæt(el, k, v.p[k]); return el; }
function ret(el: any, a: (VN | string)[], b: (VN | string)[], svg: boolean) {
  const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) {
    const x = a[i], y = b[i]; if (y === undefined) { el.removeChild(el.childNodes[b.length]); continue; } if (x === undefined) { el.appendChild(lav(y, svg)); continue; } const nu = el.childNodes[i];
    if (typeof y === 'string') { if (typeof x === 'string') { if (x !== y) nu.data = y; } else el.replaceChild(document.createTextNode(y), nu); continue; } if (typeof x === 'string' || x.t !== y.t || x.p.nø !== y.p.nø) { el.replaceChild(lav(y, svg), nu); continue; }
    y.el = nu; for (const k in x.p) if (!(k in y.p)) { if (k === 'class') nu.removeAttribute('class'); else sæt(nu, k, null); } for (const k in y.p) if (k === 'tip' || k === 'value' || k === 'checked' || k === 'disabled' || x.p[k] !== y.p[k]) sæt(nu, k, y.p[k]); if (!('html' in y.p)) ret(nu, x.c, y.c, svg || y.t === 'svg');
  }
}
export function tegn(rod: any, ...b: Børn[]) { const ny = flad(b, []); if (!rod._v) { rod.textContent = ''; rod._v = []; } ret(rod, rod._v, ny, false); rod._v = ny; opdatérTip(); }

// ---------- tal ----------
const nf: Intl.NumberFormat[] = [0, 1, 2, 3].map((d) => new Intl.NumberFormat('da-DK', { minimumFractionDigits: 0, maximumFractionDigits: d }));
export const tal = (v: number, d = 0) => nf[d].format(Math.abs(v) < 0.5 / 10 ** d ? 0 : v);
export const plus = (v: number, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + tal(Math.abs(v), d);
export const mia = (v: number) => (Math.abs(v) >= 1000 ? `${tal(v / 1000, 2)} bio.` : `${tal(v, Math.abs(v) < 10 ? 2 : 1)} mia.`);
export const folk = (t: number) => (t < 0.05 ? '0' : t >= 1e6 ? `${tal(t / 1e6, 2)} mia.` : t >= 1000 ? `${tal(t / 1000, t > 1e5 ? 0 : 1)} mio.` : `${tal(t, t < 10 ? 1 : 0)} tusind`);
export const pct = (v: number, d = 0) => `${tal(v * 100, d)} %`;

// ---------- forklaringer ----------
let boks: HTMLElement, over: any = null, mx = 0, my = 0, fri: Tip | null = null;
const højt = (t: Tip) => { const d = t.d ?? 1, f = t.f ?? 1, e = t.e || ''; const sum = t.l && t.sum !== undefined ? t.l.reduce((s, x) => s + x[1], 0) : 0; const r = (n: string, v: number, k = '') => `<div class="tl ${k}"><span></span><b class="${v < -1e-9 ? 'neg' : v > 1e-9 ? 'pos' : ''}">${plus(v * f, d)}${e}</b></div>`; const div = document.createElement('div'); div.innerHTML = (t.t ? '<h4></h4>' : '') + (t.b ? '<p></p>' : '') + (t.l ? t.l.map((x) => r(x[0], x[1])).join('') : '') + (t.l && t.sum !== undefined ? r(t.sum || 'I alt', sum, 'sum') : '') + (t.liste ? t.liste.map(() => '<div class="li"></div>').join('') : ''); if (t.t) div.querySelector('h4')!.textContent = t.t; if (t.b) div.querySelector('p')!.textContent = t.b; const s = div.querySelectorAll('.tl span'); t.l?.forEach((x, i) => (s[i].textContent = x[0])); if (t.l && t.sum !== undefined) s[t.l.length].textContent = t.sum || 'I alt'; div.querySelectorAll('.li').forEach((x, i) => (x.textContent = t.liste![i])); return div.innerHTML; };
let vist = '';
function placér() { const b = boks.getBoundingClientRect(); let x = mx + 16, y = my + 18; if (x + b.width > innerWidth - 8) x = Math.max(8, mx - b.width - 12); if (y + b.height > innerHeight - 8) y = Math.max(8, my - b.height - 12); boks.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; }
function opdatérTip() { if (!boks) return; if (over && !over.isConnected) over = null; const t: Tip | string | null = over?._tip || fri; if (!t) { if (vist) { boks.style.display = 'none'; vist = ''; } return; } const s = højt(typeof t === 'string' ? { b: t } : t); if (s !== vist) { boks.innerHTML = s; vist = s; boks.style.display = 'block'; } placér(); }
export function kortTip(t: Tip | null) { fri = t; if (!over) opdatérTip(); }
export function startTip() { boks = document.createElement('div'); boks.id = 'tip'; boks.style.display = 'none'; document.body.appendChild(boks); addEventListener('pointermove', (e: PointerEvent) => { mx = e.clientX; my = e.clientY; const el = (e.target as HTMLElement)?.closest?.('[data-tip]') || null; if (el !== over || el || fri) { over = el; opdatérTip(); } }, { passive: true }); addEventListener('pointerdown', () => setTimeout(opdatérTip, 60), true); document.addEventListener('mouseleave', () => { over = null; fri = null; opdatérTip(); });
  addEventListener('focusin', (e: Event) => { const el = (e.target as HTMLElement)?.closest?.('[data-tip]') as HTMLElement | null; if (el && el.matches(':focus-visible')) { const b = el.getBoundingClientRect(); mx = b.left; my = b.bottom; over = el; opdatérTip(); } }); }
