'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load(['vendor/chess.js', 'src/engine.js']);
const Engine = run('Engine');
const Chess = run('ChessRules.Chess');

// Deterministic pseudo-random numbers for repeatable tests.
function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

test('finds mate in one at every level', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  for (const level of ['easy', 'medium', 'hard']) {
    const move = Engine.bestMove(fen, level, seeded(1));
    assert.equal(move.san, 'Rd8#', level);
  }
});

test('wins a hanging queen', () => {
  const fen = 'rnb1kbnr/pppp1ppp/8/4p1q1/3P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 0 1';
  const move = Engine.bestMove(fen, 'medium', seeded(2));
  assert.equal(move.san, 'Bxg5');
});

test('analyse scores every legal move, best first, from the side to move', () => {
  const fen = 'rnb1kbnr/pppp1ppp/8/4p1q1/3P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 0 1';
  const scored = Engine.analyse(fen, { depth: 2 });
  assert.equal(scored.length, new Chess(fen).moves().length);
  assert.equal(scored[0].san, 'Bxg5');
  for (let i = 1; i < scored.length; i += 1) assert.ok(scored[i - 1].score >= scored[i].score);
  assert.ok(scored[0].score > 500);
});

test('only returns legal moves over a played-out game', () => {
  const rng = seeded(7);
  const game = new Chess();
  for (let ply = 0; ply < 60 && !game.isGameOver(); ply += 1) {
    const level = ['easy', 'medium'][ply % 2];
    const move = Engine.bestMove(game.fen(), level, rng, { timeMs: 800 });
    const legal = game.moves({ verbose: true }).some((m) => m.from === move.from && m.to === move.to && m.promotion === move.promotion);
    assert.ok(legal, `${move.san} in ${game.fen()}`);
    game.move({ from: move.from, to: move.to, promotion: move.promotion });
  }
});

test('hard level answers in under 2 seconds from a busy middlegame', () => {
  const fen = 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R2QK2R w KQ - 0 8';
  const start = Date.now();
  const move = Engine.bestMove(fen, 'hard', seeded(3));
  assert.ok(move);
  assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`);
});

test('returns null when the game is over', () => {
  assert.equal(Engine.bestMove('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'hard'), null);
});
