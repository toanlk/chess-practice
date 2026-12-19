'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load(['vendor/chess.js', 'src/engine.js', 'src/coach.js']);
const Coach = run('Coach');
const plain = (value) => JSON.parse(JSON.stringify(value));
const fixed = () => 0;

function playSans(state, sans) {
  sans.forEach((san) => state.game.move(san));
}

test('black side: the coach opens and the player then moves', () => {
  const state = Coach.newGame({ color: 'b', level: 'easy' });
  assert.equal(Coach.playerToMove(state), false);
  const reply = Coach.coachMove(state, fixed);
  assert.ok(reply.move);
  assert.equal(state.game.turn(), 'b');
  assert.equal(Coach.playerToMove(state), true);
  assert.equal(Coach.canTakeback(state), false);
});

test('illegal moves and moves out of turn are refused', () => {
  const state = Coach.newGame({ color: 'w' });
  assert.equal(Coach.playerMove(state, { from: 'e2', to: 'e5' }).status, 'illegal');
  assert.equal(Coach.playerMove(state, { from: 'e2', to: 'e4' }).status, 'ok');
  assert.equal(Coach.playerMove(state, { from: 'd2', to: 'd4' }).status, 'illegal');
});

test('a move that drops the queen is a mistake and names the loose queen', () => {
  const state = Coach.newGame({ color: 'w' });
  playSans(state, ['e4', 'd5']);
  const result = Coach.playerMove(state, { from: 'd1', to: 'g4' });
  assert.equal(result.status, 'ok');
  assert.equal(result.review.label, 'mistake');
  assert.equal(result.review.title, 'Sai lầm');
  assert.match(result.review.text, /Hậu ở g4 không được bảo vệ/);
});

test('the best move is labelled best', () => {
  const state = Coach.newGame({ color: 'w' });
  playSans(state, ['e4', 'e5', 'Nf3', 'Qg5']);
  const review = Coach.playerMove(state, { from: 'f3', to: 'g5' }).review;
  assert.equal(review.label, 'best');
  assert.match(review.text, /Bắt hậu/);
});

test('missing a mate in one is a mistake that shows the mate', () => {
  const state = Coach.newGame({ color: 'w' });
  state.game.load('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  const review = Coach.playerMove(state, { from: 'h2', to: 'h3' }).review;
  assert.equal(review.label, 'mistake');
  assert.match(review.text, /Rd8#/);
});

test('takeback restores the position before the player move, also after the game ends', () => {
  const state = Coach.newGame({ color: 'w', level: 'easy' });
  Coach.playerMove(state, { from: 'e2', to: 'e4' });
  Coach.coachMove(state, fixed);
  const fen = state.game.fen();
  Coach.playerMove(state, { from: 'd2', to: 'd4' });
  Coach.coachMove(state, fixed);
  assert.ok(Coach.takeback(state));
  assert.equal(state.game.fen(), fen);
  assert.equal(state.log.length, 1);
  Coach.resign(state);
  assert.equal(Coach.status(state).result, 'loss');
  // After resigning, a takeback withdraws the resignation and keeps the position.
  assert.ok(Coach.takeback(state));
  assert.equal(Coach.status(state).over, false);
  assert.equal(state.game.fen(), fen);
  assert.ok(Coach.takeback(state));
  assert.equal(state.game.history().length, 0);
  assert.equal(Coach.canTakeback(state), false);
  assert.equal(Coach.takeback(state), false);
  assert.equal(state.takebacks, 3);
});

test('results: checkmate, stalemate and the summary of labels', () => {
  const win = Coach.newGame({ color: 'w' });
  win.game.load('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  Coach.playerMove(win, { from: 'd1', to: 'd8' });
  assert.deepEqual(plain(Coach.status(win)), { over: true, result: 'win', reason: 'Chiếu hết' });
  assert.equal(Coach.coachMove(win), null);
  assert.equal(Coach.summary(win).best, 1);
  const draw = Coach.newGame({ color: 'b' });
  draw.game.load('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.equal(Coach.status(draw).result, 'draw');
});

test('serialize and restore keep side, level, position and comments', () => {
  const state = Coach.newGame({ color: 'b', level: 'hard' });
  Coach.coachMove(state, fixed);
  const move = state.game.moves({ verbose: true })[0];
  Coach.playerMove(state, { from: move.from, to: move.to });
  const copy = Coach.restore(JSON.parse(JSON.stringify(Coach.serialize(state))));
  assert.equal(copy.game.fen(), state.game.fen());
  assert.equal(copy.color, 'b');
  assert.equal(copy.level, 'hard');
  assert.equal(copy.log.length, 1);
  assert.equal(Coach.coachToMove(copy), true);
  assert.equal(Coach.restore({ color: 'w', moves: ['e4', 'e4'] }), null);
  assert.equal(Coach.restore(null), null);
});
