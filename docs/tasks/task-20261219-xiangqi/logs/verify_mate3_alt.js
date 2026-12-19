// Plays the alternative step-2 mating move of the ambiguous mate-in-3 puzzles through Player (verify round 1).
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { load } = require(path.join(__dirname, '../../../../tests/load.js'));
const html = fs.readFileSync(path.join(__dirname, '../../../../index.html'), 'utf8');
const files = [...html.matchAll(/<script defer src="\.\/([^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/firebase|account|main\.js|play\.js|views\.js/.test(f));
const run = load(files);
const ids = JSON.parse(fs.readFileSync(path.join(__dirname, 'verify-puzzles.json'), 'utf8')).mateLaterStepAmbiguous.map((x) => x[0]);
const out = run(`(() => ${JSON.stringify(ids)}.map((id) => {
  const ex = xqTopicExercises.find((e) => e.id === id);
  const s = Player.createSession(ex, XiangqiRules.Xiangqi);
  const r1 = Player.attempt(s, ex.moves[0]).status;
  const alts = XqEngine.checkMateMoves(s.game.fen(), 2).map(([f, t]) => ({ from: f, to: t }));
  const alt = alts.find((m) => m.from + m.to !== ex.moves[1].from + ex.moves[1].to);
  // prove the alternative really forces mate: play it, then every defence still allows mate in 1
  const probe = new XiangqiRules.Xiangqi(s.game.fen()); probe.move(alt);
  const forced = probe.moves({ verbose: true }).every((d) => { const q = new XiangqiRules.Xiangqi(probe.fen()); q.move({ from: d.from, to: d.to }); return XqEngine.mateMoves(q.fen(), 1).length > 0; });
  const r2 = Player.attempt(s, alt);
  return { id, step1: r1, stored: ex.moves[1].from + ex.moves[1].to, alternative: alt.from + alt.to, altForcesMate: forced, playerVerdictForAlternative: r2.status, firstTry: s.firstTry };
}))()`);
console.log(JSON.stringify(out, null, 1));
