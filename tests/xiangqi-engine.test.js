'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load(['src/xiangqi/rules.js', 'src/xiangqi/engine.js', 'src/xiangqi/coach.js']);
const fixed = () => 0;
run(`globalThis.fixed = () => 0;`);

test('engine takes a free rook and finds a mate in one', () => {
  const take = run(`XqEngine.bestMove('3k5/9/9/9/9/r8/9/9/9/R4K3 w - - 0 1', 'medium', fixed)`);
  assert.deepEqual([take.from, take.to], ['a0', 'a4']);
  const mate = run(`XqEngine.bestMove('3aka3/9/9/9/9/4C4/7C1/9/9/4K4 w - - 0 1', 'hard', fixed)`);
  assert.deepEqual([mate.from, mate.to], ['h3', 'e3']);
  assert.ok(mate.score > run('XqEngine.MATE') - 100);
});

test('every level answers from the start position within the time budget', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const started = Date.now();
    const move = run(`XqEngine.bestMove(XiangqiRules.START_FEN, '${level}', fixed)`);
    assert.ok(move && move.from && move.to, level);
    assert.ok(Date.now() - started < 2500, `${level} took ${Date.now() - started} ms`);
  }
});

test('analyse scores every legal move, best first', () => {
  const scored = run(`XqEngine.analyse(XiangqiRules.START_FEN, { depth: 1 })`);
  assert.equal(scored.length, 44);
  for (let i = 1; i < scored.length; i += 1) assert.ok(scored[i - 1].score >= scored[i].score);
});

test('checkMateMoves lists only checking mates; a stalemating move is not one', () => {
  const mates = run(`XqEngine.checkMateMoves('3aka3/9/9/9/9/4C4/7C1/9/9/4K4 w - - 0 1', 1)`);
  assert.deepEqual([...mates].map((m) => [...m]), [['h3', 'e3']]);
  // a1a8 leaves Black without a move (a win) but gives no check, so it is not listed.
  const rook = run(`XqEngine.checkMateMoves('5k3/9/9/9/9/9/9/9/R8/4K4 w - - 0 1', 1)`).map((m) => m.join(''));
  assert.deepEqual([...rook], ['a1f1']);
  assert.ok(run(`XqEngine.mateMoves('5k3/9/9/9/9/9/9/9/R8/4K4 w - - 0 1', 1)`).map((m) => m.join('')).includes('a1a8'));
});

test('coach reviews a move with a label and text, replies, and supports takeback', () => {
  const result = run(`(() => {
    const state = XqCoach.newGame({ color: 'w', level: 'easy' });
    const played = XqCoach.playerMove(state, { from: 'h2', to: 'e2' });
    const reply = XqCoach.coachMove(state, () => 0);
    const afterReply = state.game.history().length;
    const back = XqCoach.takeback(state);
    return { status: played.status, label: played.review.label, text: played.review.text, reply: reply.text,
      afterReply, back, length: state.game.history().length, log: state.log.length };
  })()`);
  assert.equal(result.status, 'ok');
  assert.ok(['best', 'good', 'inaccuracy', 'mistake'].includes(result.label));
  assert.match(result.text, /\S/);
  assert.match(result.reply, /^Cô đi /);
  assert.equal(result.afterReply, 2);
  assert.equal(result.back, true);
  assert.equal(result.length, 0);
  assert.equal(result.log, 0);
});

test('coach flags a blunder that leaves a rook hanging', () => {
  const review = run(`(() => {
    const state = XqCoach.newGame({ color: 'w' });
    state.game.load('3k5/9/9/9/9/9/9/2r6/9/R3K4 w - - 0 1');
    return XqCoach.review(state, { from: 'a0', to: 'a2' });
  })()`);
  assert.ok(['inaccuracy', 'mistake'].includes(review.label), review.label);
});

test('game end: checkmate wins, no legal move loses, resign, and serialize/restore round-trips', () => {
  const result = run(`(() => {
    const won = XqCoach.newGame({ color: 'w' });
    won.game.load('R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1');
    const stuck = XqCoach.newGame({ color: 'b' });
    stuck.game.load('3k5/4P4/3P5/9/9/9/9/9/9/4K4 b - - 0 1');
    const game = XqCoach.newGame({ color: 'w', level: 'hard' });
    XqCoach.playerMove(game, { from: 'h2', to: 'e2' });
    XqCoach.coachMove(game, () => 0);
    const restored = XqCoach.restore(JSON.parse(JSON.stringify(XqCoach.serialize(game))));
    XqCoach.resign(game);
    return {
      won: XqCoach.status(won), stuck: XqCoach.status(stuck), resigned: XqCoach.status(game),
      same: restored.game.fen() === game.game.fen(), level: restored.level, log: restored.log.length,
    };
  })()`);
  assert.equal(result.won.result, 'win');
  assert.equal(result.won.reason, 'Chiếu hết');
  assert.equal(result.stuck.result, 'loss');
  assert.equal(result.stuck.reason, 'Hết nước đi');
  assert.equal(result.resigned.result, 'loss');
  assert.ok(result.same);
  assert.equal(result.level, 'hard');
  assert.equal(result.log, 1);
});
