'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load(['vendor/chess.js', 'src/openings.js']);
const Openings = run('Openings');
const Chess = run('ChessRules.Chess');
const plain = (value) => JSON.parse(JSON.stringify(value));

const start = new Chess().fen();
const afterE4 = (() => { const g = new Chess(); g.move('e4'); return g.fen(); })();

test('without data the explorer reports it is unavailable', () => {
  assert.equal(Openings.available(), false);
  assert.equal(Openings.lookup(start), null);
  assert.equal(Openings.grade(start, 'e4'), null);
});

test('lookup, names, percentages and grading on a small tree', () => {
  run(`globalThis.openingData = { meta: { source: 'test' }, positions: {
    ${JSON.stringify(Openings.key(start))}: [450, 50, 500, '', '', [['d4', 100, 20, 80], ['e4', 300, 20, 280], ['c4', 50, 10, 50]]],
    ${JSON.stringify(Openings.key(afterE4))}: [300, 20, 280, 'B00', "King's Pawn Game", [['e5', 150, 10, 140], ['c5', 100, 5, 95]]],
  } };`);
  assert.equal(Openings.available(), true);
  const root = Openings.lookup(start);
  assert.equal(root.total, 1000);
  assert.deepEqual(plain(root.moves.map(({ san }) => san)), ['e4', 'd4', 'c4']);
  root.moves.forEach(({ percent }) => assert.equal(percent.reduce((a, b) => a + b, 0), 100));
  // Move counters are ignored in the key.
  assert.equal(Openings.lookup(afterE4.replace(/ 0 1$/, ' 5 9')).eco, 'B00');
  assert.deepEqual(plain(Openings.name([start, afterE4])), { name: "King's Pawn Game", eco: 'B00' });
  assert.equal(Openings.name([start]), null);
  assert.equal(Openings.grade(start, 'e4').verdict, 'best');
  const listed = Openings.grade(start, 'c4');
  assert.equal(listed.verdict, 'listed');
  assert.equal(listed.rank, 3);
  assert.equal(listed.top.san, 'e4');
  assert.equal(Openings.grade(start, 'h4').verdict, 'rare');
});

test('percentages add up to 100', () => {
  assert.deepEqual(plain(Openings.percentages(1, 1, 1)), [34, 33, 33]);
  assert.deepEqual(plain(Openings.percentages(0, 0, 0)), [0, 0, 0]);
  assert.deepEqual(plain(Openings.percentages(492, 61, 447)), [49, 6, 45]);
});
