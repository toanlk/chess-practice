'use strict';

// Opening explorer lookups over the bundled tree in src/opening-data.js. No DOM access.
// Data shape: openingData.positions[fenKey] = [white, draws, black, eco, name, [[san, white, draws, black], ...]].
const Openings = (() => {
  const data = () => (typeof openingData === 'object' && openingData?.positions ? openingData : null);

  // Placement, side, castling and en passant: move counters do not change the statistics.
  function key(fen) {
    return fen.split(' ').slice(0, 4).join(' ');
  }

  function available() {
    return data() !== null;
  }

  function meta() {
    return data()?.meta ?? null;
  }

  // Rounded percentages that always add up to 100 (largest remainder).
  function percentages(white, draws, black) {
    const total = white + draws + black;
    if (!total) return [0, 0, 0];
    const raw = [white, draws, black].map((count) => (count * 100) / total);
    const result = raw.map(Math.floor);
    let rest = 100 - result.reduce((sum, value) => sum + value, 0);
    raw.map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
      .forEach(({ index }) => {
        if (rest > 0) {
          result[index] += 1;
          rest -= 1;
        }
      });
    return result;
  }

  function lookup(fen) {
    const entry = data()?.positions[key(fen)];
    if (!entry) return null;
    const [white, draws, black, eco, name, moves] = entry;
    const total = white + draws + black;
    return {
      total,
      percent: percentages(white, draws, black),
      eco: eco || null,
      name: name || null,
      moves: moves
        .map(([san, w, d, b]) => ({ san, games: w + d + b, share: total ? (w + d + b) / total : 0, percent: percentages(w, d, b) }))
        .sort((a, b) => b.games - a.games),
    };
  }

  // The most specific opening name along a line of positions (FENs, start first).
  function name(fens) {
    for (let index = fens.length - 1; index >= 0; index -= 1) {
      const node = lookup(fens[index]);
      if (node?.name) return { name: node.name, eco: node.eco };
    }
    return null;
  }

  // Grades a guessed move: best (most played), listed (another known move) or rare.
  function grade(fen, san) {
    const node = lookup(fen);
    if (!node || !node.moves.length) return null;
    const top = node.moves[0];
    const rank = node.moves.findIndex((move) => move.san === san);
    if (rank === 0) return { verdict: 'best', rank: 1, share: top.share, top };
    if (rank > 0) return { verdict: 'listed', rank: rank + 1, share: node.moves[rank].share, top };
    return { verdict: 'rare', rank: null, share: 0, top };
  }

  return { key, available, meta, percentages, lookup, name, grade };
})();
