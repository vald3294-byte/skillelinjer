# Skillelinjer 1936–2026

Et strategispil i browseren. Vælg et af 76 lande i 1936, og før det gennem verdenskrig, kold krig og globalisering til 31. december 2026.

## Start på egen computer

```bash
npm install
```

```bash
npm run dev
```

Åbn adressen, som terminalen viser, i Chrome.

## Læg spillet på nettet

Workflowen `.github/workflows/pages.yml` bygger spillet og lægger det på GitHub Pages, hver gang `main` ændres. Slå det til én gang i repositoriet under **Settings → Pages → Build and deployment → Source: GitHub Actions**. Vites base-sti sættes af sig selv ud fra repositoriets navn.

## Tilføj indhold

Alt indhold ligger som JSON i `data/`. Kør `npm run test:data` bagefter. Den finder ukendte navne, manglende henvisninger og umulige mål.

| Fil | Indhold |
|---|---|
| `data/lande.json` | Lande: leder, styre, fabrikker, hær, flåde, fly |
| `data/territorier.json` | Befolkning og velstand i 1936 pr. område |
| `data/teknologi.json` | Teknologier i 11 grene |
| `data/maal/*.json` | Nationale mål. Filens navn er landets kode |
| `data/begivenheder/*.json` | Begivenheder med betingelser, valg og følger |
| `data/love.json`, `data/ministre.json` | Love og ministre |
| `data/udstyr.json` | Udstyr, bataljoner, støtte og skibe |
| `data/historie.json` | Hvad der sker i den historiske verden |

## Test

- `npm run test:data` tjekker alle datafiler.
- `npm run test:sim -- 4 2027 1` lader AI'en spille alle lande 1936–2026 med fire startværdier fra nummer 1. Lige numre er fri verden, ulige er historiske.
- `npm run build` tjekker typer og bygger hjemmesiden i `dist/`.

## Opbygning

- `src/sim/`: simulationen. Ren TypeScript uden grafik, kører i en Web Worker (`arbejder.ts`).
- `src/map/`: kortet i PixiJS med egne shaders.
- `src/ui/` og `src/main.ts`: kommandobordet.
- `tools/`: scripts, der bygger kortet og tester spillet.

## Kilder

- Regioner, kyster, søer, floder og byer: [Natural Earth](https://www.naturalearthdata.com/), fri til alt brug.
- Højder til terrænet: [Terrain Tiles på AWS](https://registry.opendata.aws/terrain-tiles/) med data fra blandt andre SRTM, GMTED2010 og ETOPO1.
- Skrifter: Saira Condensed og IBM Plex Sans, SIL Open Font License.
- Forenklede grænser står i [GRÆNSER.md](GRÆNSER.md).

Tekster, grafik, lyd og musik er lavet til dette spil.
