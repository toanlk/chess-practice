// Hard-level reply time over positions from engine self-play, plies 0-60 (verify round 1).
'use strict';
const path = require('node:path');
const { load } = require(path.join(__dirname, '../../../../tests/load.js'));
const run = load(['src/xiangqi/rules.js', 'src/xiangqi/engine.js']);
const r = run(`(() => { const t = []; let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let g = 0; g < 3; g++) { const game = new XiangqiRules.Xiangqi();
    for (let ply = 0; ply < 60 && !game.isGameOver(); ply++) {
      const s = Date.now(); const m = XqEngine.bestMove(game.fen(), 'hard', rng); t.push(Date.now() - s);
      const pick = ply < 4 ? game.moves({ verbose: true })[Math.floor(rng() * game.moves().length)] : m;
      game.move({ from: pick.from, to: pick.to }); } }
  return { positions: t.length, maxMs: Math.max(...t), avgMs: Math.round(t.reduce((a, b) => a + b, 0) / t.length), over2s: t.filter((x) => x > 2000).length }; })()`);
console.log(JSON.stringify(r));
