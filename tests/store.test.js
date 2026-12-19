'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load, memoryStorage } = require('./load');

const run = load(['src/store.js']);
const Store = run('Store');
const today = '2026-12-19';
// Values created inside the vm context have other prototypes; compare them as plain JSON.
const plain = (value) => JSON.parse(JSON.stringify(value));

test('migrates version 1 solved ids without deleting the old key', () => {
  const storage = memoryStorage({ [Store.LEGACY_KEY]: JSON.stringify(['learn-rook', 'gone', 'lichess-1']) });
  const state = Store.load(storage, ['learn-rook', 'lichess-1', 'learn-bishop'], today);
  assert.deepEqual([...state.solved].sort(), ['learn-rook', 'lichess-1']);
  assert.equal(state.rating, 600);
  assert.ok(Store.save(storage, state));
  assert.ok(storage.data.has(Store.LEGACY_KEY));
  const again = Store.load(storage, ['learn-rook', 'lichess-1'], today);
  assert.deepEqual([...again.solved].sort(), ['learn-rook', 'lichess-1']);
});

test('version 2 wins over version 1', () => {
  const storage = memoryStorage({
    [Store.LEGACY_KEY]: JSON.stringify(['a']),
    [Store.KEY]: JSON.stringify({ solved: ['b'], rating: 700, rated: ['b'], days: [today], createdAt: '2026-11-02' }),
  });
  const state = Store.load(storage, ['a', 'b'], today);
  assert.deepEqual([...state.solved], ['b']);
  assert.equal(state.rating, 700);
  assert.equal(state.createdAt, '2026-11-02');
});

test('broken or blocked storage gives a fresh state and save reports failure', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const state = Store.load(blocked, ['a'], today);
  assert.equal(state.solved.size, 0);
  assert.equal(Store.save(blocked, state), false);
  assert.doesNotThrow(() => Store.clear(blocked));
  const garbage = memoryStorage({ [Store.KEY]: '{not json' });
  assert.equal(Store.load(garbage, ['a'], today).rating, 600);
});

test('first-try rating moves up on a win, down on a loss, and only once per puzzle', () => {
  const state = Store.load(memoryStorage(), [], today);
  const easy = { id: 'p1', rating: 600 };
  const up = Store.ratePuzzle(state, easy, true, today);
  assert.equal(up, 16);
  assert.equal(state.rating, 616);
  assert.equal(Store.ratePuzzle(state, easy, true, today), 0);
  const down = Store.ratePuzzle(state, { id: 'p2', rating: 616 }, false, today);
  assert.equal(down, -16);
  assert.equal(state.rating, 600);
  assert.deepEqual(plain(state.firstTry), { solved: 1, total: 2 });
  assert.deepEqual(plain(state.history).map(([, rating]) => rating), [600, 616, 600]);
  assert.deepEqual(plain(state.days), [today]);
});

test('lessons and already solved puzzles never change rating', () => {
  const state = Store.load(memoryStorage(), [], today);
  assert.equal(Store.ratePuzzle(state, { id: 'learn-rook' }, true, today), 0);
  state.solved.add('old');
  assert.equal(Store.ratePuzzle(state, { id: 'old', rating: 900 }, true, today), 0);
  assert.equal(state.rating, 600);
});

test('streaks and week days', () => {
  const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-17', '2026-12-18'];
  assert.equal(Store.currentStreak(days, today), 2);
  assert.equal(Store.currentStreak([...days, today], today), 3);
  assert.equal(Store.currentStreak(['2026-12-16'], today), 0);
  assert.equal(Store.bestStreak(days), 3);
  assert.deepEqual(plain(Store.weekDays(today)), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', today, '2026-12-20']);
  assert.equal(Store.shiftDate('2026-12-31', 1), '2027-01-01');
});

test('daily puzzle stays fixed for the day and changes with the date', () => {
  const exercises = Array.from({ length: 200 }, (_, index) => ({ id: `p${index}`, rating: 400 + index * 5 }));
  const state = Store.load(memoryStorage(), [], today);
  const first = Store.dailyPuzzle(state, exercises, today);
  assert.ok(Math.abs(first.rating - 600) <= 150);
  state.rating = 1200;
  state.solved.add(first.id);
  assert.equal(Store.dailyPuzzle(state, exercises, today).id, first.id);
  const tomorrow = Store.dailyPuzzle(state, exercises, '2026-12-20');
  assert.equal(state.daily.date, '2026-12-20');
  assert.notEqual(tomorrow.id, first.id);
  assert.ok(Math.abs(tomorrow.rating - 1200) <= 150);
});

test('recordPractice counts the day without touching rating or solved puzzles', () => {
  const state = Store.load(null, ['learn-rook'], today);
  state.solved.add('learn-rook');
  const before = plain({ rating: state.rating, rated: [...state.rated], firstTry: state.firstTry, history: state.history, solved: [...state.solved] });
  Store.recordPractice(state, today);
  Store.recordPractice(state, today);
  assert.deepEqual(plain(state.days), [today]);
  assert.deepEqual(plain({ rating: state.rating, rated: [...state.rated], firstTry: state.firstTry, history: state.history, solved: [...state.solved] }), before);
  assert.equal(Store.currentStreak(state.days, today), 1);
});

test('a custom key keeps a second game separate; default keys are unchanged', () => {
  const storage = memoryStorage({ [Store.LEGACY_KEY]: JSON.stringify(['learn-rook']) });
  const xq = Store.load(storage, ['xq-learn-rook', 'learn-rook'], today, 'ky-tram-xiangqi-progress-v1', null);
  assert.equal(xq.solved.size, 0, 'the legacy chess key is not read for xiangqi');
  Store.markSolved(xq, 'xq-learn-rook', today);
  Store.save(storage, xq, 'ky-tram-xiangqi-progress-v1');
  assert.ok(!storage.data.has(Store.KEY));
  const chess = Store.load(storage, ['learn-rook', 'xq-learn-rook'], today);
  assert.deepEqual(plain([...chess.solved]), ['learn-rook']);
  Store.clear(storage, 'ky-tram-xiangqi-progress-v1', null);
  assert.ok(!storage.data.has('ky-tram-xiangqi-progress-v1'));
  assert.ok(storage.data.has(Store.LEGACY_KEY), 'clearing xiangqi leaves chess data');
  Store.clear(storage);
  assert.ok(!storage.data.has(Store.LEGACY_KEY));
});
