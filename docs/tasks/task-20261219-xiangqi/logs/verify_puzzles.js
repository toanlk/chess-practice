// Independent full check of all packaged xiangqi puzzles (verify round 1). Usage: node verify_puzzles.js
'use strict';
const path = require('node:path');
const { load } = require(path.join(__dirname, '../../../../tests/load.js'));
const run = load(['src/xiangqi/rules.js', 'src/xiangqi/engine.js', 'src/xiangqi/puzzle-data.js', 'src/xiangqi/puzzle-topics.js']);
const res = run(`(() => {
  const out = { total: 0, byTopic: {}, illegal: [], mateNotMate: [], mateFirstNotUnique: [], mateLaterStepAmbiguous: [], materialMargin: [], dupIds: 0 };
  const ids = new Set();
  for (const ex of xqTopicExercises) {
    out.total++; out.byTopic[ex.topic] = (out.byTopic[ex.topic] || 0) + 1;
    if (ids.has(ex.id)) out.dupIds++; ids.add(ex.id);
    const g = new XiangqiRules.Xiangqi(ex.fen);
    const line = [];
    ex.moves.forEach((m, i) => { line.push(m); if (ex.replies[i]) line.push(ex.replies[i]); });
    let ok = true; const fens = [];
    for (let i = 0; i < line.length; i++) { if (i % 2 === 0) fens.push(g.fen()); try { g.move(line[i]); } catch { ok = false; break; } }
    if (!ok) { out.illegal.push(ex.id); continue; }
    const isMate = g.isCheckmate();
    const mateTopic = ex.topic.startsWith('xqMate');
    if (mateTopic && !isMate) out.mateNotMate.push(ex.id);
    if (isMate) {
      const n = ex.moves.length;
      const first = XqEngine.checkMateMoves(ex.fen, n);
      if (first.length !== 1 || first[0][0] + first[0][1] !== ex.moves[0].from + ex.moves[0].to) out.mateFirstNotUnique.push([ex.id, ex.topic, first.length]);
      // middle steps (not last): an alternative there would be marked wrong by the player
      for (let s = 1; s < n - 1; s++) {
        const alt = XqEngine.checkMateMoves(fens[s], n - s);
        if (alt.length !== 1) out.mateLaterStepAmbiguous.push([ex.id, ex.topic, 'step' + (s + 1), alt.length]);
      }
    } else {
      const sc = XqEngine.analyse(ex.fen, { depth: 2, timeMs: 2000 });
      const best = sc[0], second = sc[1];
      const match = best && best.from === ex.moves[0].from && best.to === ex.moves[0].to;
      const margin = best && second ? best.score - second.score : null;
      if (!match || margin < 250) out.materialMargin.push([ex.id, ex.topic, match, margin]);
    }
  }
  return out;
})()`);
console.log(JSON.stringify({ ...res, mateLaterStepAmbiguousCount: res.mateLaterStepAmbiguous.length, materialMarginCount: res.materialMargin.length }, null, 1));
