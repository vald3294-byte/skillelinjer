export type Ideologi = 'demo' | 'komm' | 'fasc' | 'auto';
export type Mods = Record<string, number>;
export type Linje = [string, number];

export interface RegionData { id: string; navn: string; mod: string; areal: number; terræn: string; x: number; y: number; lat: number; lon: number; bv: number; byer: [string, number, number, number, number][]; nabo: [number, number, number][]; hav: number[] }
export interface LandData { senere?: { når: 'fri' | 'ikke-fasc' | 'ikke-komm' | 'komm'; flag: string; navn?: string; leder?: string; form?: string }; id: string; navn: string; farve: string; flag: string; ideologi: Ideologi; leder: string; form: string; stabilitet: number; krigsstøtte: number; hovedstad: string; start1936?: boolean; fabrikker?: number[]; divisioner?: number; flåde?: Record<string, number>; fly?: Record<string, number>; støtter?: Record<string, number>; stormagt?: boolean; slots?: number; valgår?: number; fløj?: 'v' | 'h'; herre?: string; neutral?: boolean }

export interface Region {
  ejer: string; ctrl: string; pop: number; dev: number;
  civ: number; mil: number; dok: number; infra: number; fort: number; luft: number; havn: number; aa: number; depot: number; reaktor: number;
  skade: number; modstand: number; stråling: number; res: Record<string, number>; kerne: string[];
}
export interface ByggeOrdre { id: number; type: string; reg: number; frem: number; pris: number }
export interface Linjeprod { id: number; type: string; fab: number; eff: number; frem: number }
export interface Skabelon { id: number; navn: string; bat: Record<string, number>; støtte: string[]; rolle: string }
export interface Ånd { id: string; navn: string; effekt: Mods; til?: number }
export interface Land {
  id: string; navn: string; farve: string; findes: boolean; ideologi: Ideologi; fløj: 'v' | 'h'; leder: string; form: string; hovedstad: number;
  støtter: Record<string, number>; stab: number; krigs: number; pk: number; kasse: number; bnp: number; bnpStart: number; mand: number; mandBrugt: number; tab: number; civTab: number;
  love: Record<string, string>; ministre: Record<string, { type: string; navn: string } | undefined>; ånder: Ånd[]; flag: Record<string, number>;
  lager: Record<string, number>; kval: Record<string, number>; råv: Record<string, number>; råvIn: Record<string, number>; råvUd: Record<string, number>;
  bygger: ByggeOrdre[]; prod: Linjeprod[]; skabeloner: Skabelon[]; træner: { id: number; tpl: number; dage: number }[];
  tek: Record<string, 1>; forsker: ({ id: string; frem: number } | null)[]; mål: Record<string, 1>; aktivtMål: { id: string; frem: number } | null;
  konvoj: number; valgårstal: number; herre: string | null; blok: number | null; kapituleret: boolean; eksil: boolean; atom: number; atomProg: number; rum: Record<string, number>; rumProg: { id: string; frem: number } | null;
  spioner: Record<string, number>; spionOp: { mål: string; type: string; dage: number } | null; cyber: number;
  hist: { år: number; bnp: number; pop: number; mil: number; stab: number; lev: number }[]; tidslinje: { d: number; t: string; k: string }[];
  indtægt: number; udgift: number; svigt: Record<string, number>; ai: Record<string, number>; stormagt: boolean; startPop: number; kravTæller: number; krigstræt: number; lev: number; sidstValg: string; fuldKap: number;
}
export interface Division { id: number; c: string; tpl: number; reg: number; org: number; str: number; xp: number; hær: number; til: number; frem: number; angriber: number; navn: string; hav?: { til: number; dage: number; zoner: number[]; angreb: boolean }; mål: number; ind: number; fs: number; afs?: boolean; manuel?: number }
export interface Hær { id: number; c: string; navn: string; general: string; dygtighed: number; træk: string; div: number[]; ordre: Ordre; plan: number; udfør: boolean; stil: 'forsigtig' | 'normal' | 'hård'; xp: number }
export interface Ordre { type: 'ingen' | 'front' | 'garnison' | 'landgang'; front: number[]; mod?: string; mål: number[]; område?: number[]; fra?: number; dage?: number }
export interface Flåde { id: number; c: string; navn: string; base: number; mission: string; zoner: number[]; skibe: Record<string, number>; kval: number; org: number; i: number }
export interface Eskadre { id: number; c: string; type: string; n: number; kval: number; zone: number; mission: string; mål: number }
export interface Krig { id: number; navn: string; start: number; a: string[]; d: string[]; mål: Record<string, Krigsmål>; tab: Record<string, number>; score: Record<string, number>; sidst: number; begr?: { slut: number; type: string }; slut?: boolean }
export interface Krigsmål { type: 'erobr' | 'marionet' | 'regime' | 'annekter' | 'forsvar'; mål?: string; reg?: number[] }
export interface Blok { id: number; navn: string; leder: string; medl: string[]; ideologi: Ideologi }
export interface Handel { id: number; fra: string; til: string; res: string; n: number; sø: boolean; spiller?: boolean }
export interface Relation { v: number; grunde: { t: string; v: number; h: number }[]; pagt?: number; sanktion?: boolean; garanti?: boolean; adgang?: boolean; krav?: { dage: number; klar: boolean } }
export interface AktivBegivenhed { id: string; land: string; dag: number; frist: number; data?: Record<string, any> }
export interface Nyhed { d: number; t: string; k: string; land?: string; reg?: number; vigtig?: number }
export interface FredsForslag { krig: number; vindere: string[]; tabere: string[]; point: Record<string, number>; dag: number }
export interface Verden {
  v: number; seed: number; rng: number; dag: number; tilfældig: boolean; spiller: string; historisk: boolean; svær: number;
  R: Region[]; L: Record<string, Land>; D: Division[]; H: Hær[]; F: Flåde[]; W: Eskadre[]; krige: Krig[]; blokke: Blok[]; handler: Handel[];
  rel: Record<string, Relation>; spænding: number; spændLog: { d: number; t: string; v: number }[]; id: number; pris: Record<string, number>;
  flag: Record<string, number>; begivenheder: AktivBegivenhed[]; affyret: Record<string, number>; nyheder: Nyhed[]; stop: string[];
  atomBrugt: number; klima: number; atomvinter: number; fn: { grundlagt: boolean; sag: any; historik: any[] }; rumFørst: Record<string, { land: string; dag: number }>; planlagt: { id: string; land: string; dag: number }[];
  start: string[]; slut: boolean; fred: FredsForslag | null; tabt: boolean; overlagte: number;
}
