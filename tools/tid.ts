import { nyVerden } from '../src/sim/verden'; import { døgn } from '../src/sim/tick';
const w = nyVerden({ seed: 1, spiller: 'BTN', historisk: true }); const til = +(process.argv[2] || 2000); const t0 = performance.now(); let s = t0; for (let i = 0; i < til; i++) { døgn(w); if (i % 500 === 499) { console.log(i, ((performance.now() - s) / 500).toFixed(2)); s = performance.now(); } }
