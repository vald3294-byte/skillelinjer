# SKILLELINJER 1936–2026 — plan

Strategispil i browseren. TypeScript + Vite + PixiJS. Al simulation kører i en Web Worker.
Eget navn, design, tekster, grafik og lyd.

## Arkitektur
- `tools/byg-kort.mjs` – Natural Earth admin-1 → 400-600 regioner (svag computer) → `data/kort/*.json`
- `data/` – alt indhold som JSON (lande, teknologi, mål, begivenheder, love, enheder, havzoner)
- `src/sim/` – ren TypeScript uden grafik. Samme kode i worker og i test. Alt tilfældigt har startværdi.
- `src/sim/arbejder.ts` – kører simulationen og sender billeder af tilstanden til brugerfladen
- `src/map/` – Pixi-kort: ét mesh for alle regioner, farver slås op i en lille tekstur
- `src/ui/` – kommandobordet (DOM), forklaringer ved musen, guide, resultatskærm
- `tools/simtest.ts` – AI spiller alle lande 1936–2026 med mange startværdier

## Krav fra brugeren undervejs
- Spilles kun i Chrome på en Chromebook. Statisk hjemmeside på GitHub Pages via GitHub Actions ved ændring af `main`.
- Vite `base` sættes ud fra repositoriets navn.
- Kortets udseende: synligt terræn under landefarver, lysende grænser i landets farve, store buede landenavne, mørkeblåt hav (brugerens billede som stilreference – egne farver og egen grafik).
- 400-600 regioner. Indstilling for lav grafik.
- Gem i browseren (IndexedDB) og hent/indlæs gemte spil som fil.

## Trin
- [x] 1 Kort og tid
- [x] 2 Økonomi
- [x] 3 Hær, forsyning og kamp
- [x] 4 AI-lande
- [x] 5 Diplomati og fred
- [x] 6 Forskning og nationale mål
- [x] 7 Flåde og fly
- [x] 8 Begivenheder (mindst 150)
- [x] 9 Tiden efter 1945
- [x] 10 Guide, lyd, resultatskærm, finpudsning
- [x] Simulationstest med mindst 20 startværdier (201-220: ingen fejl, største økonomi USA 16, Kina 3, Indien 1)
- [x] GitHub Pages-workflow
- [x] Browsertest: start, spil til 2026, gem/hent, resultatskærm, tom fejlkonsol
