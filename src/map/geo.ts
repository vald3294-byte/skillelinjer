import geoJ from '../../data/kort/geometri.json';
import earcut from 'earcut';
import { REG } from '../sim/data';
const G = geoJ as unknown as { px: number; arcs: number[][]; regioner: number[][][][]; soeer: number[][]; floder: number[][] };
export const BREDDE = 7200, TOP = -113.6588 * 20, BUND = 65.6296 * 20;
const dec = (a: number[]) => { const o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o[i] = x; o[i + 1] = y; } return o; };
export const ARCS = G.arcs.map(dec);
export const SØER = G.soeer.map(dec), FLODER = G.floder.map(dec);
export const PROJ = (lon: number, lat: number): [number, number] => [lon * 20, (-1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180)) * 180 / Math.PI) * 20];
const ring = (r: number[]) => { const o: number[] = []; for (const i of r) { const a = ARCS[i < 0 ? ~i : i]; const n = a.length / 2; for (let k = 0; k < n; k++) { const j = i < 0 ? n - 1 - k : k; if (k === 0 && o.length) continue; o.push(a[j * 2], a[j * 2 + 1]); } } if (o.length > 4 && o[0] === o[o.length - 2] && o[1] === o[o.length - 1]) o.length -= 2; return o; };
export interface RegGeo { ringe: number[][][]; bb: [number, number, number, number]; A: number; cx: number; cy: number; xx: number; xy: number; yy: number; v0: number; v1: number; t0: number; t1: number }
const pos: number[] = [], reg: number[] = [], idx: number[] = [];
export const RG: RegGeo[] = G.regioner.map((polys, ri) => {
  const v0 = pos.length / 2, t0 = idx.length, ringe: number[][][] = [], bb: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; let A = 0, sx = 0, sy = 0, xx = 0, xy = 0, yy = 0;
  for (const p of polys) {
    const rs = p.map(ring).filter((r) => r.length >= 6); if (!rs.length) continue; ringe.push(rs);
    const flat: number[] = [], holes: number[] = []; rs.forEach((r, i) => { if (i) holes.push(flat.length / 2); for (const q of r) flat.push(q); });
    const base = pos.length / 2, t = earcut(flat, holes);
    for (let i = 0; i < flat.length; i += 2) { pos.push(flat[i], flat[i + 1]); reg.push(ri); bb[0] = Math.min(bb[0], flat[i]); bb[1] = Math.min(bb[1], flat[i + 1]); bb[2] = Math.max(bb[2], flat[i]); bb[3] = Math.max(bb[3], flat[i + 1]); }
    for (let i = 0; i < t.length; i += 3) {
      idx.push(base + t[i], base + t[i + 1], base + t[i + 2]);
      const ax = flat[t[i] * 2], ay = flat[t[i] * 2 + 1], bx = flat[t[i + 1] * 2], by = flat[t[i + 1] * 2 + 1], cx = flat[t[i + 2] * 2], cy = flat[t[i + 2] * 2 + 1];
      const a = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2, mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3; A += a; sx += a * mx; sy += a * my; xx += a * mx * mx; xy += a * mx * my; yy += a * my * my;
    }
  }
  return { ringe, bb, A, cx: sx / A, cy: sy / A, xx, xy, yy, v0, v1: pos.length / 2, t0, t1: idx.length };
});
export const MESH = { pos: new Float32Array(pos), reg: new Float32Array(reg), idx: new Uint32Array(idx) };
// grænsestriber: hver arc bliver en stribe med to sider
const bruger: number[][] = ARCS.map(() => []);
G.regioner.forEach((polys, ri) => { for (const p of polys) for (const r of p) for (const a of r) { const k = a < 0 ? ~a : a; bruger[k].push(a < 0 ? -ri - 1 : ri + 1); } });
const bp: number[] = [], bn: number[] = [], br: number[] = [], bi: number[] = [];
ARCS.forEach((a, k) => {
  const u = bruger[k]; if (!u.length) return; // fortegn: + betyder arcen løber fremad i regionens ring
  const n = a.length / 2; if (n < 2) return; let ra = -1, rb = -1; // ra ligger på +normal-siden
  for (const s of u) { const ri = Math.abs(s) - 1; if (s > 0) ra = ri; else rb = ri; }
  const lukket = n > 3 && a[0] === a[n * 2 - 2] && a[1] === a[n * 2 - 1]; const b0 = bp.length / 2;
  for (let i = 0; i < n; i++) {
    let x0 = i > 0 ? a[i * 2 - 2] : lukket ? a[n * 2 - 4] : a[0], y0 = i > 0 ? a[i * 2 - 1] : lukket ? a[n * 2 - 3] : a[1], x1 = i < n - 1 ? a[i * 2 + 2] : lukket ? a[2] : a[i * 2], y1 = i < n - 1 ? a[i * 2 + 3] : lukket ? a[3] : a[i * 2 + 1];
    let dx0 = a[i * 2] - x0, dy0 = a[i * 2 + 1] - y0, dx1 = x1 - a[i * 2], dy1 = y1 - a[i * 2 + 1]; let l0 = Math.hypot(dx0, dy0), l1 = Math.hypot(dx1, dy1); if (!l0) { dx0 = dx1; dy0 = dy1; l0 = l1; } if (!l1) { dx1 = dx0; dy1 = dy0; l1 = l0; } l0 ||= 1; l1 ||= 1;
    const nx0 = -dy0 / l0, ny0 = dx0 / l0, nx1 = -dy1 / l1, ny1 = dx1 / l1; let mx = nx0 + nx1, my = ny0 + ny1; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml; const s = 1 / Math.max(0.55, mx * nx0 + my * ny0);
    for (const sd of [-1, 0, 1]) { bp.push(a[i * 2], a[i * 2 + 1]); bn.push(mx * s * sd, my * s * sd, sd); br.push(ra, rb); }
    if (i) { const q = b0 + (i - 1) * 3; bi.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, q + 5, q + 4); }
  }
});
export const GRÆNSE = { pos: new Float32Array(bp), nor: new Float32Array(bn), reg: new Float32Array(br), idx: new Uint32Array(bi) };
const pip = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const CELLE = 100, gitter = new Map<number, number[]>();
RG.forEach((g, i) => { for (let x = Math.floor(g.bb[0] / CELLE); x <= Math.floor(g.bb[2] / CELLE); x++) for (let y = Math.floor(g.bb[1] / CELLE); y <= Math.floor(g.bb[3] / CELLE); y++) { const k = x * 1000 + y; let l = gitter.get(k); if (!l) gitter.set(k, (l = [])); l.push(i); } });
export function regionVed(x: number, y: number, tol = 0): number {
  const l = gitter.get(Math.floor(x / CELLE) * 1000 + Math.floor(y / CELLE)) || [];
  for (const i of l) { const g = RG[i]; if (x < g.bb[0] || x > g.bb[2] || y < g.bb[1] || y > g.bb[3]) continue; for (const p of g.ringe) { if (pip(x, y, p[0]) && !p.slice(1).some((h) => pip(x, y, h))) return i; } }
  if (tol) { let b = -1, bd = tol * tol; for (const i of l) { const d = (REG[i].x - x) ** 2 + (REG[i].y - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
  return -1;
}
