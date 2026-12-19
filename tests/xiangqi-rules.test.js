'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load(['src/xiangqi/rules.js']);
run('globalThis.Xq = XiangqiRules.Xiangqi');

function game(fen) {
  return run(`new Xq(${JSON.stringify(fen)})`);
}

function targets(fen, square) {
  return [...game(fen).moves({ square, verbose: true }).map(({ to }) => to)].sort();
}

const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

test('start position has 44 legal moves for Red and round-trips its FEN', () => {
  const g = game(START);
  assert.equal(g.moves().length, 44);
  assert.equal(g.fen(), START);
  assert.equal(g.turn(), 'w');
  assert.deepEqual({ ...g.get('e0') }, { type: 'k', color: 'w' });
  assert.deepEqual({ ...g.get('b7') }, { type: 'c', color: 'b' });
});

test('rook slides until blocked and captures the first enemy piece', () => {
  assert.deepEqual(targets('3k5/9/9/9/4p4/9/9/9/9/R3K4 w - - 0 1', 'a0'),
    ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'b0', 'c0', 'd0']);
});

test('horse is blocked by a piece next to it (cản chân mã)', () => {
  const free = targets('3k5/9/9/9/9/9/9/9/9/1N2K4 w - - 0 1', 'b0');
  assert.deepEqual(free, ['a2', 'c2', 'd1']);
  const blocked = targets('3k5/9/9/9/9/9/9/9/1P7/1N2K4 w - - 0 1', 'b0');
  assert.deepEqual(blocked, ['d1']);
});

test('elephant cannot cross the river and is blocked at its eye (cản mắt tượng)', () => {
  assert.deepEqual(targets('3k5/9/9/9/9/9/9/9/9/2B1K4 w - - 0 1', 'c0'), ['a2', 'e2']);
  assert.deepEqual(targets('3k5/9/9/9/9/9/9/9/3P5/2B1K4 w - - 0 1', 'c0'), ['a2']);
  assert.deepEqual(targets('3k5/9/9/9/9/2B6/9/9/9/4K4 w - - 0 1', 'c4'), ['a2', 'e2']);
});

test('advisor and general stay inside the palace', () => {
  assert.deepEqual(targets('3k5/9/9/9/9/9/9/9/9/3AK4 w - - 0 1', 'd0'), ['e1']);
  assert.deepEqual(targets('5k3/9/9/9/9/9/9/9/9/3K5 w - - 0 1', 'd0'), ['d1', 'e0']);
});

test('cannon moves like a rook but captures only over exactly one screen', () => {
  const fen = '3k5/9/9/9/1p7/9/1p7/9/1C7/4K4 w - - 0 1';
  // b1: b0 below; b2 empty; b3 is a pawn (screen), b5 is the pawn to capture.
  const list = targets(fen, 'b1');
  assert.ok(list.includes('b2'));
  assert.ok(list.includes('b5'), 'captures over one screen');
  assert.ok(!list.includes('b3'), 'cannot capture the screen itself');
  assert.ok(!list.includes('b4'), 'cannot move past the screen without capturing');
});

test('soldier moves forward only before the river, sideways after it', () => {
  assert.deepEqual(targets('4k4/9/9/9/9/9/4P4/9/9/3K5 w - - 0 1', 'e3'), ['e4']);
  assert.deepEqual(targets('4k4/9/9/9/4P4/9/9/9/9/3K5 w - - 0 1', 'e5'), ['d5', 'e6', 'f5']);
  assert.deepEqual(targets('3k5/9/9/9/9/4p4/9/9/9/4K4 b - - 0 1', 'e4'), ['d4', 'e3', 'f4']);
});

test('generals may not face each other on an open file (lộ mặt tướng)', () => {
  // Moving the only piece between the generals is illegal.
  const list = targets('4k4/9/9/9/9/9/9/9/9/3K5 w - - 0 1', 'd0');
  assert.ok(!list.includes('e0'), 'general cannot step onto the open file facing the enemy general');
  const g = game('4k4/9/9/9/4R4/9/9/9/9/4K4 w - - 0 1');
  assert.ok(!g.moves({ square: 'e5', verbose: true }).some(({ to }) => to[0] !== 'e'));
});

test('a move that leaves the own general in check is illegal', () => {
  const g = game('4k4/9/9/9/9/9/4r4/9/9/N3K4 w - - 0 1');
  assert.ok(g.inCheck());
  assert.throws(() => g.move({ from: 'a0', to: 'b2' }));
  assert.doesNotThrow(() => g.move({ from: 'e0', to: 'd0' }));
});

test('checkmate and no-move positions end the game as a loss for the side to move', () => {
  // Double rook mate: Black general on e9, rooks on the 9th and 8th ranks.
  const mate = game('R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1');
  assert.ok(mate.isCheckmate());
  assert.ok(mate.isGameOver());
  // Stalemated side (no legal moves, not in check) also loses: no draw by stalemate in xiangqi.
  const stuck = game('3k5/4P4/3P5/9/9/9/9/9/9/4K4 b - - 0 1');
  assert.equal(stuck.moves().length, 0);
  assert.ok(!stuck.inCheck());
  assert.ok(stuck.isStalemate());
  assert.ok(stuck.isGameOver());
});

test('move, undo and history keep the position consistent', () => {
  const g = game(START);
  const move = g.move({ from: 'h2', to: 'e2' });
  assert.equal(move.san, 'P2-5');
  assert.equal(g.turn(), 'b');
  g.move('h9g7');
  assert.deepEqual([...g.history()], ['P2-5', 'M8.7']);
  assert.equal(g.moveNumber(), 2);
  g.undo();
  g.undo();
  assert.equal(g.fen(), START);
});

test('Vietnamese notation: bình, tiến, thoái and front/back pieces', () => {
  const g = game(START);
  assert.equal(g.move({ from: 'b0', to: 'c2' }).san, 'M8.7');
  assert.equal(g.move({ from: 'b9', to: 'c7' }).san, 'M2.3');
  assert.equal(g.move({ from: 'a0', to: 'a1' }).san, 'X9.1');
  assert.equal(g.move({ from: 'h7', to: 'h3' }).san, 'P8.4');
  assert.equal(g.move({ from: 'a1', to: 'a0' }).san, 'X9/1');
  // Two red rooks on the same file: front and back.
  const t = game('3k5/9/9/9/9/R8/9/9/9/R3K4 w - - 0 1');
  assert.equal(t.move({ from: 'a4', to: 'a7' }).san, 'Xt.3');
  t.move({ from: 'd9', to: 'd8' });
  assert.equal(t.move({ from: 'a0', to: 'b0' }).san, 'Xs-8');
  // Elephant and advisor: number after the operator is the destination file.
  const e = game(START);
  assert.equal(e.move({ from: 'c0', to: 'e2' }).san, 'T7.5');
  assert.equal(e.move({ from: 'f9', to: 'e8' }).san, 'S6.5');
  assert.equal(e.move({ from: 'e0', to: 'e1' }).san, 'Tg5.1');
  assert.equal(e.move({ from: 'g6', to: 'g5' }).san, 'B7.1');
});

test('moves can be played by notation string and repetition is detected', () => {
  const g = game('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1');
  for (let i = 0; i < 2; i += 1) {
    g.move('a0a1');
    g.move('d9d8');
    g.move('a1a0');
    g.move('d8d9');
  }
  assert.ok(g.isThreefoldRepetition());
  assert.ok(g.isDraw());
  const h = game(START);
  h.move('P2-5');
  assert.deepEqual({ ...h.get('e2') }, { type: 'c', color: 'w' });
});

test('illegal input throws and leaves the board unchanged', () => {
  const g = game(START);
  assert.throws(() => g.move({ from: 'b0', to: 'b2' }));
  assert.throws(() => g.move('zz99'));
  assert.equal(g.fen(), START);
});

test('perft from the start position matches the published counts (1920, 79666)', () => {
  const count = run(`(() => {
    const g = new Xq();
    const perft = (depth) => {
      if (depth === 0) return 1;
      let total = 0;
      for (const [from, to] of g._legal()) {
        const captured = g._make(from, to);
        g._turn = g._turn === 'w' ? 'b' : 'w';
        total += perft(depth - 1);
        g._turn = g._turn === 'w' ? 'b' : 'w';
        g._unmake(from, to, captured);
      }
      return total;
    };
    return [perft(2), perft(3)];
  })()`);
  assert.deepEqual([...count], [1920, 79666]);
});
