'use strict';

// A small alpha-beta engine for xiangqi: the practice game, the coach's comments and puzzle checks.
// Same API as Engine (src/engine.js). It works on the board internals of XiangqiRules.Xiangqi
// (_pseudo/_make/_unmake/_kingAttacked) because the public moves() builds notation for every move.
const XqEngine = (() => {
  const { Xiangqi } = XiangqiRules;
  const VALUE = { k: 0, r: 900, c: 450, n: 400, b: 200, a: 200, p: 100 };
  const MATE = 100000;
  const INF = 1e9;
  const LEVELS = {
    easy: { depth: 1, spread: 160 },
    medium: { depth: 2, spread: 0 },
    hard: { depth: 3, spread: 0 },
  };

  class Timeout extends Error {}

  const fileOf = (index) => index % 9;
  const rankOf = (index) => Math.floor(index / 9);

  // Positional bonus from the owner's side (rank 0 = own back rank).
  function bonus(type, file, rank) {
    const centre = 4 - Math.abs(4 - file);
    switch (type) {
      case 'p':
        if (rank <= 4) return rank === 4 ? 10 : 0;
        // Crossed the river: worth more, most near the enemy palace, less on the last rank.
        return 100 + (rank === 9 ? 0 : 20 + (rank >= 6 && rank <= 8 ? 30 : 0)) + (file >= 3 && file <= 5 ? 20 : centre * 3);
      case 'n':
        return centre * 6 + Math.min(rank, 7) * 4 - (rank === 0 ? 20 : 0);
      case 'c':
        return (file === 4 ? 20 : centre * 2) + (rank >= 2 && rank <= 4 ? 8 : 0);
      case 'r':
        return (file === 3 || file === 5 ? 8 : 0) + Math.min(rank, 6) * 3 + (rank === 0 && (file === 0 || file === 8) ? -10 : 0);
      default:
        return 0;
    }
  }

  // Static evaluation in centipawns from Red's side.
  function evaluateBoard(game) {
    let score = 0;
    const board = game._board;
    for (let i = 0; i < 90; i += 1) {
      const piece = board[i];
      if (!piece) continue;
      const rank = piece.color === 'w' ? rankOf(i) : 9 - rankOf(i);
      const value = VALUE[piece.type] + bonus(piece.type, fileOf(i), rank);
      score += piece.color === 'w' ? value : -value;
    }
    return score;
  }

  function evaluate(fen) {
    return evaluateBoard(new Xiangqi(fen));
  }

  function makeSearch(game, { maxNodes = 300000, timeMs = 1500 } = {}) {
    const deadline = Date.now() + timeMs;
    const state = { nodes: 0 };
    const board = game._board;

    function tick() {
      state.nodes += 1;
      if ((state.nodes & 1023) === 0 && (Date.now() > deadline || state.nodes > maxNodes)) throw new Timeout();
    }

    function sideScore() {
      const score = evaluateBoard(game);
      return game._turn === 'w' ? score : -score;
    }

    // Captures of valuable pieces by cheap ones first.
    function order(moves) {
      return moves
        .map((move) => {
          const target = board[move[1]];
          return { move, key: target ? 10 * VALUE[target.type] - VALUE[board[move[0]].type] + 10000 : 0 };
        })
        .sort((a, b) => b.key - a.key)
        .map(({ move }) => move);
    }

    function play(move) {
      const captured = game._make(move[0], move[1]);
      const mover = game._turn;
      if (game._kingAttacked(mover)) {
        game._unmake(move[0], move[1], captured);
        return undefined;
      }
      game._turn = mover === 'w' ? 'b' : 'w';
      return captured;
    }

    function back(move, captured) {
      game._turn = game._turn === 'w' ? 'b' : 'w';
      game._unmake(move[0], move[1], captured);
    }

    function quiesce(alpha, beta, depth) {
      tick();
      const stand = sideScore();
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (depth <= 0) return alpha;
      for (const move of order(game._pseudo(game._turn).filter(([, to]) => board[to]))) {
        const captured = play(move);
        if (captured === undefined) continue;
        if (captured?.type === 'k') { back(move, captured); return MATE; }
        const score = -quiesce(-beta, -alpha, depth - 1);
        back(move, captured);
        if (score >= beta) return score;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    // No legal move is a loss in xiangqi, whether in check or not.
    function negamax(depth, alpha, beta, ply) {
      tick();
      if (depth <= 0) {
        if (!game._kingAttacked(game._turn)) return quiesce(alpha, beta, 4);
        depth = 1; // check extension so a mate is never missed at the horizon
      }
      let best = -INF;
      let any = false;
      for (const move of order(game._pseudo(game._turn))) {
        const captured = play(move);
        if (captured === undefined) continue;
        any = true;
        const score = -negamax(depth - 1, -beta, -alpha, ply + 1);
        back(move, captured);
        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
      return any ? best : -(MATE - ply);
    }

    function legalRoot(first) {
      const moves = order(game._legal());
      if (first) moves.sort((a, b) => (b[0] === first[0] && b[1] === first[1]) - (a[0] === first[0] && a[1] === first[1]));
      return moves;
    }

    // Exact score for every root move, best first.
    function rootScores(depth) {
      return legalRoot().map((move) => {
        const captured = play(move);
        const score = -negamax(depth - 1, -INF, INF, 1);
        back(move, captured);
        return { internal: move, score };
      }).sort((a, b) => b.score - a.score);
    }

    // Root alpha-beta: only the best move's score is exact.
    function rootBest(depth, first) {
      let alpha = -INF;
      let best = null;
      for (const move of legalRoot(first)) {
        const captured = play(move);
        const score = -negamax(depth - 1, -INF, -alpha, 1);
        back(move, captured);
        if (!best || score > alpha) {
          alpha = score;
          best = { internal: move, score };
        }
      }
      return best;
    }

    return { rootScores, rootBest, state };
  }

  function toMove(fen, internal, score) {
    const probe = new Xiangqi(fen);
    const from = XiangqiRules.name(internal[0]);
    const to = XiangqiRules.name(internal[1]);
    const san = probe.move({ from, to }).san;
    return { from, to, san, score };
  }

  function analyse(fen, { depth = 2, timeMs = 1500, maxNodes = 300000 } = {}) {
    const game = new Xiangqi(fen);
    if (game._legal().length === 0) return [];
    for (let d = depth; d >= 1; d -= 1) {
      try {
        const search = makeSearch(game, { timeMs, maxNodes });
        return search.rootScores(d).map(({ internal, score }) => toMove(fen, internal, score));
      } catch (error) {
        if (!(error instanceof Timeout)) throw error;
        game.load(fen);
      }
    }
    return game._legal().map((internal) => toMove(fen, internal, 0));
  }

  function search(fen, depth, { timeMs = 1500, maxNodes = 300000 } = {}) {
    const game = new Xiangqi(fen);
    const searcher = makeSearch(game, { timeMs, maxNodes });
    let best = null;
    for (let d = 1; d <= depth; d += 1) {
      try {
        best = searcher.rootBest(d, best?.internal);
      } catch (error) {
        if (!(error instanceof Timeout)) throw error;
        game.load(fen);
        break;
      }
      if (Math.abs(best.score) > MATE - 100) break;
    }
    if (!best) best = { internal: game._legal()[0], score: 0 };
    return toMove(fen, best.internal, best.score);
  }

  function bestMove(fen, level = 'medium', rng = Math.random, options = {}) {
    const game = new Xiangqi(fen);
    if (game._legal().length === 0) return null;
    const { depth, spread } = LEVELS[level] ?? LEVELS.medium;
    if (spread) {
      const scored = analyse(fen, { depth, ...options });
      const top = scored[0].score;
      const pool = top > MATE - 100 ? [scored[0]] : scored.filter(({ score }) => score >= top - spread);
      return pool[Math.floor(rng() * pool.length) % pool.length];
    }
    return search(fen, depth, options);
  }

  // ---- Puzzle checks ----
  // True when the side to move can force mate within n of its own moves.
  function forcedMate(game, n) {
    const side = game._turn;
    const moves = game._legal(side);
    for (const [from, to] of moves) {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = matedWithin(game, n - 1);
      game._turn = side;
      game._unmake(from, to, captured);
      if (ok) return true;
    }
    return false;
  }

  // The side to move has no defence against mate within n further attacker moves.
  function matedWithin(game, n) {
    const side = game._turn;
    const replies = game._legal(side);
    if (replies.length === 0) return true;
    if (n <= 0) return false;
    for (const [from, to] of replies) {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = forcedMate(game, n);
      game._turn = side;
      game._unmake(from, to, captured);
      if (!ok) return false;
    }
    return true;
  }

  // Every first move that forces mate within n moves, as [from, to] square names.
  function mateMoves(fen, n) {
    const game = new Xiangqi(fen);
    const side = game._turn;
    return game._legal(side).filter(([from, to]) => {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = matedWithin(game, n - 1);
      game._turn = side;
      game._unmake(from, to, captured);
      return ok;
    }).map(([from, to]) => [XiangqiRules.name(from), XiangqiRules.name(to)]);
  }

  // ---- Checking mates (puzzles): every attacker move gives check and the last one is checkmate ----
  function checksOf(game, side) {
    return game._legal(side).filter(([from, to]) => {
      const captured = game._make(from, to);
      const check = game._kingAttacked(side === 'w' ? 'b' : 'w');
      game._unmake(from, to, captured);
      return check;
    });
  }

  function forcedCheckMate(game, n) {
    if (n <= 0) return false;
    const side = game._turn;
    for (const [from, to] of checksOf(game, side)) {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = checkMatedWithin(game, n - 1);
      game._turn = side;
      game._unmake(from, to, captured);
      if (ok) return true;
    }
    return false;
  }

  // The side to move is in check and every reply loses to a checking mate within n more moves.
  function checkMatedWithin(game, n) {
    const side = game._turn;
    const replies = game._legal(side);
    if (replies.length === 0) return true;
    if (n <= 0) return false;
    for (const [from, to] of replies) {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = forcedCheckMate(game, n);
      game._turn = side;
      game._unmake(from, to, captured);
      if (!ok) return false;
    }
    return true;
  }

  // First moves that start a checking mate in exactly n moves or fewer, as [from, to] square names.
  function checkMateMoves(fen, n) {
    const game = new Xiangqi(fen);
    const side = game._turn;
    return checksOf(game, side).filter(([from, to]) => {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      const ok = checkMatedWithin(game, n - 1);
      game._turn = side;
      game._unmake(from, to, captured);
      return ok;
    }).map(([from, to]) => [XiangqiRules.name(from), XiangqiRules.name(to)]);
  }

  // A defence for the side to move that delays a checking mate the longest (for puzzle replies).
  function stubbornReply(fen, n) {
    const game = new Xiangqi(fen);
    const side = game._turn;
    const replies = game._legal(side);
    let best = null;
    for (const [from, to] of replies) {
      const captured = game._make(from, to);
      game._turn = side === 'w' ? 'b' : 'w';
      let depth = 1;
      while (depth <= n && !forcedCheckMate(game, depth)) depth += 1;
      game._turn = side;
      game._unmake(from, to, captured);
      if (!best || depth > best.depth || (depth === best.depth && captured && !best.captured)) best = { from, to, depth, captured };
    }
    return best && [XiangqiRules.name(best.from), XiangqiRules.name(best.to)];
  }

  return { MATE, LEVELS, VALUE, evaluate, analyse, bestMove, mateMoves, checkMateMoves, stubbornReply };
})();
