'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load([
  'vendor/chess.js', 'src/exercises.js', 'src/curriculum.js',
  'src/puzzle-data.js', 'src/puzzle-topics.js', 'src/player.js',
]);
const Player = run('Player');
const byId = (id) => run(`[...puzzles, ...topicExercises, ...chapters.flatMap(({ lessons }) => lessons.flatMap(({ exercises }) => exercises))]`).find((item) => item.id === id);

test('the stored solution is accepted', () => {
  const session = Player.createSession(byId('learn-bishop'));
  assert.equal(Player.attempt(session, { from: 'c1', to: 'f4' }).status, 'solved');
  assert.equal(session.complete, true);
  assert.equal(session.clean, true);
});

test('a legal wrong move is undone and spoils the first try', () => {
  const session = Player.createSession(byId('learn-bishop'));
  const fen = session.game.fen();
  assert.equal(Player.attempt(session, { from: 'c1', to: 'd2' }).status, 'wrong');
  assert.equal(session.game.fen(), fen);
  assert.equal(session.clean, false);
  assert.equal(Player.attempt(session, { from: 'c1', to: 'h1' }).status, 'illegal');
});

test('any checkmate counts when the solution ends in mate', () => {
  const exercise = { id: 'two-mates', fen: '6k1/5ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1', moves: [{ from: 'a1', to: 'a8' }] };
  const session = Player.createSession(exercise);
  assert.equal(Player.attempt(session, { from: 'd1', to: 'd8' }).status, 'solved');
});

test('a different move is still wrong when the solution is not mate', () => {
  const session = Player.createSession(byId('learn-rook'));
  assert.equal(Player.attempt(session, { from: 'd4', to: 'd6' }).status, 'wrong');
});

test('every mate topic accepts an alternative mate, not only mate in one', () => {
  const exercise = { id: 'alt', fen: '6k1/5ppp/8/8/8/8/5PPP/R2R2K1 w - - 0 1', moves: [{ from: 'a1', to: 'a8' }], rating: 800, topic: 'backRankMate' };
  assert.equal(Player.attempt(Player.createSession(exercise), { from: 'd1', to: 'd8' }).status, 'solved');
});

test('the opponent reply is played between the player moves', () => {
  const session = Player.createSession(byId('fork-queen'));
  const first = Player.attempt(session, { from: 'e5', to: 'f7' });
  assert.equal(first.status, 'continue');
  assert.equal(first.reply.to, 'g8');
  assert.equal(session.game.turn(), 'w');
  assert.equal(Player.attempt(session, { from: 'f7', to: 'd8' }).status, 'solved');
});

test('lichess puzzles play the setup move and every reply', () => {
  const topic = run('puzzleTopics').find(({ id }) => id === 'mateIn2');
  const exercise = topic.exercises[0];
  const session = Player.createSession(exercise);
  assert.ok(session.lastMove, 'setup move played');
  let result;
  for (const move of exercise.moves) result = Player.attempt(session, move);
  assert.equal(result.status, 'solved');
});

test('promotion must match the stored piece unless it mates', () => {
  const queen = Player.createSession(byId('promote-queen'));
  assert.equal(Player.attempt(queen, { from: 'a7', to: 'a8', promotion: 'n' }).status, 'wrong');
  assert.equal(Player.attempt(queen, { from: 'a7', to: 'a8', promotion: 'q' }).status, 'solved');
});

test('hints: text first, then the square, and the first try is spoiled', () => {
  const session = Player.createSession(byId('learn-bishop'));
  const first = Player.hint(session, 'fallback');
  assert.equal(first.square, null);
  assert.match(first.text, /c1/);
  const second = Player.hint(session, 'fallback');
  assert.equal(second.square, 'c1');
  assert.equal(Player.hintSquare(session), 'c1');
  assert.equal(session.clean, false);
  const topicSession = Player.createSession({ id: 'x', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', moves: [{ from: 'a1', to: 'a8' }] });
  assert.equal(Player.hint(topicSession, 'Gợi ý chủ đề').text, 'Gợi ý chủ đề');
});

test('board orientation follows the side to move', () => {
  const black = Player.createSession(byId('back-rank-black'));
  assert.equal(black.playerColor, 'b');
  const html = Player.renderBoard(black);
  assert.ok(html.indexOf('data-square="h1"') < html.indexOf('data-square="a8"'));
});

test('all puzzle and lesson data is intact', () => {
  assert.equal(run('topicExercises.length'), 3695);
  assert.equal(run('puzzleTopics.length'), 27);
  assert.equal(run('chapters.flatMap(({ lessons }) => lessons).length'), 22);
});
