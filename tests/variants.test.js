'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load, memoryStorage } = require('./load');

const run = load([
  'vendor/chess.js', 'src/exercises.js', 'src/curriculum.js', 'src/puzzle-data.js', 'src/puzzle-topics.js',
  'src/store.js', 'src/player.js', 'src/engine.js', 'src/coach.js', 'src/opening-data.js', 'src/openings.js',
  'src/xiangqi/rules.js', 'src/xiangqi/board.js', 'src/xiangqi/curriculum.js', 'src/xiangqi/puzzle-data.js',
  'src/xiangqi/puzzle-topics.js', 'src/xiangqi/engine.js', 'src/xiangqi/coach.js', 'src/xiangqi/openings.js',
  'src/variants.js',
]);

test('two packs with the same shape; chess keeps the old storage keys', () => {
  const packs = JSON.parse(run('JSON.stringify(Variants.all().map((p) => ({ id: p.id, key: p.progressKey, legacy: p.legacyKey, game: p.gameKey, keys: Object.keys(p).sort().join() })))'));
  assert.deepEqual(packs.map(({ id }) => id), ['chess', 'xiangqi']);
  assert.equal(packs[0].keys, packs[1].keys);
  assert.equal(packs[0].key, 'ky-tram-progress-v2');
  assert.equal(packs[0].legacy, 'ky-tram-progress-v1');
  assert.equal(packs[0].game, 'ky-tram-game-v1');
  assert.equal(packs[1].key, 'ky-tram-xiangqi-progress-v1');
  assert.equal(packs[1].legacy, null);
  assert.equal(packs[1].game, 'ky-tram-xiangqi-game-v1');
});

test('the stored choice defaults to chess and survives a reload', () => {
  run('globalThis.mem = null');
  const storage = memoryStorage();
  run('globalThis.read = (s) => Variants.stored(s); globalThis.save = (s, id) => Variants.remember(s, id);');
  assert.equal(run('read')(storage), 'chess');
  run('save')(storage, 'xiangqi');
  assert.equal(storage.data.get('ky-tram-variant'), 'xiangqi');
  assert.equal(run('read')(storage), 'xiangqi');
  storage.data.set('ky-tram-variant', 'nonsense');
  assert.equal(run('read')(storage), 'chess');
  assert.equal(run('read')(null), 'chess');
});

test('switching keeps the tab and leaves deep screens for the tab root', () => {
  const root = run('Variants.rootHash');
  assert.equal(root('#hom-nay'), '#hom-nay');
  assert.equal(root('#hom-nay/puzzle'), '#hom-nay');
  assert.equal(root('#hoc/2/1'), '#hoc');
  assert.equal(root('#puzzles/fork'), '#puzzles');
  assert.equal(root('#choi/huan-luyen'), '#choi');
  assert.equal(root('#ho-so'), '#ho-so');
  assert.equal(root(''), '#hom-nay');
});

test('progress is separate per game: chess progress is untouched by xiangqi saves', () => {
  const storage = memoryStorage({ 'ky-tram-progress-v2': JSON.stringify({ solved: ['learn-rook'], rating: 742 }) });
  const result = run(`((storage) => {
    const xq = Variants.get('xiangqi');
    const state = Store.load(storage, xq.knownIds, '2026-12-19', xq.progressKey, xq.legacyKey);
    Store.markSolved(state, 'xq-learn-rook', '2026-12-19');
    Store.save(storage, state, xq.progressKey);
    const chess = Store.load(storage, Variants.get('chess').knownIds, '2026-12-19');
    const again = Store.load(storage, xq.knownIds, '2026-12-19', xq.progressKey, xq.legacyKey);
    return { chessSolved: [...chess.solved], chessRating: chess.rating, xqSolved: [...again.solved], xqRating: again.rating };
  })`)(storage);
  const plain = JSON.parse(JSON.stringify(result));
  Object.assign(result, plain);
  assert.deepEqual(result.chessSolved, ['learn-rook']);
  assert.equal(result.chessRating, 742);
  assert.deepEqual(result.xqSolved, ['xq-learn-rook']);
  assert.equal(result.xqRating, 600);
  assert.ok(storage.data.has('ky-tram-progress-v2'));
});

test('xiangqi board renders 90 intersections with river and palace lines', () => {
  const html = run(`XqBoard.render(Player.createSession(xqChapters[0].lessons[0].exercises[0], XiangqiRules.Xiangqi))`);
  assert.equal((html.match(/data-square=/g) || []).length, 90);
  assert.match(html, /Sở hà/);
  assert.match(html, /class="xq-piece red"/);
});
