const { load } = require('/Users/toanlk/Downloads/Project/chess-practice/tests/load');
const run = load(['vendor/chess.js', 'src/opening-data.js', 'src/openings.js']);
const O = run('Openings'); const Chess = run('ChessRules.Chess'); const data = run('openingData');
const keys = Object.keys(data.positions);
let bad = 0, illegal = 0, mism = 0, sumBad = 0, named = 0, edges=0, dangling=0;
for (const k of keys) {
  const fen = k + ' 0 1';
  let g; try { g = new Chess(fen); } catch (e) { bad++; continue; }
  const n = O.lookup(fen);
  if (n.percent.reduce((a,b)=>a+b,0)!==100) sumBad++;
  if (n.name) named++;
  for (const m of n.moves) {
    edges++;
    if (m.percent.reduce((a,b)=>a+b,0)!==100) sumBad++;
    const p = new Chess(fen); try { p.move(m.san); } catch { illegal++; continue; }
    if (!data.positions[O.key(p.fen())]) dangling++;
  }
}
const line = ['e4','e5','Nf3','Nc6','Bb5']; const g = new Chess(); const fens=[g.fen()];
line.forEach(s=>{g.move(s);fens.push(g.fen())});
const root = O.lookup(new Chess().fen());
console.log(JSON.stringify({positions: keys.length, metaPositions: data.meta.positions, badFen: bad, illegalMoves: illegal, percentSumNot100: sumBad, named, edges, edgesToUnknownPos: dangling,
 root: {total: root.total, moves: root.moves.map(m=>[m.san,m.games,m.percent])}, ruy: O.name(fens), ruyNode: O.lookup(g.fen()) && {total:O.lookup(g.fen()).total, moves:O.lookup(g.fen()).moves.map(m=>m.san)},
 meta: data.meta}, null, 1));
