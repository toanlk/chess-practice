'use strict';

// A small alpha-beta engine for the practice game and the coach's comments. No DOM access.
// It works on a private Chess copy and uses chess.js's internal move list (_moves/_makeMove/_undoMove),
// because the public verbose moves compute a FEN for every move and are far too slow for a search.
const Engine = (() => {
  const { Chess } = ChessRules;
  const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const MATE = 100000;
  const INF = 1e9;
  const LEVELS = {
    easy: { depth: 1, spread: 150 },
    medium: { depth: 2, spread: 0 },
    hard: { depth: 3, spread: 0 },
  };
  const BITS_PROMOTION_OR_CAPTURE = (move) => move.captured || move.promotion;

  // Piece-square tables from White's side, rank 8 first.
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  };

  class Timeout extends Error {}

  function algebraic(square) {
    return 'abcdefgh'[square & 7] + (8 - (square >> 4));
  }

  // Static evaluation in centipawns from White's side.
  function evaluateBoard(game) {
    let score = 0;
    const board = game._board;
    for (let square = 0; square < 128; square += 1) {
      if (square & 0x88) { square += 7; continue; }
      const piece = board[square];
      if (!piece) continue;
      const row = square >> 4;
      const column = square & 7;
      const index = piece.color === 'w' ? row * 8 + column : (7 - row) * 8 + column;
      const value = VALUE[piece.type] + PST[piece.type][index];
      score += piece.color === 'w' ? value : -value;
    }
    return score;
  }

  function evaluate(fen) {
    return evaluateBoard(new Chess(fen));
  }

  // Captures of valuable pieces by cheap ones first, then promotions.
  function order(moves) {
    return moves
      .map((move) => ({ move, key: (move.captured ? 10 * VALUE[move.captured] - VALUE[move.piece] + 10000 : 0) + (move.promotion ? VALUE[move.promotion] : 0) }))
      .sort((a, b) => b.key - a.key)
      .map(({ move }) => move);
  }

  function makeSearch(game, { maxNodes = 400000, timeMs = 1800 } = {}) {
    const deadline = Date.now() + timeMs;
    const state = { nodes: 0 };

    function tick() {
      state.nodes += 1;
      if ((state.nodes & 1023) === 0 && (Date.now() > deadline || state.nodes > maxNodes)) throw new Timeout();
    }

    function sideScore() {
      const score = evaluateBoard(game);
      return game._turn === 'w' ? score : -score;
    }

    function quiesce(alpha, beta, depth) {
      tick();
      const stand = sideScore();
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (depth <= 0) return alpha;
      for (const move of order(game._moves({ legal: true }).filter(BITS_PROMOTION_OR_CAPTURE))) {
        game._makeMove(move);
        const score = -quiesce(-beta, -alpha, depth - 1);
        game._undoMove();
        if (score >= beta) return score;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    function negamax(depth, alpha, beta, ply) {
      tick();
      const moves = game._moves({ legal: true });
      if (moves.length === 0) return game._isKingAttacked(game._turn) ? -(MATE - ply) : 0;
      if (game._halfMoves >= 100) return 0;
      if (depth <= 0) return quiesce(alpha, beta, 6);
      let best = -INF;
      for (const move of order(moves)) {
        game._makeMove(move);
        const score = -negamax(depth - 1, -beta, -alpha, ply + 1);
        game._undoMove();
        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
      return best;
    }

    // Exact score for every root move (no pruning across root moves), best first.
    function rootScores(depth, first) {
      const moves = order(game._moves({ legal: true }));
      if (first) moves.sort((a, b) => (b === first) - (a === first));
      return moves.map((move) => {
        game._makeMove(move);
        const score = -negamax(depth - 1, -INF, INF, 1);
        game._undoMove();
        return { internal: move, score };
      }).sort((a, b) => b.score - a.score);
    }

    // Root alpha-beta: only the best move's score is exact.
    function rootBest(depth, first) {
      const moves = order(game._moves({ legal: true }));
      if (first) moves.sort((a, b) => (b === first) - (a === first));
      let alpha = -INF;
      let best = null;
      for (const move of moves) {
        game._makeMove(move);
        const score = -negamax(depth - 1, -INF, -alpha, 1);
        game._undoMove();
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
    const probe = new Chess(fen);
    const from = algebraic(internal.from);
    const to = algebraic(internal.to);
    const played = probe.move({ from, to, promotion: internal.promotion });
    return { from, to, promotion: internal.promotion, san: played.san, score };
  }

  // Every legal move with its score for the side to move, best first.
  // The search restarts with a smaller depth when the time budget runs out.
  function analyse(fen, { depth = 2, timeMs = 1800, maxNodes = 400000 } = {}) {
    const game = new Chess(fen);
    if (game.moves().length === 0) return [];
    for (let d = depth; d >= 1; d -= 1) {
      try {
        const search = makeSearch(game, { timeMs, maxNodes });
        return search.rootScores(d).map(({ internal, score }) => toMove(fen, internal, score));
      } catch (error) {
        if (!(error instanceof Timeout)) throw error;
        game.load(fen);
      }
    }
    // Last resort: static order with no search.
    return game._moves({ legal: true }).map((internal) => toMove(fen, internal, 0));
  }

  // Iterative deepening; returns the best move of the last depth that finished in time.
  function search(fen, depth, { timeMs = 1800, maxNodes = 400000 } = {}) {
    const game = new Chess(fen);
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
    if (!best) best = { internal: game._moves({ legal: true })[0], score: 0 };
    return toMove(fen, best.internal, best.score);
  }

  function bestMove(fen, level = 'medium', rng = Math.random, options = {}) {
    const game = new Chess(fen);
    if (game.moves().length === 0) return null;
    const { depth, spread } = LEVELS[level] ?? LEVELS.medium;
    if (spread) {
      const scored = analyse(fen, { depth, ...options });
      const top = scored[0].score;
      // Never throw away a forced mate even at the easy level.
      const pool = top > MATE - 100 ? [scored[0]] : scored.filter(({ score }) => score >= top - spread);
      return pool[Math.floor(rng() * pool.length) % pool.length];
    }
    return search(fen, depth, options);
  }

  return { MATE, LEVELS, VALUE, evaluate, analyse, bestMove, algebraic };
})();
