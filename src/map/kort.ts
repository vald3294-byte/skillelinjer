import { Application, Assets, BufferImageSource, Container, Geometry, Graphics, Mesh, Rectangle, Shader, Sprite, Text, Texture, UniformGroup } from 'pixi.js';
import { REG } from '../sim/data';
import { BREDDE, TOP, BUND, MESH, GRÆNSE, RG, SØER, FLODER, regionVed } from './geo';

const N = REG.length, RÆK = 4;
const VS_LAND = `#version 300 es
in vec2 aPos; in float aReg; out vec2 vP; flat out int vR;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ mat3 m=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix; gl_Position=vec4((m*vec3(aPos,1.)).xy,0.,1.); vP=aPos; vR=int(aReg+.5); }`;
const FS_LAND = `#version 300 es
precision highp float; precision highp int; in vec2 vP; flat in int vR; out vec4 finalColor; uniform sampler2D uTer; uniform sampler2D uPal; uniform float uTon; uniform float uGraa; uniform float uTid; uniform float uZ;
void main(){ vec2 uv=vec2(vP.x/${BREDDE}.+.5,(vP.y-(${TOP}))/(${BUND}-(${TOP}))); vec3 t=texture(uTer,uv).rgb;
 vec4 a=texelFetch(uPal,ivec2(vR,0),0), b=texelFetch(uPal,ivec2(vR,1),0);
 float l=dot(t,vec3(.3,.59,.11)); vec3 g=mix(t,vec3(l),uGraa);
 vec3 c=a.rgb; if(a.a>.5){ float s=fract((vP.x+vP.y)*uZ/11.); c=mix(c,b.rgb,smoothstep(.45,.5,s)*(1.-smoothstep(.95,1.,s))); }
 vec3 ud=mix(g*.86,c*(.34+l*1.12),uTon); ud+=b.a*vec3(.16,.15,.12)*(b.a>.7?(.8+.35*sin(uTid*4.)):1.); finalColor=vec4(ud,1.); }`;
const VS_GR = `#version 300 es
in vec2 aPos; in vec3 aNor; in vec2 aReg; out float vS; flat out ivec2 vR;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix; uniform float uB; uniform float uZ;
void main(){ mat3 m=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix; vec2 p=aPos+aNor.xy*uB/uZ; gl_Position=vec4((m*vec3(p,1.)).xy,0.,1.); vS=aNor.z; vR=ivec2(aReg+vec2(.5)*sign(aReg+vec2(.5))); }`;
const KODE = `int kode(vec4 v){ return int(v.r*255.+.5)+int(v.g*255.+.5)*256; } int kod2(vec4 v){ return int(v.b*255.+.5)+int(v.a*255.+.5)*256; }`;
// Glød: tegnes med "max", så overlap aldrig bliver lysere
const FS_GLØD = `#version 300 es
precision highp float; precision highp int; in float vS; flat in ivec2 vR; out vec4 finalColor; uniform sampler2D uPal; uniform float uStyrke; ${KODE}
void main(){ int r=vS>0.?vR.x:vR.y, o=vS>0.?vR.y:vR.x; if(r<0) discard; vec4 k=texelFetch(uPal,ivec2(r,2),0);
 if(o>=0){ vec4 q=texelFetch(uPal,ivec2(o,2),0); if(kode(k)==kode(q)) discard; }
 float d=abs(vS); float f=pow(1.-d,1.7)*.8+smoothstep(.34,.12,d)*.35; vec3 c=texelFetch(uPal,ivec2(r,3),0).rgb; finalColor=vec4(c*f*uStyrke*(o<0?.8:1.),1.); }`;
const FS_STREG = `#version 300 es
precision highp float; precision highp int; in float vS; flat in ivec2 vR; out vec4 finalColor; uniform sampler2D uPal; uniform float uRegA; ${KODE}
void main(){ float d=abs(vS); vec4 c; if(vR.x<0||vR.y<0){ c=vec4(.02,.05,.08,.75*smoothstep(.75,.25,d)); }
 else { vec4 a=texelFetch(uPal,ivec2(vR.x,2),0), b=texelFetch(uPal,ivec2(vR.y,2),0);
  if(kode(a)!=kode(b)) c=vec4(.02,.03,.04,.9*smoothstep(.85,.4,d)); else if(kod2(a)!=kod2(b)) c=vec4(.9,.85,.7,.4*smoothstep(.5,.2,d)); else c=vec4(0.,0.,0.,uRegA*smoothstep(.5,.15,d)); }
 finalColor=vec4(c.rgb*c.a,c.a); }`;

export interface EnhedVis { reg: number; land: string; farve: string; n: number; org: number; type: 'inf' | 'panser' | 'motor' | 'hav'; valgt?: boolean; fjende?: boolean; kamp?: number; til?: number; x?: number; y?: number; ids: number[] }
export interface PilVis { fra: [number, number][]; farve: number; bred?: number; stiplet?: boolean; pil?: boolean }
export interface Mærke { x: number; y: number; t: string; farve: string; r?: number; id?: string; tip?: string }
type Muslyt = (reg: number, e: PointerEvent, w: { x: number; y: number }) => void;
const hex = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

export class Kort {
  app = new Application(); verden = new Container(); z = 0.35; cx = 300; cy = -950; mål: { x: number; y: number; z: number } | null = null;
  pal = new Uint8Array(N * RÆK * 4); palKilde!: BufferImageSource; uL!: UniformGroup; uG!: UniformGroup; uS!: UniformGroup;
  navne = new Container(); byer = new Container(); enheder = new Container(); pile = new Graphics(); mærker = new Container(); tegning = new Graphics(); glød: Mesh[] = [];
  lav = false; tegner = false; klik: Muslyt = () => {}; højre: Muslyt = () => {}; svæv: Muslyt = () => {}; streg: ((p: number[], slut: boolean, w: { x: number; y: number }[]) => void) | null = null; mærkeKlik: (id: string) => void = () => {}; enhedKlik: (e: EnhedVis, ev: PointerEvent) => void = () => {};
  sidst = -1; glyf = new Map<string, Texture>(); navnData: { c: Container; h: number }[] = []; valgt = -1; hv = -1; beskidt = true; ctrl: string[] = [];
  private enhListe: EnhedVis[] = []; private enhBoks: { x: number; y: number; w: number; h: number; e: EnhedVis }[] = []; private mærkeListe: Mærke[] = []; private byT: { t: Text; x: number; y: number; niv: number }[] = [];

  async start(el: HTMLElement, lav: boolean) {
    this.lav = lav;
    await this.app.init({ preference: 'webgl', backgroundColor: 0x10253d, antialias: !lav, resizeTo: el, resolution: lav ? 1 : Math.min(2, devicePixelRatio), autoDensity: true, powerPreference: 'high-performance', autoStart: false });
    el.appendChild(this.app.canvas); this.app.stage.eventMode = 'none'; (this.app.renderer as any).events?.destroy?.();
    const tex: Texture = await Assets.load({ src: import.meta.env.BASE_URL + (lav ? 'terraen-lav.webp' : 'terraen.webp') });
    this.palKilde = new BufferImageSource({ resource: this.pal, width: N, height: RÆK, format: 'rgba8unorm', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha' });
    const f = (v: number) => ({ value: v, type: 'f32' as const });
    this.uL = new UniformGroup({ uTon: f(0.5), uGraa: f(0.35), uTid: f(0), uZ: f(1) }); this.uG = new UniformGroup({ uB: f(11), uZ: f(1), uStyrke: f(1) }); this.uS = new UniformGroup({ uB: f(1.7), uZ: f(1), uRegA: f(0.4) });
    const gl = new Geometry({ attributes: { aPos: { buffer: MESH.pos, format: 'float32x2' }, aReg: { buffer: MESH.reg, format: 'float32' } }, indexBuffer: MESH.idx });
    const gg = new Geometry({ attributes: { aPos: { buffer: GRÆNSE.pos, format: 'float32x2' }, aNor: { buffer: GRÆNSE.nor, format: 'float32x3' }, aReg: { buffer: GRÆNSE.reg, format: 'float32x2' } }, indexBuffer: GRÆNSE.idx });
    const sL = Shader.from({ gl: { vertex: VS_LAND, fragment: FS_LAND }, resources: { uTer: tex.source, uPal: this.palKilde, u: this.uL } });
    const sG = Shader.from({ gl: { vertex: VS_GR, fragment: FS_GLØD }, resources: { uPal: this.palKilde, u: this.uG } });
    const sS = Shader.from({ gl: { vertex: VS_GR, fragment: FS_STREG }, resources: { uPal: this.palKilde, u: this.uS } });
    const vand = new Graphics(), flod = new Graphics();
    for (const s of SØER) vand.poly([...s]).fill({ color: 0x1f4a68 }).stroke({ color: 0x0b1a26, width: 0.5, alpha: 0.6 });
    for (const s of FLODER) { flod.moveTo(s[0], s[1]); for (let i = 2; i < s.length; i += 2) flod.lineTo(s[i], s[i + 1]); } flod.stroke({ color: 0x2f6285, width: 0.75, alpha: 0.75 });
    for (const k of [-1, 0, 1]) {
      const c = new Container(); c.x = k * BREDDE; const hav = new Sprite(tex); hav.x = -BREDDE / 2; hav.y = TOP; hav.width = BREDDE; hav.height = BUND - TOP;
      const m = new Mesh({ geometry: gl, shader: sL as any }), g = new Mesh({ geometry: gg, shader: sG as any }), s = new Mesh({ geometry: gg, shader: sS as any }); g.blendMode = 'max'; g.visible = !lav; this.glød.push(g as any);
      c.addChild(hav, m, new Graphics(flod.context), new Graphics(vand.context), g, s); this.verden.addChild(c);
    }
    this.app.stage.addChild(this.verden, this.navne, this.byer, this.pile, this.mærker, this.enheder, this.tegning);
    this.lavByer(); this.input(el); this.app.renderer.on('resize', () => (this.beskidt = true));
    let sidst = 0; const løkke = (t: number) => { requestAnimationFrame(løkke); if (document.hidden) return; const dt = Math.min(100, t - sidst); if (this.lav && dt < 30) return; sidst = t; this.tast(dt); if (this.mål) { const m = this.mål, k = Math.min(1, dt / 140); this.cx += (m.x - this.cx) * k; this.cy += (m.y - this.cy) * k; this.z += (m.z - this.z) * k; if (Math.abs(m.x - this.cx) + Math.abs(m.y - this.cy) < 1) this.mål = null; this.beskidt = true; }
      const puls = this.valgt >= 0 && !this.lav; if (puls) this.uL.uniforms.uTid = t / 1000; if (this.beskidt || puls) { this.opstil(); this.app.render(); this.beskidt = false; } };
    requestAnimationFrame(løkke);
  }
  /** farver: tone pr. region, evt. stribefarve (besættelse), og magthaver til grænser */
  sætFarver(tone: string[], stribe: (string | null)[], ctrl: string[], ejer: string[], glød: (land: string) => string, ton: number, graa: number) {
    const ix = new Map<string, number>(); const nr = (s: string) => { let i = ix.get(s); if (i === undefined) ix.set(s, (i = ix.size + 1)); return i; };
    const gc = new Map<string, number[]>();
    for (let i = 0; i < N; i++) {
      const a = hex(tone[i]), b = stribe[i] ? hex(stribe[i]!) : a, c = nr(ctrl[i]), e = nr(ejer[i]); let g = gc.get(ctrl[i]);
      if (!g) { const q = hex(glød(ctrl[i])); const mx = Math.max(...q); g = q.map((v) => Math.min(255, v * (225 / mx) * 0.85 + 34)); gc.set(ctrl[i], g); }
      this.pal.set([a[0], a[1], a[2], stribe[i] ? 255 : 0], i * 4); this.pal.set([b[0], b[1], b[2]], (N + i) * 4); this.pal.set([c & 255, c >> 8, e & 255, e >> 8], (2 * N + i) * 4); this.pal.set([g[0], g[1], g[2], 255], (3 * N + i) * 4);
    }
    this.uL.uniforms.uTon = ton; this.uL.uniforms.uGraa = graa; this.ctrl = ctrl; this.mark();
  }
  private mark() { for (let i = 0; i < N; i++) this.pal[(N + i) * 4 + 3] = i === this.valgt ? 255 : i === this.hv ? 110 : 0; this.palKilde.update(); this.beskidt = true; }
  vælg(r: number) { this.valgt = r; this.mark(); }
  flyv(x: number, y: number, z = this.z) { this.mål = { x, y, z: Math.min(5, Math.max(this.minZ(), z)) }; }
  minZ() { return Math.max(this.app.screen.height / (BUND - TOP), this.app.screen.width / BREDDE / 1.0); }
  tilVerden(px: number, py: number) { return { x: (px - this.app.screen.width / 2) / this.z + this.cx, y: (py - this.app.screen.height / 2) / this.z + this.cy }; }
  private pakX(x: number) { let d = x - this.cx; while (d > BREDDE / 2) d -= BREDDE; while (d < -BREDDE / 2) d += BREDDE; return this.app.screen.width / 2 + d * this.z; }
  private pakY(y: number) { return this.app.screen.height / 2 + (y - this.cy) * this.z; }
  private opstil() {
    const s = this.app.screen; this.z = Math.min(7, Math.max(this.minZ(), this.z)); while (this.cx > BREDDE / 2) this.cx -= BREDDE; while (this.cx < -BREDDE / 2) this.cx += BREDDE;
    const hy = s.height / 2 / this.z; this.cy = Math.min(BUND - hy, Math.max(TOP + hy, this.cy));
    this.verden.scale.set(this.z); this.verden.position.set(s.width / 2 - this.cx * this.z, s.height / 2 - this.cy * this.z);
    const z = this.z; this.uL.uniforms.uZ = z; this.uG.uniforms.uZ = z; this.uS.uniforms.uZ = z; this.uG.uniforms.uB = Math.min(30, 9 + z * 10); this.uS.uniforms.uB = Math.min(3, 1.1 + z * 0.8); this.uS.uniforms.uRegA = Math.min(0.5, Math.max(0, (z - 0.3) * 0.7));
    for (const n of this.navnData) { const c = n.c as any, h = n.h * z; c.x = this.pakX(c.wx); c.y = this.pakY(c.wy); c.scale.set(z); c.visible = h > 7 && c.x > -c.wl * z && c.x < s.width + c.wl * z; c.alpha = h < 11 ? (h - 7) / 4 : h > 150 ? Math.max(0.12, 1 - (h - 150) / 120) : 0.92; }
    for (const b of this.byT) { const v = z > b.niv; b.t.visible = false; if (!v) continue; const x = this.pakX(b.x), y = this.pakY(b.y); if (x < -80 || y < -20 || x > s.width + 80 || y > s.height + 20) continue; b.t.visible = true; b.t.x = Math.round(x + 5); b.t.y = Math.round(y - 8); }
    this.tegnEnheder(); this.tegnPile(); this.tegnMærker();
  }
  // ---- bogstaver langs landets facon
  private glyph(ch: string) { let t = this.glyf.get(ch); if (t) return t; const c = document.createElement('canvas'), S = 72; const k = c.getContext('2d')!; k.font = `700 ${S}px "Saira Condensed"`; const w = Math.ceil(k.measureText(ch).width) + 16; c.width = w; c.height = 96; k.font = `700 ${S}px "Saira Condensed"`; k.textBaseline = 'middle'; k.lineJoin = 'round'; k.shadowColor = 'rgba(0,0,0,.55)'; k.shadowBlur = 5; k.strokeStyle = 'rgba(12,14,16,.8)'; k.lineWidth = 5; k.strokeText(ch, 8, 50); k.shadowBlur = 0; k.fillStyle = '#efe8d6'; k.fillText(ch, 8, 50); t = Texture.from(c); this.glyf.set(ch, t); return t; }
  sætNavne(ctrl: string[], navn: (id: string) => string, herre?: (id: string) => string) {
    this.navne.removeChildren().forEach((c) => c.destroy({ children: true })); this.navnData = [];
    const set = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (!set[i]) {
      const land = ctrl[i], del: number[] = [i]; set[i] = 1; for (let k = 0; k < del.length; k++) for (const n of REG[del[k]].nabo) if (!set[n[0]] && ctrl[n[0]] === land && n[2] !== 2) { set[n[0]] = 1; del.push(n[0]); }
      let A = 0, sx = 0, sy = 0, xx = 0, xy = 0, yy = 0; for (const r of del) { const g = RG[r]; A += g.A; sx += g.cx * g.A; sy += g.cy * g.A; xx += g.xx; xy += g.xy; yy += g.yy; }
      if (A < 130 && del.length < 3 && !del.some((r) => REG[r].byer.some((b) => b[4]))) continue; const cx = sx / A, cy = sy / A; const vxx = xx / A - cx * cx, vyy = yy / A - cy * cy, vxy = xy / A - cx * cy;
      let ang = 0.5 * Math.atan2(2 * vxy, vxx - vyy); const l1 = (vxx + vyy) / 2 + Math.hypot((vxx - vyy) / 2, vxy), l2 = Math.max(4, (vxx + vyy) - l1); if (Math.abs(ang) > 1.15) ang = l1 < l2 * 2.2 ? 0 : Math.sign(ang) * 1.15; else if (l1 < l2 * 1.35) ang *= 0.25;
      const ca = Math.cos(ang), sa = Math.sin(ang); let s0 = 0, s2 = 0, s4 = 0, t0 = 0, t2 = 0, t1 = 0, s1 = 0, s3 = 0; 
      for (const r of del) { const g = RG[r], w = g.A; for (const [x, y, q] of [[g.cx, g.cy, w]]) { const dx = x - cx, dy = y - cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; s0 += q; s1 += q * u; s2 += q * u * u; s3 += q * u ** 3; s4 += q * u ** 4; t0 += q * v; t1 += q * u * v; t2 += q * u * u * v; } }
      const uv = del.flatMap((r) => { const g = RG[r]; const vx = g.xx / g.A - g.cx * g.cx, vy = g.yy / g.A - g.cy * g.cy, xy2 = g.xy / g.A - g.cx * g.cy; const sd = Math.sqrt(Math.max(0, vx * ca * ca + 2 * xy2 * ca * sa + vy * sa * sa)), m = (g.cx - cx) * ca + (g.cy - cy) * sa; return [-1.6, -0.8, 0, 0.8, 1.6].map((q) => [m + sd * q, g.A] as const); }).sort((p, q) => p[0] - q[0]); const tot = A * 5; let ak = 0, u0 = uv[0][0], u1 = uv[uv.length - 1][0], f0sat = false; for (const [u, w] of uv) { ak += w; if (!f0sat && ak >= tot * 0.03) { u0 = u; f0sat = true; } if (ak >= tot * 0.97) { u1 = u; break; } } const L = (u1 - u0) * 0.82; const mid = (u0 + u1) / 2;
      let a = 0, b = 0, c = 0; if (del.length > 4) { const D = s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2); if (Math.abs(D) > 1e-6) { c = (t0 * (s2 * s4 - s3 * s3) - s1 * (t1 * s4 - s3 * t2) + s2 * (t1 * s3 - s2 * t2)) / D; b = (s0 * (t1 * s4 - s3 * t2) - t0 * (s1 * s4 - s3 * s2) + s2 * (s1 * t2 - t1 * s2)) / D; a = (s0 * (s2 * t2 - t1 * s3) - s1 * (s1 * t2 - t1 * s2) + t0 * (s1 * s3 - s2 * s2)) / D; } const mx = 0.55 / Math.max(L, 1); a = Math.max(-mx, Math.min(mx, a)) * 0.8; b = Math.max(-0.25, Math.min(0.25, b)); }
      const tekst = navn(land).toUpperCase(), gl = [...tekst].map((q) => this.glyph(q)); const tw = gl.reduce((q, g) => q + g.width - 16, 0); if (!tw) continue;
      let h = Math.min(Math.sqrt(l2) * 1.75, (L / tw) * 72 * 0.92); h = Math.max(h, Math.min(5, L / tw * 90)); const sk = h / 72; const luft = Math.min(h * 1.1, Math.max(0, (L - tw * sk) / Math.max(1, gl.length - 1)));
      const co: any = new Container(); let u = mid - (tw * sk + luft * (gl.length - 1)) / 2; const f0 = a * mid * mid + b * mid + c;
      for (const g of gl) { const w = (g.width - 16) * sk, m = u + w / 2, v = a * m * m + b * m + c, r = Math.atan(2 * a * m + b); const sp = new Sprite(g); sp.anchor.set(0.5); sp.scale.set(sk); const du = m - mid, dv = v - f0; sp.position.set(du * ca - dv * sa, du * sa + dv * ca); sp.rotation = ang + r; co.addChild(sp); u += w + luft; }
      co.wx = cx + mid * ca - f0 * sa; co.wy = cy + mid * sa + f0 * ca; co.wl = L; this.navne.addChild(co); this.navnData.push({ c: co, h });
    }
    this.beskidt = true;
  }
  private lavByer() { REG.forEach((r) => r.byer.forEach((b, k) => { const hs = b[4] || b[3] > 5000; if (k && b[3] < 900) return; const t = new Text({ text: (b[4] ? '★ ' : '• ') + b[0], style: { fontFamily: 'IBM Plex Sans', fontSize: b[4] ? 12 : 11, fill: b[4] ? 0xf3e3b0 : 0xe2e2dc, stroke: { color: 0x101418, width: 3 } }, resolution: this.lav ? 1 : 2 }); t.visible = false; this.byer.addChild(t); this.byT.push({ t, x: b[1], y: b[2], niv: hs ? 1.5 : b[3] > 1500 ? 2.3 : 3.2 }); })); }
  // ---- enheder
  sætEnheder(l: EnhedVis[]) { this.enhListe = l; this.beskidt = true; }
  private pulje: { c: Container; g: Graphics; t: Text; nøgle: string }[] = [];
  private tegnEnheder() {
    const s = this.app.screen; this.enhBoks = []; let n = 0; const z = this.z; const stak = new Map<number, number>();
    const brug = z < 0.75 ? this.saml() : this.enhListe;
    for (const e of brug) {
      const r = REG[e.reg]; const bx = e.x ?? r.x, by = e.y ?? r.y; const x = this.pakX(bx), y0 = this.pakY(by); if (x < -40 || x > s.width + 40 || y0 < -40 || y0 > s.height + 60) continue;
      const nr = stak.get(e.reg) || 0; stak.set(e.reg, nr + 1); const y = y0 + nr * 22; let p = this.pulje[n];
      if (!p) { const c = new Container(), g = new Graphics(), t = new Text({ text: '', style: { fontFamily: 'Saira Condensed', fontSize: 14, fontWeight: '700', fill: 0xffffff }, resolution: this.lav ? 1 : 2 }); t.x = 5; t.y = -9; c.addChild(g, t); this.enheder.addChild(c); p = { c, g, t, nøgle: '' }; this.pulje.push(p); } n++;
      const nø = `${e.farve}|${e.n}|${Math.round(e.org * 8)}|${e.type}|${e.valgt}|${e.fjende}|${e.kamp ? Math.sign(e.kamp) : 0}`;
      if (nø !== p.nøgle) { p.nøgle = nø; const g = p.g.clear(); const f = parseInt(e.farve.slice(1), 16); g.roundRect(-23, -10, 46, 20, 2).fill({ color: 0x14181b, alpha: 0.94 }).stroke({ color: e.valgt ? 0xffd67a : e.fjende ? 0xd8503c : 0xb9b39f, width: e.valgt ? 2.2 : 1 }); g.rect(-21, -8, 22, 14).fill(f); const k = 0xf3efe2;
        g.rect(-19, -6, 18, 10).stroke({ color: k, width: 1.1 }); if (e.type === 'panser') g.ellipse(-10, -1, 6, 3).stroke({ color: k, width: 1.2 }); else if (e.type === 'hav') g.moveTo(-17, -1).lineTo(-3, -1).lineTo(-6, 3).lineTo(-14, 3).closePath().fill(k); else { g.moveTo(-19, -6).lineTo(-1, 4).moveTo(-1, -6).lineTo(-19, 4).stroke({ color: k, width: 1 }); if (e.type === 'motor') g.circle(-14, 6, 1.4).circle(-6, 6, 1.4).fill(k); }
        g.rect(-21, 7, 42, 2).fill(0x000000).rect(-21, 7, 42 * e.org, 2).fill(e.org > 0.5 ? 0x7fc26a : e.org > 0.25 ? 0xe0b04a : 0xd8503c); if (e.kamp) g.circle(23, -10, 5).fill(e.kamp > 0 ? 0x7fc26a : 0xd8503c).stroke({ color: 0x101010, width: 1 }); p.t.text = String(e.n); }
      p.c.visible = true; p.c.x = Math.round(x); p.c.y = Math.round(y); this.enhBoks.push({ x: x - 23, y: y - 10, w: 46, h: 20, e });
    }
    for (; n < this.pulje.length; n++) this.pulje[n].c.visible = false;
  }
  private saml(): EnhedVis[] { // slår nabostakke sammen når man er langt ude
    const c = 46 / this.z, m = new Map<string, EnhedVis>(); for (const e of this.enhListe) { const r = REG[e.reg], x = e.x ?? r.x, y = e.y ?? r.y, k = e.land + Math.floor(x / c) + ',' + Math.floor(y / (c * 0.6)) + (e.type === 'hav' ? 'h' : ''); const o = m.get(k); if (!o) m.set(k, { ...e, ids: [...e.ids] }); else { o.org = (o.org * o.n + e.org * e.n) / (o.n + e.n); o.n += e.n; o.ids.push(...e.ids); o.valgt ||= e.valgt; o.kamp ||= e.kamp; } } return [...m.values()]; }
  // ---- pile og mærker
  private pileListe: PilVis[] = [];
  sætPile(p: PilVis[]) { this.pileListe = p; this.beskidt = true; }
  private tegnPile() { const g = this.pile.clear(); for (const p of this.pileListe) this.linje(g, p); }
  private linje(g: Graphics, p: PilVis) {
    if (p.fra.length < 1) return; const q = p.fra.map(([x, y]) => [this.pakX(x), this.pakY(y)]); const w = p.bred || 4; if (q.every((a) => a[0] < -300 || a[0] > this.app.screen.width + 300)) return; for (let i = 1; i < q.length; i++) if (Math.abs(q[i][0] - q[i - 1][0]) > BREDDE * this.z * 0.45) return;
    if (p.stiplet) { for (let i = 1; i < q.length; i++) { const [ax, ay] = q[i - 1], [bx, by] = q[i], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.floor(l / 9)); for (let k = 0; k < n; k += 2) g.moveTo(ax + (bx - ax) * k / n, ay + (by - ay) * k / n).lineTo(ax + (bx - ax) * Math.min(1, (k + 1) / n), ay + (by - ay) * Math.min(1, (k + 1) / n)); } g.stroke({ color: p.farve, width: w, alpha: 0.9 }); }
    else for (const [ww, al, col] of [[w + 3, 0.55, 0x0c0f12], [w, 0.95, p.farve]] as const) { g.moveTo(q[0][0], q[0][1]); if (q.length === 1) g.lineTo(q[0][0] + 1, q[0][1]); for (let i = 1; i < q.length; i++) g.lineTo(q[i][0], q[i][1]); g.stroke({ color: col, width: ww, alpha: al, cap: 'round', join: 'round' }); }
    if (p.pil && q.length > 1) { const [bx, by] = q[q.length - 1], [ax, ay] = q[q.length - 2], a = Math.atan2(by - ay, bx - ax), s = w * 2.6 + 4; g.poly([bx + Math.cos(a) * s, by + Math.sin(a) * s, bx + Math.cos(a + 2.4) * s, by + Math.sin(a + 2.4) * s, bx + Math.cos(a - 2.4) * s, by + Math.sin(a - 2.4) * s]).fill(p.farve).stroke({ color: 0x0c0f12, width: 1.5 }); }
  }
  sætMærker(m: Mærke[]) { this.mærkeListe = m; this.mærker.removeChildren().forEach((c) => c.destroy({ children: true })); for (const k of m) { const c = new Container(), g = new Graphics(), t = new Text({ text: k.t, style: { fontFamily: 'Saira Condensed', fontSize: 13, fontWeight: '600', fill: 0xf0eada, align: 'center' }, resolution: this.lav ? 1 : 2 }); t.anchor.set(0.5); const w = t.width + 14; g.roundRect(-w / 2, -t.height / 2 - 3, w, t.height + 6, 3).fill({ color: 0x14181b, alpha: 0.88 }).stroke({ color: parseInt(k.farve.slice(1), 16), width: 1.4 }); (c as any).w2 = w / 2; c.addChild(g, t); this.mærker.addChild(c); } this.beskidt = true; }
  private tegnMærker() { this.mærkeListe.forEach((m, i) => { const c = this.mærker.children[i]; c.x = this.pakX(m.x); c.y = this.pakY(m.y); c.visible = c.x > -99 && c.x < this.app.screen.width + 99; }); }
  tegnStreg(pts: { x: number; y: number }[], farve: number, pil: boolean) { this.tegning.clear(); if (pts.length > 1) this.linje(this.tegning, { fra: pts.map((p) => [p.x, p.y]), farve, bred: 5, pil }); this.beskidt = true; }
  // ---- mus, plade og tastatur
  private taster = new Set<string>();
  private tast(dt: number) { const t = this.taster; if (!t.size) return; const v = (dt * 0.9) / this.z; let b = false; if (t.has('ArrowLeft') || t.has('a')) { this.cx -= v; b = true; } if (t.has('ArrowRight') || t.has('d')) { this.cx += v; b = true; } if (t.has('ArrowUp') || t.has('w')) { this.cy -= v; b = true; } if (t.has('ArrowDown') || t.has('s')) { this.cy += v; b = true; } if (b) { this.mål = null; this.beskidt = true; } }
  private input(el: HTMLElement) {
    const cv = this.app.canvas; let ned: { x: number; y: number; cx: number; cy: number; flyt: boolean; knap: number } | null = null; let spor: number[] = [], pts: { x: number; y: number }[] = [];
    const pos = (e: PointerEvent | WheelEvent) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
    const reg = (w: { x: number; y: number }) => { let x = w.x; while (x > BREDDE / 2) x -= BREDDE; while (x < -BREDDE / 2) x += BREDDE; return regionVed(x, w.y); };
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => { (document.activeElement as HTMLElement)?.blur?.(); const [x, y] = pos(e); cv.setPointerCapture(e.pointerId); ned = { x, y, cx: this.cx, cy: this.cy, flyt: false, knap: e.button }; this.mål = null; if (this.tegner && e.button === 0) { const w = this.tilVerden(x, y), r = reg(w); spor = r >= 0 ? [r] : []; pts = [w]; } });
    cv.addEventListener('pointermove', (e) => { const [x, y] = pos(e), w = this.tilVerden(x, y);
      if (ned) { if (Math.hypot(x - ned.x, y - ned.y) > 5) ned.flyt = true; if (this.tegner && ned.knap === 0) { const r = reg(w); if (r >= 0 && spor[spor.length - 1] !== r && !spor.includes(r)) spor.push(r); pts.push(w); if (pts.length > 400) pts = pts.filter((_, i) => i % 2 === 0); this.streg?.(spor, false, pts); } else if (ned.flyt && ned.knap !== 2) { this.cx = ned.cx - (x - ned.x) / this.z; this.cy = ned.cy - (y - ned.y) / this.z; this.beskidt = true; } return; }
      const r = reg(w); if (r !== this.hv) { this.hv = r; if (!this.lav) this.mark(); } this.svæv(r, e, w); });
    cv.addEventListener('pointerleave', (e) => { this.hv = -1; this.svæv(-1, e, { x: 0, y: 0 }); });
    cv.addEventListener('pointerup', (e) => { const d = ned; ned = null; if (!d) return; const [x, y] = pos(e), w = this.tilVerden(x, y); if (this.tegner && d.knap === 0) { this.streg?.(spor, true, pts); return; } if (d.flyt && d.knap !== 2) return; const r = reg(w);
      if (d.knap === 2 || e.ctrlKey && d.knap === 0) return this.højre(r, e, w);
      for (let i = 0; i < this.mærkeListe.length; i++) { const c = this.mærker.children[i] as any, m = this.mærkeListe[i]; if (m.id && c.visible && Math.abs(c.x - x) < c.w2 && Math.abs(c.y - y) < 12) return this.mærkeKlik(m.id); }
      for (let i = this.enhBoks.length - 1; i >= 0; i--) { const b = this.enhBoks[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return this.enhedKlik(b.e, e); } this.klik(r, e, w); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.mål = null; const [x, y] = pos(e), w = this.tilVerden(x, y); const f = Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0042)); this.z = Math.min(7, Math.max(this.minZ(), this.z * f)); this.cx = w.x - (x - this.app.screen.width / 2) / this.z; this.cy = w.y - (y - this.app.screen.height / 2) / this.z; this.beskidt = true; }, { passive: false });
    const skriver = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
    window.addEventListener('keydown', (e: KeyboardEvent) => { if (!skriver() && !e.ctrlKey && !e.metaKey) this.taster.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); }); window.addEventListener('keyup', (e: KeyboardEvent) => this.taster.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => this.taster.clear());
    void el; void Rectangle;
  }
  sætLav(l: boolean) { this.lav = l; this.glød.forEach((g) => (g.visible = !l)); this.app.renderer.resolution = l ? 1 : Math.min(2, devicePixelRatio); this.app.resize(); this.beskidt = true; }
}
