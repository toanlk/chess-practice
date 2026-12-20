// Verify round 2: independent full check of all packaged xiangqi puzzles.
// Own forced-mate search over the public rules API (move/undo/moves/isCheckmate), not XqEngine.
// For each mate puzzle, at EVERY non-final player step: the set of moves (checking or quiet) that
// force mate within the remaining number of player moves must be exactly {stored move}.
// Final step: any mating move is accepted by Player, so only "stored move mates" is checked.
'use strict';
const path = require('node:path');
const { load } = require(path.join(__dirname, '../../../../tests/load.js'));
const run = load(['src/xiangqi/rules.js', 'src/xiangqi/engine.js', 'src/xiangqi/puzzle-data.js', 'src/xiangqi/puzzle-topics.js']);
const t0 = Date.now();
const res = run(`(() => {
  const X = XiangqiRules.Xiangqi;
  const legal = (g) => g.moves({ verbose: true });
  // side to move forces mate within n own moves
  function forces(g, n) {
    if (n <= 0) return false;
    for (const m of legal(g)) { g.move({ from: m.from, to: m.to }); const ok = defenceFails(g, n - 1); g.undo(); if (ok) return true; }
    return false;
  }
  // side to move (defender) cannot avoid mate within n more attacker moves
  function defenceFails(g, n) {
    const rs = legal(g);
    if (rs.length === 0) return true; // no legal moves = loss in xiangqi (mate or stalemate)
    if (n <= 0) return false;
    for (const r of rs) { g.move({ from: r.from, to: r.to }); const ok = forces(g, n); g.undo(); if (!ok) return false; }
    return true;
  }
  function winningMoves(fen, k) {
    const g = new X(fen);
    return legal(g).filter((m) => { g.move({ from: m.from, to: m.to }); const ok = defenceFails(g, k - 1); g.undo(); return ok; }).map((m) => m.from + m.to);
  }
  const out = { total: 0, byTopic: {}, mateTotal: 0, stepsChecked: 0, illegal: [], mateNotMate: [], lastStepNotMate: [], earlyEnd: [], nonUniqueStep: [], storedNotWinning: [], engineDisagree: [], dupIds: 0, materialMargin: [] };
  const ids = new Set();
  for (const ex of xqTopicExercises) {
    out.total++; out.byTopic[ex.topic] = (out.byTopic[ex.topic] || 0) + 1;
    if (ids.has(ex.id)) out.dupIds++; ids.add(ex.id);
    const g = new X(ex.fen);
    const n = ex.moves.length; const fens = []; let ok = true;
    for (let i = 0; i < n && ok; i++) {
      fens.push(g.fen());
      try { g.move(ex.moves[i]); } catch { ok = false; break; }
      if (i < n - 1 && g.isCheckmate()) out.earlyEnd.push(ex.id);
      if (ex.replies[i]) { try { g.move(ex.replies[i]); } catch { ok = false; } }
    }
    if (!ok) { out.illegal.push(ex.id); continue; }
    const mateTopic = ex.topic.startsWith('xqMate');
    const endsInMate = g.isCheckmate(); // endgame bucket also holds mate puzzles with <= 10 pieces
    if (mateTopic && !endsInMate) out.mateNotMate.push(ex.id);
    if (!endsInMate) {
      const sc = XqEngine.analyse(ex.fen, { depth: 2, timeMs: 2000 });
      const best = sc[0], second = sc[1];
      const match = best && best.from === ex.moves[0].from && best.to === ex.moves[0].to;
      const margin = best && second ? best.score - second.score : null;
      if (!match || margin < 250) out.materialMargin.push([ex.id, ex.topic, match, margin]);
      continue;
    }
    out.mateTotal++;
    out.mateByTopic = out.mateByTopic || {}; out.mateByTopic[ex.topic + '/' + n] = (out.mateByTopic[ex.topic + '/' + n] || 0) + 1;
    if (mateTopic && String(n) !== ex.topic.slice(-1)) out.mateNotMate.push([ex.id, 'len', n]);
    for (let s = 0; s < n - 1; s++) {
      out.stepsChecked++;
      const k = n - s;
      const win = winningMoves(fens[s], k);
      const stored = ex.moves[s].from + ex.moves[s].to;
      if (!win.includes(stored)) out.storedNotWinning.push([ex.id, 'step' + (s + 1)]);
      if (win.length !== 1) out.nonUniqueStep.push([ex.id, ex.topic, 'step' + (s + 1), win]);
      const eng = XqEngine.mateMoves(fens[s], k).map(([f, t]) => f + t).sort();
      if (eng.join() !== win.slice().sort().join()) out.engineDisagree.push([ex.id, 'step' + (s + 1), win, eng]);
    }
    { const p = new X(fens[n - 1]); p.move(ex.moves[n - 1]); if (!p.isCheckmate()) out.lastStepNotMate.push(ex.id); }
  }
  return out;
})()`);
res.elapsedMs = Date.now() - t0;
res.counts = { nonUniqueStep: res.nonUniqueStep.length, storedNotWinning: res.storedNotWinning.length, engineDisagree: res.engineDisagree.length, materialMargin: res.materialMargin.length };
console.log(JSON.stringify(res, null, 1));
