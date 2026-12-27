import regJ from '../../data/kort/regioner.json';
import ejerJ from '../../data/kort/ejere1936.json';
import landeJ from '../../data/lande.json';
import terrJ from '../../data/territorier.json';
import råJ from '../../data/raastoffer.json';
import havJ from '../../data/havzoner.json';
import luftJ from '../../data/luftzoner.json';
import udJ from '../../data/udstyr.json';
import loveJ from '../../data/love.json';
import minJ from '../../data/ministre.json';
import tekJ from '../../data/teknologi.json';
import histJ from '../../data/historie.json';
import begJ from '../../data/begivenheder/index';
import målJ from '../../data/maal/index';
import type { RegionData, LandData, Mods } from './typer';

export const REG = regJ as unknown as RegionData[];
export const EJER = ejerJ as Record<string, string>;
export const LANDE = landeJ as unknown as LandData[];
export const LAND: Record<string, LandData> = Object.fromEntries(LANDE.map((l) => [l.id, l]));
export const TERR = terrJ as Record<string, { bef: number; bnp: number }>;
export const RÅ = råJ as unknown as { start: Record<string, Record<string, number>>; fund: { år: number; region: string; res: string; mængde: number }[] };
export const RES = ['kul', 'jern', 'olie', 'gummi', 'bauxit', 'metal', 'uran'] as const;
export const RESNAVN: Record<string, string> = { kul: 'Kul', jern: 'Jern og stål', olie: 'Olie', gummi: 'Gummi', bauxit: 'Bauxit', metal: 'Sjældne metaller', uran: 'Uran' };
export interface HavZone { id: string; navn: string; lon: number; lat: number; naboer: string[] }
export const HAV = havJ as HavZone[];
export const HAVNABO: number[][] = HAV.map(() => []);
{ const ix = new Map(HAV.map((z, i) => [z.id, i])); HAV.forEach((z, i) => z.naboer.forEach((n) => { const j = ix.get(n)!; if (j === undefined) throw new Error('havzone ' + n); if (!HAVNABO[i].includes(j)) HAVNABO[i].push(j); if (!HAVNABO[j].includes(i)) HAVNABO[j].push(i); })); }
export const LUFT = luftJ as { navn: string; lon: number; lat: number }[];
export const RID: Record<string, number> = Object.fromEntries(REG.map((r, i) => [r.id, i]));
export const rid = (id: string) => { const i = RID[id]; if (i === undefined) throw new Error('ukendt region ' + id); return i; };
export const NABO: number[][] = REG.map((r) => r.nabo.map((n) => n[0]));
export const km = (a: { lon: number; lat: number }, b: { lon: number; lat: number }) => { const r = Math.PI / 180, dl = (a.lon - b.lon) * r, dp = (a.lat - b.lat) * r; const h = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dl / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
export const LUFTAF: number[] = REG.map((r) => { let b = 0, d = 1e9; LUFT.forEach((z, i) => { const k = km(z, r); if (k < d) { d = k; b = i; } }); return b; });
export const LUFTREG: number[][] = LUFT.map((_, i) => REG.map((_, j) => j).filter((j) => LUFTAF[j] === i));
export const KYSTREG: number[][] = HAV.map((_, i) => REG.map((_, j) => j).filter((j) => REG[j].hav.includes(i)));
export const MODREG: Record<string, number[]> = {}; REG.forEach((r, i) => (MODREG[r.mod] ||= []).push(i));

export interface Bat { navn: string; mand: number; udstyr: Record<string, number>; blød: number; hård: number; forsvar: number; gennembrud: number; org: number; bredde: number; fart: number; forsyning: number; hårdhed: number; brændstof?: number; terræn?: Record<string, number>; landgang?: number; luft?: number; kræver?: string }
export interface Udstyr { navn: string; ic: number; res: Record<string, number>; gruppe: string; kræver?: string }
export interface Skib { navn: string; ic: number; res: Record<string, number>; overflade: number; luft: number; asw: number; hp: number; mand: number; forældes?: number }
export const UD = udJ as unknown as { udstyr: Record<string, Udstyr>; skibe: Record<string, Skib>; bataljoner: Record<string, Bat>; støtte: Record<string, { navn: string; mand: number; udstyr: Record<string, number>; mod: Mods; kræver?: string }>; skabeloner: { navn: string; bat: Record<string, number>; støtte: string[]; rolle: string }[] };
export interface LovValg { id: string; navn: string; effekt: Mods; krav?: { krigsstøtte?: number; krig?: boolean }; tekst: string; kun?: string[] }
export const LOVE = loveJ as unknown as Record<string, { navn: string; valg: LovValg[] }>;
export const LOV: Record<string, LovValg> = {}; for (const [k, l] of Object.entries(LOVE)) for (const v of l.valg) LOV[k + ':' + v.id] = v;
export const MIN = minJ as unknown as { poster: Record<string, string>; typer: { id: string; post: string; navn: string; effekt: Mods }[]; personer: Record<string, Record<string, string[]>>; generaler: Record<string, string[]>; fornavne: string[] };
export const MINTYPE = Object.fromEntries(MIN.typer.map((t) => [t.id, t]));
export interface Tek { id: string; navn: string; gren: string; år: number; dage: number; kræver?: string[]; effekt?: Mods; gen?: Record<string, number>; lås?: string[]; tekst?: string }
export const TEK = tekJ as unknown as Tek[];
export const TEKID: Record<string, Tek> = Object.fromEntries(TEK.map((t) => [t.id, t]));
export const HISTORIE = histJ as unknown as { afkolonisering: { land: string; dato: string; herre?: string }[]; fred1945: Record<string, string>; kurs: { fra: string; til: string; land: string; effekt: Mods; navn: string }[]; ddr: string[]; sydvietnam: string[]; ledere: Record<string, [string, string][]>; navne: Record<string, [string, string][]> };
export const BEG = begJ as any[];
export const BEGID: Record<string, any> = Object.fromEntries(BEG.map((b) => [b.id, b]));
export interface Mål { id: string; navn: string; land?: string[]; dage: number; kræver?: string[]; enten?: string[]; udelukker?: string[]; fra?: number; hvis?: any; effekt: any[]; x: number; y: number; gren?: string; tekst?: string; hist?: number }
export const MÅL = målJ as Mål[];
export const MÅLID: Record<string, Mål> = Object.fromEntries(MÅL.map((m) => [m.id, m]));

// tid
const EPOKE = Date.UTC(1936, 0, 1);
export const dagAf = (s: string) => Math.round((Date.parse(s + 'T00:00:00Z') - EPOKE) / 864e5);
export const datoAf = (d: number) => new Date(EPOKE + d * 864e5);
export const årAf = (d: number) => datoAf(d).getUTCFullYear();
export const SLUTDAG = dagAf('2026-12-31');
const MDR = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
export const datoTekst = (d: number) => { const t = datoAf(d); return `${t.getUTCDate()}. ${MDR[t.getUTCMonth()]} ${t.getUTCFullYear()}`; };
export const TERRÆN: Record<string, { navn: string; angreb: number; fart: number; bredde: number }> = {
  slette: { navn: 'Slette', angreb: 0, fart: 1, bredde: 1 }, skov: { navn: 'Skov', angreb: -0.15, fart: 0.8, bredde: 0.9 }, bakker: { navn: 'Bakker', angreb: -0.2, fart: 0.75, bredde: 0.85 }, bjerg: { navn: 'Bjerge', angreb: -0.45, fart: 0.5, bredde: 0.65 },
  ørken: { navn: 'Ørken', angreb: -0.05, fart: 0.8, bredde: 1 }, jungle: { navn: 'Jungle', angreb: -0.35, fart: 0.5, bredde: 0.7 }, tundra: { navn: 'Tundra', angreb: -0.2, fart: 0.6, bredde: 0.8 }, by: { navn: 'Storby', angreb: -0.35, fart: 0.8, bredde: 0.8 }, sump: { navn: 'Sump', angreb: -0.35, fart: 0.5, bredde: 0.7 },
};
export const IDEONAVN: Record<string, string> = { demo: 'Demokrati', komm: 'Kommunisme', fasc: 'Fascisme', auto: 'Autoritært styre' };
export const BYG: Record<string, { navn: string; pris: number; max: number; tekst: string; kræver?: string }> = {
  civ: { navn: 'Civil fabrik', pris: 9000, max: 99, tekst: 'Bygger alt andet og leverer varer til borgerne.' }, mil: { navn: 'Våbenfabrik', pris: 7200, max: 99, tekst: 'Laver udstyr til hær og fly.' }, dok: { navn: 'Skibsværft', pris: 6800, max: 99, tekst: 'Bygger krigsskibe og transportskibe.' },
  infra: { navn: 'Infrastruktur', pris: 3600, max: 10, tekst: 'Veje og jernbaner. Giver forsyning, fart og flere byggepladser.' }, depot: { navn: 'Forsyningsdepot', pris: 5000, max: 3, tekst: 'Knudepunkt der øger forsyningen i området.' }, havn: { navn: 'Havn', pris: 3000, max: 10, tekst: 'Base for flåder og forsyning over havet.' },
  luft: { navn: 'Flyveplads', pris: 1500, max: 10, tekst: '100 fly pr. niveau.' }, fort: { navn: 'Fæstning', pris: 900, max: 10, tekst: 'Hvert niveau svækker angribere med 8 %.' }, aa: { navn: 'Luftforsvar', pris: 1600, max: 8, tekst: 'Beskytter fabrikker mod bombefly.' }, reaktor: { navn: 'Atomreaktor', pris: 26000, max: 5, tekst: 'Leverer materiale til atomvåben og strøm.', kræver: 'reaktor' },
};
