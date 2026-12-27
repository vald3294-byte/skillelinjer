// Bygger kortet ud fra Natural Earth (public domain). Kør: npm run kort
// Lægger rådata i data-raw/ (hentes automatisk hvis de mangler).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { topology } from 'topojson-server';
import { mergeArcs, neighbors as topoNeighbors } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';

const RAW = process.env.NE_DIR || 'data-raw';
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
fs.mkdirSync(RAW, { recursive: true });
const load = (n) => {
  const p = `${RAW}/${n}.geojson`;
  if (!fs.existsSync(p)) execFileSync('curl', ['-sSfo', p, BASE + n + '.geojson']);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};
const S = (s) => new Set(s.split(','));

// --- 1. Oversæt moderne landekoder og fjern småting -----------------------------------------
const REMAP = { SMR:'ITA',VAT:'ITA',LIE:'CHE',AND:'ESP',MCO:'FRA',SDS:'SSD',PSX:'PSE',SOL:'SOM',CYN:'CYP',ESB:'CYP',WSB:'CYP',UMI:null,ALD:'FIN',KAS:'IND',KAB:'KAZ',USG:null,
  JEY:null,GGY:null,IMN:'GBR',MAF:null,SXM:null,BLM:null,PCN:null,HMD:null,ATF:null,IOT:null,NFK:null,SGS:null,FLK:'FLK',NIU:null,CSI:null,PGA:null,CLP:null,MAC:null,ATC:null,ATA:null,IOA:null,SPM:null,SHN:null,
  ATG:'TTO',BRB:'TTO',DMA:'TTO',GRD:'TTO',KNA:'TTO',LCA:'TTO',VCT:'TTO',AIA:null,MSR:null,VGB:null,TCA:null,CYM:null,BMU:null,VIR:'PRI',MHL:'FSM',VUT:'SLB',ABW:'CUW',
  NRU:'KIR',TUV:'KIR',WSM:null,ASM:null,TON:'FJI',COK:null,WLF:null,PLW:'FSM',MDV:'LKA',SYC:'MUS',COM:'MDG',SAH:'ESH',GIB:'GIB',CPV:'CPV',STP:null,TLS:'TLS' };
const DROP_NAMES = S('Jan Mayen,Svalbard,Bouvet Island,Paracel Islands,Bonaire,Saba,St. Eustatius,Isla de Pascua,Lakshadweep,Macquarie Island,Lord Howe Island,Heard Island,UNDOF,Prince Edward Islands,Marion Island');
const EAST_DE = S('Sachsen,Brandenburg,Mecklenburg-Vorpommern,Thüringen,Sachsen-Anhalt');
const POL_DE = S('Lower Silesian,Opole,Lubusz,West Pomeranian,Warmian-Masurian');
const UKR_POL = S("Volyn,Rivne,L'viv,Ivano-Frankivs'k,Ternopil'");

// moderne land -> ejer i 1936 (når det ikke er landet selv)
const OWN = {};
const own = (o, l) => l.split(',').forEach((c) => (OWN[c] = o));
own('SUN','RUS,UKR,BLR,GEO,ARM,AZE,KAZ,UZB,TKM,KGZ,TJK');
own('YUG','SVN,HRV,BIH,SRB,MNE,MKD,KOS'); own('CSK','CZE,SVK'); own('ROU','MDA');
own('JPN','KOR,PRK,TWN,FSM,MNP'); own('IND','PAK,BGD');
own('GBR','MMR,LKA,HKG,SGP,MYS,BRN,ISR,PSE,JOR,KWT,QAT,BHR,ARE,SDN,SSD,GMB,SLE,GHA,NGA,UGA,KEN,TZA,ZMB,ZWE,MWI,BWA,LSO,SWZ,MUS,CYP,MLT,GIB,GUY,BLZ,JAM,TTO,BHS,SLB,FJI,KIR,VUT,FLK,BMU');
own('FRA','LBN,SYR,DZA,TUN,MAR,MRT,SEN,MLI,NER,GIN,CIV,BFA,BEN,TGO,CMR,TCD,CAF,COG,GAB,DJI,MDG,VNM,LAO,KHM,NCL,PYF');
own('ITA','LBY,ERI,SOM'); own('PRT','GNB,CPV,STP,AGO,MOZ,TLS'); own('ESP','GNQ,ESH'); own('BEL','COD,RWA,BDI');
own('NLD','IDN,SUR,CUW'); own('AUS','PNG'); own('NZL','WSM'); own('ZAF','NAM'); own('DNK','GRL,FRO'); own('USA','PRI,GUM');

function split(iso, n, p) { // -> [ejer, undergruppe, moderne]
  const d = OWN[iso] || iso;
  switch (iso) {
    case 'DEU': return n === 'Berlin' ? ['DEU','berlin'] : EAST_DE.has(n) ? ['DEU','ost'] : ['DEU','vest'];
    case 'POL': return POL_DE.has(n) ? ['DEU', n === 'Warmian-Masurian' ? 'ostpr' : 'schl'] : ['POL',''];
    case 'RUS':
      if (n === 'Kaliningrad') return ['DEU','ostpr'];
      if (n === 'Tuva') return ['TUV',''];
      if (n === 'Crimea' || n === 'Sevastopol') return ['SUN','krim','UKR'];
      if (n === 'Chechnya') return ['SUN','tjet'];
      return ['SUN',''];
    case 'UKR':
      if (UKR_POL.has(n)) return ['POL','vest'];
      if (n === 'Transcarpathia') return ['CSK','karp'];
      if (n === 'Chernivtsi') return ['ROU','buk'];
      if (n === "Luhans'k" || n === "Donets'k") return ['SUN','donbas'];
      return ['SUN',''];
    case 'BLR': return n === 'Brest' || n === 'Grodno' ? ['POL','vest'] : ['SUN',''];
    case 'LTU': return n === 'Vilniaus' ? ['POL','viln'] : n === 'Klaipedos' ? ['LTU','memel'] : ['LTU',''];
    case 'HRV': return n === 'Istarska' ? ['ITA','istr'] : ['YUG',''];
    case 'GRC': return n === 'Notio Aigaio' ? ['ITA','dod'] : ['GRC',''];
    case 'CHN':
      if (/^(Liaoning|Jilin|Heilongjiang)$/.test(n)) return ['MAN',''];
      if (n === 'Xizang') return ['TIB',''];
      if (n === 'Shaanxi') return ['PRC',''];
      if (n === 'Xinjiang' || n === 'Hainan') return ['CHN', n];
      return ['CHN',''];
    case 'YEM': return /Adan|Aden|Lah|Abyan|Shabwah|Hadr|Mahrah|Dali|Socotra|Suqutra/i.test(n) ? ['GBR','syd'] : ['YEM',''];
    case 'MAR': return /Tanger|Tangier|T.touan|Hoceima/i.test(n) ? ['ESP','rif'] : ['FRA',''];
    case 'SOM': return p.adm0_a3 === 'SOL' ? ['GBR','brit'] : ['ITA',''];
    case 'CAN': return n === 'Newfoundland and Labrador' ? ['GBR','newf'] : ['CAN',''];
    case 'FRA': return p.longitude < -30 || p.longitude > 20 ? (/Guadeloupe|Mayotte/.test(n) ? null : ['FRA', n]) : /Corse/.test(n) ? ['FRA','kors'] : ['FRA',''];
    case 'NLD': return p.longitude < -30 ? null : ['NLD',''];
    case 'USA': return n === 'Alaska' || n === 'Hawaii' ? ['USA', n] : ['USA',''];
    case 'ESP': return p.latitude < 30 ? ['ESP','kan'] : p.latitude < 36 ? null : /Balear/.test(n) ? ['ESP','bal'] : ['ESP',''];
    case 'PRT': return p.longitude < -20 ? ['PRT','azo'] : p.longitude < -12 ? null : ['PRT',''];
    case 'VNM': return p.latitude > 17.05 ? ['FRA','nord'] : ['FRA','syd'];
    case 'IND': return n === 'Andaman and Nicobar' ? null : /Jammu|Ladakh/.test(n) ? ['IND','kash'] : ['IND',''];
    case 'PAK': return ['IND',''];
    case 'JPN': return n === 'Okinawa' ? ['JPN','oki'] : n === 'Hokkaidō' ? ['JPN','hok'] : ['JPN',''];
    case 'ITA': return /Sardegna/.test(p.region||'') ? ['ITA','sard'] : /Sicily/.test(p.region||'') ? ['ITA','sic'] : ['ITA',''];
    case 'GBR': return /Northern Ireland/.test(p.geonunit||'') ? ['GBR','ni'] : /Scotland/.test(p.geonunit||'') ? ['GBR','sk'] : /Wales/.test(p.geonunit||'') ? ['GBR','wa'] : ['GBR',''];
    case 'TUR': return /Istanbul|Edirne|Tekirdag|Kirklareli|anakkale/.test(n) ? ['TUR','thr'] : ['TUR',''];
    case 'GRE': default: return [d, ''];
  }
}
// hvor mange regioner hver gruppe skal ende med
const N = { 'DEU|vest':8,'DEU|ost':4,'POL|schl':3,'POL|':10,'UKR|':9,'UKR|vest':3,'UKR|donbas':2,'BLR|':3,'BLR|vest':2,'RUS|':36,'FRA|':17,'GBR|':9,'GBR|sk':2,'ITA|':10,'ITA|sic':1,'ESP|':10,'PRT|':2,
 'USA|':27,'CAN|':8,'MEX|':7,'BRA|':11,'ARG|':7,'CHL|':4,'PER|':4,'COL|':4,'VEN|':3,'BOL|':3,'PRY|':2,'CHN|':20,'CHN|MAN':3,'JPN|':9,'IND|':15,'PAK|':4,'BGD|':2,'IDN|':8,'AUS|':7,'NZL|':2,'KAZ|':6,'TUR|':8,'TUR|thr':1,'IRN|':7,'IRQ|':3,'SAU|':4,
 'EGY|':3,'LBY|':4,'DZA|':3,'SDN|':4,'ETH|':5,'COD|':4,'NGA|':4,'AGO|':2,'MOZ|':2,'ZAF|':5,'TZA|':2,'KEN|':2,'MDG|':1,'SWE|':5,'NOR|':5,'FIN|':5,'DNK|':3,'CZE|':3,'SVK|':2,'AUT|':3,'HUN|':3,'ROU|':6,'SRB|':3,'HRV|':2,'BGR|':3,'GRC|':4,'CHE|':2,'NLD|':2,'BEL|':2,'IRL|':2,
 'MMR|':4,'THA|':4,'VNM|nord':2,'VNM|syd':2,'MYS|':3,'PHL|':4,'AFG|':4,'MNG|':4,'KOR|':3,'PRK|':2,'PNG|':1,'UZB|':1,'TKM|':1,'YEM|syd':2,'MLI|':2,'NER|':1,'TCD|':1,'MAR|':2,'SYR|':2,'NAM|':1,'ZMB|':1,'EST|':1,'LVA|':1,'LTU|':1,'CUB|':2,'SOM|':2,'MRT|':1,'OMN|':1,'JOR|':1,'ZWE|':1,'CMR|':1,'SEN|':1,'GIN|':1,'CIV|':1,'MUS|':1,'GRL|':2,'ECU|':1,'NPL|':1 };

const DA = { Munich:'München',Cologne:'Køln',Vienna:'Wien',Prague:'Prag',Warsaw:'Warszawa',Moscow:'Moskva',Rome:'Rom',Milan:'Milano',Turin:'Torino',Naples:'Napoli',Venice:'Venedig',Copenhagen:'København',Athens:'Athen',Lisbon:'Lissabon',Brussels:'Bruxelles',Antwerpen:'Antwerpen',Geneva:'Genève',Kyiv:'Kyiv',Kiev:'Kyiv',Belgrade:'Beograd',Bucharest:'Bukarest',Beijing:'Beijing',Cairo:'Cairo',Alexandria:'Alexandria',Tehran:'Teheran',Baghdad:'Bagdad',Damascus:'Damaskus','The Hague':'Haag','St. Petersburg':'Leningrad',Volgograd:'Stalingrad','Ho Chi Minh City':'Saigon',Istanbul:'Istanbul',Seville:'Sevilla',Tbilisi:'Tbilisi',Yerevan:'Jerevan',Mexico:'Mexico','Mexico City':'Mexico City',Havana:'Havana',Tripoli:'Tripoli',Khartoum:'Khartoum',Singapore:'Singapore',Kaliningrad:'Königsberg','Nizhny Novgorod':'Gorkij',Samara:'Kujbysjev',Yekaterinburg:'Sverdlovsk',Astana:'Akmolinsk',Almaty:'Alma-Ata',Dushanbe:'Stalinabad',Jakarta:'Batavia',Gdansk:'Danzig',Wroclaw:'Breslau',Szczecin:'Stettin',"L'viv":'Lwów',Chongqing:'Chongqing',Mumbai:'Bombay',Kolkata:'Calcutta',Yangon:'Rangoon',Kinshasa:'Léopoldville',Harare:'Salisbury',Maputo:'Lourenço Marques',Ankara:'Ankara',Göteborg:'Göteborg',Helsinki:'Helsinki',Shenyang:'Mukden',Seoul:'Seoul','P\'yongyang':'Pyongyang',Taipei:'Taipei',Dnipropetrovsk:'Dnipro',Donetsk:'Stalino',Chisinau:'Chişinău',Genoa:'Genova',Florence:'Firenze',Tashkent:'Tasjkent',Odessa:'Odesa','Nur-Sultan':'Akmolinsk','Pizen':'Plzeň',Algiers:'Algier',Tangier:'Tanger',Oral:'Uralsk',Bogota:'Bogotá',Bishkek:'Frunze',Ashgabat:'Asjkhabad' };
const NAVN = { 'Sjaælland':'Sjælland',Syddanmark:'Fyn og Sønderjylland',Midtjylland:'Midtjylland',Nordjylland:'Nordjylland',Hovedstaden:'København','Lower Silesian':'Nedre Schlesien','Warmian-Masurian':'Sydlige Østpreussen',Kaliningrad:'Königsberg','West Pomeranian':'Bagpommern',Pomeranian:'Danzig og Pommerellen',Masovian:'Warszawa','Greater Poland':'Poznań','Lesser Poland':'Kraków',Silesian:'Øvre Schlesien',Subcarpathian:'Rzeszów',Podlachian:'Białystok',Lublin:'Lublin','Kuyavian-Pomeranian':'Bydgoszcz',Berlin:'Berlin',Transcarpathia:'Karpato-Ukraine',Chernivtsi:'Bukovina',Klaipedos:'Memel',Vilniaus:'Vilnius',Xizang:'Tibet','Inner Mongol':'Indre Mongoliet',Tuva:'Tuva',Hokkaidō:'Hokkaido',Okinawa:'Okinawa','Notio Aigaio':'Dodekaneserne',Bayern:'Bayern',Crimea:'Krim','Newfoundland and Labrador':'Newfoundland',Istarska:'Istrien' };

// --- 2. Læs geometri -----------------------------------------------------------------------
console.log('læser admin-1 …');
const a1 = load('ne_10m_admin_1_states_provinces');
const feats = [];
for (const f of a1.features) {
  const p = f.properties; let iso = p.adm0_a3; const n = p.name || p.name_en || '?';
  if (!f.geometry || DROP_NAMES.has(n)) continue;
  if (iso in REMAP) iso = REMAP[iso]; if (!iso) continue;
  const s = split(iso, n, p); if (!s) continue;
  const mod = s[2] || iso;
  let key = `${mod}|${s[1]}`; if (iso === 'CHN' && s[0] === 'MAN') key = 'CHN|MAN'; if (s[0] === 'TIB') key = 'CHN|TIB'; if (s[0] === 'PRC') key = 'CHN|PRC'; if (s[0]==='TUV') key='RUS|TUV'; if (s[0]==='IND'&&mod==='PAK') key='PAK|';
  f.properties = { n, mod, owner: s[0], key };
  feats.push(f);
}
const topo = topology({ a: { type: 'FeatureCollection', features: feats } }, 2e5);
const geoms = topo.objects.a.geometries;
const R = 6371, rad = Math.PI / 180;
const T = topo.transform;
const decoded = topo.arcs.map((a) => { let x = 0, y = 0; return a.map((q) => { x += q[0]; y += q[1]; return [x * T.scale[0] + T.translate[0], y * T.scale[1] + T.translate[1]]; }); });
const km = (a, b) => { const dl = (a[0] - b[0]) * rad, dp = (a[1] - b[1]) * rad; const h = Math.sin(dp / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
const arcLen = decoded.map((a) => { let s = 0; for (let i = 1; i < a.length; i++) s += km(a[i - 1], a[i]); return s; });
const polysOf = (g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs);
const ringPts = (r, D = decoded) => { const o = []; for (const i of r) { const a = i < 0 ? D[~i].slice().reverse() : D[i]; for (let k = o.length ? 1 : 0; k < a.length; k++) o.push(a[k]); } return o; };
const ringArea = (pts) => { let s = 0; for (let i = 0, n = pts.length; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; s += (b[0] - a[0]) * rad * (2 + Math.sin(a[1] * rad) + Math.sin(b[1] * rad)); } return Math.abs(s * R * R / 2); };

// --- 3. Byer -------------------------------------------------------------------------------
const pip = (pt, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > pt[1] !== b[1] > pt[1] && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const bbox = (rings) => { let b = [1e9, 1e9, -1e9, -1e9]; for (const r of rings) for (const p of r) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };
console.log('placerer byer …');
const units = geoms.map((g, i) => {
  const polys = polysOf(g).map((p) => p.map((r) => ringPts(r)));
  const rings = polys.flat(); const ar = polys.map((p) => ringArea(p[0]));
  const area = ar.reduce((a, b) => a + b, 0); const big = polys[ar.indexOf(Math.max(...ar))][0];
  let cx = 0, cy = 0, A = 0; for (let k = 0; k < big.length; k++) { const a = big[k], b = big[(k + 1) % big.length]; const w = a[0] * b[1] - b[0] * a[1]; A += w; cx += (a[0] + b[0]) * w; cy += (a[1] + b[1]) * w; }
  const c = Math.abs(A) > 1e-9 ? [cx / (3 * A), cy / (3 * A)] : big[0];
  return { i, g, ...g.properties, rings, bb: bbox(rings), area, c, cities: [], members: [i] };
});
const pp = load('ne_10m_populated_places_simple').features.map((f) => ({ n: f.properties.name, p: f.properties.pop_max, cap: f.properties.adm0cap, pt: f.geometry.coordinates }));
for (const c of pp) {
  let u = units.find((u) => c.pt[0] >= u.bb[0] && c.pt[0] <= u.bb[2] && c.pt[1] >= u.bb[1] && c.pt[1] <= u.bb[3] && pip(c.pt, u.rings));
  if (!u) { let bd = 60; for (const v of units) { if (Math.abs(v.c[1] - c.pt[1]) > 8) continue; for (const r of v.rings) for (let k = 0; k < r.length; k += 3) { const d = km(r[k], c.pt); if (d < bd) { bd = d; u = v; } } } }
  if (u) u.cities.push(c);
}
// --- 4. Terræn -----------------------------------------------------------------------------
console.log('terræn …');
const geo = load('ne_10m_geography_regions_polys').features.filter((f) => /Range|Desert|Plateau|Tundra|Wetlands/.test(f.properties.FEATURECLA)).map((f) => { const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; const rings = ps.flat(); return { k: f.properties.FEATURECLA, rings, bb: bbox(rings) }; });
for (const u of units) {
  const cnt = { m: 0, d: 0, p: 0, w: 0 }; let n = 0;
  for (let k = 0; k < 400 && n < 40; k++) {
    const gx = ((k * 0.754877666) % 1), gy = ((k * 0.569840291) % 1);
    const pt = [u.bb[0] + gx * (u.bb[2] - u.bb[0]), u.bb[1] + gy * (u.bb[3] - u.bb[1])];
    if (!pip(pt, u.rings)) continue; n++;
    const hit = new Set(); for (const g of geo) if (pt[0] >= g.bb[0] && pt[0] <= g.bb[2] && pt[1] >= g.bb[1] && pt[1] <= g.bb[3] && pip(pt, g.rings)) hit.add(g.k);
    if (hit.has('Range/mtn')) cnt.m++; if (hit.has('Desert')) cnt.d++; if (hit.has('Plateau')) cnt.p++; if (hit.has('Wetlands')) cnt.w++;
  }
  n = n || 1; u.t = { m: cnt.m / n, d: cnt.d / n, p: cnt.p / n, w: cnt.w / n };
}
// --- 5. Slå små regioner sammen ------------------------------------------------------------
console.log('samler regioner …');
const nb = topoNeighbors(geoms);
const arcUse = decoded.map(() => []);
geoms.forEach((g, i) => { for (const p of polysOf(g)) for (const r of p) for (const a of r) arcUse[a < 0 ? ~a : a].push(i); });
const shared = new Map(); const sk = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
arcUse.forEach((u, a) => { const s = [...new Set(u)]; if (s.length === 2) shared.set(sk(...s), (shared.get(sk(...s)) || 0) + arcLen[a]); });
const groups = {}; units.forEach((u) => (groups[u.key] ||= []).push(u));
const finals = [];
for (const [key, us] of Object.entries(groups)) {
  const area = us.reduce((s, u) => s + u.area, 0);
  let target = N[key] ?? 1;
  const pop = us.reduce((s, u) => s + u.cities.reduce((q, c) => q + c.p, 0), 0) + 1;
  let cl = us.map((u) => ({ m: [u.i], area: u.area, pop: u.cities.reduce((q, c) => q + c.p, 0), c: u.c }));
  const w = (c) => (c.area < 2600 && area > 20000 ? -1 : 0) + 0.45 * c.area / area + 0.55 * c.pop / pop; // byhuller slås altid sammen med oplandet
  while (cl.length > target) {
    cl.sort((a, b) => w(a) - w(b)); const s = cl.shift(); let best = null, bs = -1e9;
    for (const c of cl) {
      let sh = 0; for (const a of s.m) for (const b of c.m) sh += shared.get(sk(a, b)) || 0;
      const d = km(s.c, c.c) + 1;
      const score = (sh > 0 ? 2 + sh / Math.sqrt(s.area + 1) : 0) - Math.max(0, w(c)) * target * 0.9 - d / Math.sqrt(area) * 1.2;
      if (score > bs) { bs = score; best = c; }
    }
    best.c = [(best.c[0] * best.area + s.c[0] * s.area) / (best.area + s.area), (best.c[1] * best.area + s.c[1] * s.area) / (best.area + s.area)];
    best.m.push(...s.m); best.area += s.area; best.pop += s.pop;
  }
  for (const c of cl) finals.push({ key, ...c });
}
console.log('regioner:', finals.length);

// --- 6. Saml geometri, forenkl, naboer ------------------------------------------------------
const pres = presimplify(topo, (t) => { const [a, b, c] = t; const k = Math.cos(b[1] * rad); return Math.abs((a[0] - c[0]) * (b[1] - a[1]) - (a[0] - b[0]) * (c[1] - a[1])) * 0.5 * k; });
const MINW = +process.env.MINW || 0.006;
const simp = simplify(pres, MINW);
const SD = simp.arcs;
const slug = (s) => s.replace(/ø/gi,'O').replace(/ł/gi,'L').replace(/æ/gi,'AE').replace(/å/gi,'AA').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 18);
const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * rad)) / rad;
const PX = 20; // enheder pr. grad
const proj = (p) => [Math.round(p[0] * PX), Math.round(-miller(Math.max(-58, Math.min(83.6, p[1]))) * PX)];
const usedArcs = new Map(); const outArcs = [];
const arcId = (a) => { const k = a < 0 ? ~a : a; if (!usedArcs.has(k)) { usedArcs.set(k, outArcs.length); outArcs.push(SD[k].map(proj)); } const i = usedArcs.get(k); return a < 0 ? ~i : i; };
const used = new Set(); const regs = []; const geomOut = [];
const arcRegs = [];
finals.forEach((f, fi) => {
  const us = f.m.map((i) => units[i]);
  const merged = mergeArcs(topo, f.m.map((i) => geoms[i]));
  let polys = merged.arcs.map((p) => ({ p, a: ringArea(ringPts(p[0])) })).sort((a, b) => b.a - a.a);
  polys = polys.filter((q, i) => i === 0 || q.a > 350 || (q.a > 60 && f.area < 20000 && i < 8));
  const cities = us.flatMap((u) => u.cities).sort((a, b) => b.p - a.p);
  const main = [...us].sort((a, b) => b.area * 0 + b.cities.reduce((s, c) => s + c.p, 0) - a.area * 0 - a.cities.reduce((s, c) => s + c.p, 0))[0];
  const cn = cities[0] && (DA[cities[0].n] || cities[0].n);
  let navn = us.length === 1 && !/^(Moskva)/.test(us[0].n) ? NAVN[us[0].n] || us[0].n : cn || NAVN[main.n] || main.n;
  let id = f.key.split('|')[0] + '_' + slug(navn); while (used.has(id)) id += '2'; used.add(id);
  const t = { m: 0, d: 0, p: 0, w: 0 }; for (const u of us) for (const k in t) t[k] += u.t[k] * u.area / f.area;
  // labelpunkt: bedste punkt inde i største polygon
  const big = polys[0].p.map((r) => ringPts(r)); const bb = bbox(big); let lp = null, bd = -1;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) { const pt = [bb[0] + (i + .5) / 26 * (bb[2] - bb[0]), bb[1] + (j + .5) / 26 * (bb[3] - bb[1])]; if (!pip(pt, big)) continue; let d = 1e9; for (const r of big) for (let k = 0; k < r.length; k += 2) { const dx = (r[k][0] - pt[0]) * Math.cos(pt[1] * rad), dy = r[k][1] - pt[1]; d = Math.min(d, dx * dx + dy * dy); } if (d > bd) { bd = d; lp = pt; } }
  lp ||= us[0].c;
  polys.forEach((q) => q.p.forEach((r) => r.forEach((a) => { const k = a < 0 ? ~a : a; (arcRegs[k] ||= new Set()).add(fi); })));
  geomOut.push(polys.map((q) => q.p.map((r) => r.map(arcId))));
  regs.push({ id, navn, mod: us[0].mod, owner: us[0].owner, area: Math.round(f.area), lp, t, cities: cities.slice(0, 5), popw: f.pop, pts: polys.flatMap((q) => ringPts(q.p[0]).filter((_, i) => i % 4 === 0)) , nb: new Map(), zones: {}, coast: 0 });
});
// floder
const rivers = load('ne_50m_rivers_lake_centerlines').features.filter((f) => f.geometry && f.properties.scalerank <= 6);
const rl = rivers.flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).map((c) => ({ c, s: f.properties.scalerank })));
const grid = new Map(); for (const { c } of rl) for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i]; const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.05); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; grid.set(Math.floor(x * 8) + ',' + Math.floor(y * 8), 1); } }
const nearRiver = (p) => { const x = Math.floor(p[0] * 8), y = Math.floor(p[1] * 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (grid.has(x + i + ',' + (y + j))) return true; return false; };
const zones = JSON.parse(fs.readFileSync('data/havzoner.json', 'utf8'));
const LANDLOCKED_ZONES = { kaspiske: S('RUS,KAZ,TKM,IRN,AZE') };
arcRegs.forEach((set, k) => {
  if (!set) return; const a = [...set], pts = decoded[k];
  if (a.length === 2) { const [i, j] = a; let rv = 0; pts.forEach((p) => (rv += nearRiver(p) ? 1 : 0)); const e = regs[i].nb.get(j) || { l: 0, r: 0, n: 0 }; e.l += arcLen[k]; e.r += rv; e.n += pts.length; regs[i].nb.set(j, e); regs[j].nb.set(i, e); }
  else { const r = regs[a[0]]; r.coast += arcLen[k]; for (let i = 0; i < pts.length; i += 6) { let bz = null, bd = 1e9; for (const z of zones) { if (z.id === 'kaspiske' && !LANDLOCKED_ZONES.kaspiske.has(r.mod)) continue; const d = km([z.lon, z.lat], pts[i]); if (d < bd) { bd = d; bz = z.id; } } if (bz === 'kaspiske' && pts[i][0] < 46.2) continue; r.zones[bz] = (r.zones[bz] || 0) + 1; } }
});
// indlandskyster (søer) og fejl
const NOSEA = S('BLR,CZE,SVK,AUT,HUN,CHE,LUX,MKD,KOS,ARM,KGZ,TJK,UZB,MNG,NPL,BTN,AFG,LAO,PRY,BOL,TCD,CAF,NER,MLI,BFA,UGA,RWA,BDI,ZMB,ZWE,MWI,BWA,LSO,SWZ,ETH,SSD,MDA,SRB');
for (const r of regs) {
  if (NOSEA.has(r.mod) || r.owner === 'TUV' || r.owner === 'TIB' || (r.coast < 12 && r.mod !== 'GIB') || /^RUS_(KAZAN|ULYAN|RYAZAN|YAROS|TVER|SAMARA|NIZH|PERM|UFA|SYKT|KRASNOYARSK)/.test(r.id)) { r.hav = []; continue; }
  const tot = Object.values(r.zones).reduce((a, b) => a + b, 0); r.hav = Object.entries(r.zones).filter(([, n]) => n / tot > 0.16).sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0]);
}
// stræder: samme moderne land, eller håndlavede
const comp = regs.map((_, i) => i); const find = (i) => (comp[i] === i ? i : (comp[i] = find(comp[i])));
regs.forEach((r, i) => r.nb.forEach((_, j) => (comp[find(i)] = find(j))));
const link = [];
for (let pass = 0; pass < 3; pass++) for (let i = 0; i < regs.length; i++) { let best = null, bd = 170; for (let j = 0; j < regs.length; j++) { if (i === j || regs[i].mod !== regs[j].mod || find(i) === find(j)) continue; let d = 1e9; for (const p of regs[i].pts) for (const q of regs[j].pts) if (Math.abs(p[1] - q[1]) < 2) d = Math.min(d, km(p, q)); if (d < bd) { bd = d; best = j; } } if (best !== null) { link.push([i, best]); comp[find(i)] = find(best); } }
const fx=(a)=>regs.findIndex((r)=>r.id.startsWith(a)); for (const [a,b] of [['SGP_','MYS_'],['LKA_','IND_CHENNAI'],['BHR_','SAU_ASH']]) { const i=fx(a),j=fx(b); if (i>=0&&j>=0) link.push([i,j]); }
for (const [i, j] of link) { regs[i].nb.set(j, { strait: 1 }); regs[j].nb.set(i, { strait: 1 }); console.log('stræde', regs[i].id, regs[j].id); }

// --- 7. Terrænklasse, befolkningsvægt, skriv ------------------------------------------------
const JUNGLE = S('COD,COG,GAB,CMR,GNQ,LBR,SLE,CIV,GHA,NGA,PNG,IDN,MYS,BRN,SGP,PHL,VNM,LAO,KHM,MMR,THA,GUY,SUR,PAN,CRI,NIC,HND,GTM,BLZ,SLB,VUT,LKA,ECU');
const FOREST = S('SWE,FIN,NOR,EST,LVA,LTU,BLR,CAN,RUS,DEU,AUT,CZE,SVK,SVN,ROU');
const SLUT = JSON.parse(fs.readFileSync('data/kort/navne.json','utf8'));
for (const r of regs) { if (SLUT[r.id]) r.navn = SLUT[r.id]; if (/^GBR_(SOUTHEND|WESTMINSTER|LONDON|BRENT)/.test(r.id)) r.hav = ['nordsoen','kanalen']; }
const regioner = regs.map((r) => {
  const lat = r.lp[1], lon = r.lp[0]; let t = 'slette';
  const urb = r.popw > 3.5e6 && r.area < 16000;
  if (urb) t = 'by'; else if (r.t.m > 0.5) t = 'bjerg'; else if ((r.t.d > 0.5 && !/^(ISR|BRA|PAK|UKR)$/.test(r.mod)) || /^(EGY|LBY|SAU|ESH|MRT|XXX|OMN|ARE|QAT|KWT)$/.test(r.mod)) t = 'ørken'; else if (lat > 66) t = 'tundra'; else if (r.t.m > 0.2 || r.t.p > 0.7) t = 'bakker';
  else if (JUNGLE.has(r.mod) || (r.mod === 'BRA' && lat > -12 && lon < -50) || (['COL','VEN','PER'].includes(r.mod) && lon > -74)) t = 'jungle'; else if (/^(BLR_BREST|BLR_GOMEL|UKR_RIVNE|UKR_VOLYN)/.test(r.id)) t = 'sump'; else if (FOREST.has(r.mod) && (lat > 53 || r.mod === 'DEU' && r.t.p > .3)) t = 'skov';
  const hab = (t === 'ørken' ? 0.08 : t === 'tundra' ? 0.03 : t === 'jungle' ? 0.4 : t === 'bjerg' ? 0.4 : 1) * (lat > 58 ? 0.2 : 1);
  return { id: r.id, navn: r.navn, mod: r.mod, areal: r.area, terræn: t, x: proj(r.lp)[0], y: proj(r.lp)[1], lat: +lat.toFixed(1), lon: +lon.toFixed(1), bv: +(r.popw + r.area * hab * 40).toFixed(0), byer: r.cities.filter((c, i) => i < 1 || c.p > 600000).slice(0, 3).map((c) => [DA[c.n] || c.n, ...proj(c.pt), Math.round(c.p / 1000), c.cap ? 1 : 0]),
    nabo: [...r.nb].filter(([, e]) => e.strait || e.l > 8).map(([j, e]) => [j, Math.round(km(r.lp, regs[j].lp)), e.strait ? 2 : e.r / e.n > 0.45 ? 1 : 0]), hav: r.hav.map((h) => zones.findIndex((z) => z.id === h)) };
});
fs.writeFileSync('data/kort/regioner.json', '[\n' + regioner.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
fs.writeFileSync('data/kort/ejere1936.json', '{\n' + regs.map((r) => `${JSON.stringify(r.id)}:${JSON.stringify(r.owner)}`).join(',\n') + '\n}\n');
const enc = (a) => { const o = []; let px = 0, py = 0; for (const p of a) { o.push(p[0] - px, p[1] - py); px = p[0]; py = p[1]; } return o; };
const dedup = (a) => a.filter((p, i) => i === 0 || i === a.length - 1 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
const simpLine = (c, tol) => { const o = [c[0]]; for (const p of c) { const q = o[o.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > tol) o.push(p); } o.push(c[c.length - 1]); return o; };
const lakes = load('ne_50m_lakes').features.filter((f) => f.properties.scalerank <= 3).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => enc(simpLine(p[0], 0.12).map(proj)))).filter((a) => a.length > 10);
const flod = rl.filter((r) => r.s <= 5 && r.c.length > 3).map((r) => enc(simpLine(r.c, 0.15).map(proj)));
const arcs = outArcs.map(dedup);
fs.writeFileSync('data/kort/geometri.json', JSON.stringify({ px: PX, arcs: arcs.map(enc), regioner: geomOut, soeer: lakes, floder: flod }));
console.log('punkter', arcs.reduce((s, a) => s + a.length, 0), 'kB', Math.round(fs.statSync('data/kort/geometri.json').size / 1024));
const iso = regs.filter((r) => !r.nb.size).map((r) => r.id); console.log('uden naboer', iso.join(' '));
const per = {}; regs.forEach((r) => (per[r.owner] = (per[r.owner] || 0) + 1)); console.log(Object.entries(per).sort((a, b) => b[1] - a[1]).map((e) => e.join(':')).join(' '));
