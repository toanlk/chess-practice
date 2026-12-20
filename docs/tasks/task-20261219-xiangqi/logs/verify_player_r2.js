// Verify round 2: play every packaged xiangqi puzzle through Player (the code the UI uses).
// Stored line must end 'solved' with a clean first try; for mate puzzles, every alternative mating
// move at the final step must also be accepted (Player accepts any mate on the last move).
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { load } = require(path.join(__dirname, '../../../../tests/load.js'));
const html = fs.readFileSync(path.join(__dirname, '../../../../index.html'), 'utf8');
const files = [...html.matchAll(/<script defer src="\.\/([^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/firebase|account|main\.js|play\.js|views\.js/.test(f));
const run = load(files);
const out = run(`(() => {
  const r = { played: 0, notSolved: [], notClean: [], finalAltTried: 0, finalAltRejected: [] };
  for (const ex of xqTopicExercises) {
    r.played++;
    const s = Player.createSession(ex, XiangqiRules.Xiangqi);
    let st;
    for (let i = 0; i < ex.moves.length; i++) {
      if (i === ex.moves.length - 1) {
        // alternatives at the final step, each in a fresh replay
        const fen = s.game.fen(); const g = new XiangqiRules.Xiangqi(fen);
        const alts = g.moves({ verbose: true }).filter((m) => { const q = new XiangqiRules.Xiangqi(fen); q.move({ from: m.from, to: m.to }); return q.isCheckmate(); })
          .filter((m) => m.from + m.to !== ex.moves[i].from + ex.moves[i].to);
        for (const a of alts) {
          r.finalAltTried++;
          const s2 = Player.createSession(ex, XiangqiRules.Xiangqi);
          for (let j = 0; j < i; j++) Player.attempt(s2, ex.moves[j]);
          const v = Player.attempt(s2, { from: a.from, to: a.to }).status;
          if (v !== 'solved') r.finalAltRejected.push([ex.id, a.from + a.to, v]);
        }
      }
      st = Player.attempt(s, ex.moves[i]).status;
    }
    if (st !== 'solved') r.notSolved.push([ex.id, st]);
    if (!s.firstTry && s.firstTry !== undefined) r.notClean.push(ex.id);
  }
  return r;
})()`);
console.log(JSON.stringify(out, null, 1));
