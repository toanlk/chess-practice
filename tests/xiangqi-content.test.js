'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const run = load([
  'src/xiangqi/rules.js', 'src/xiangqi/engine.js', 'src/xiangqi/curriculum.js',
  'src/xiangqi/puzzle-data.js', 'src/xiangqi/puzzle-topics.js', 'src/xiangqi/openings.js',
]);

const lessons = run('xqChapters.flatMap((c) => c.lessons)');
const lessonExercises = run('xqChapters.flatMap((c) => c.lessons.flatMap((l) => l.exercises))');

// Plays the solution with the scripted replies; returns the final game or throws on an illegal move.
function playLine(exercise) {
  return run(`((ex) => {
    const g = new XiangqiRules.Xiangqi(ex.fen);
    if (ex.setup) g.move(ex.setup);
    ex.moves.forEach((move, i) => {
      g.move(move);
      if (i < ex.moves.length - 1) g.move(ex.replies?.[i] ?? ex.reply);
    });
    return { mate: g.isCheckmate(), over: g.isGameOver(), fen: g.fen() };
  })(${JSON.stringify(exercise)})`);
}

test('the course has five chapters and every lesson has exercises and a known piece', () => {
  assert.equal(run('xqChapters.length'), 5);
  assert.ok(lessons.length >= 20);
  for (const lesson of lessons) {
    assert.ok(lesson.exercises.length > 0, lesson.title);
    assert.ok('kabnrcp'.includes(lesson.piece), lesson.title);
  }
});

test('exercise ids are unique across lessons and puzzles', () => {
  const ids = [...lessonExercises.map(({ id }) => id), ...run('xqTopicExercises.map(({ id }) => id)')];
  assert.equal(new Set(ids).size, ids.length);
});

test('every lesson solution is legal with its replies, and mate goals end in checkmate', () => {
  for (const exercise of lessonExercises) {
    const result = playLine(exercise);
    if (/Chiếu hết/.test(exercise.goal)) assert.ok(result.mate, `${exercise.id} should end in mate`);
  }
});

test('mate-in-one lessons: the stored move is among the mating moves', () => {
  for (const exercise of lessonExercises.filter(({ goal }) => /Chiếu hết trong một nước/.test(goal))) {
    const mates = run(`XqEngine.mateMoves(${JSON.stringify(exercise.fen)}, 1)`).map(([f, t]) => f + t);
    const { from, to } = exercise.moves[0];
    assert.ok(mates.includes(from + to), exercise.id);
  }
});

test('every puzzle has a legal line and mate puzzles end in checkmate', () => {
  const exercises = run('xqTopicExercises');
  assert.ok(exercises.length >= 100, `only ${exercises.length} puzzles`);
  for (const exercise of exercises) {
    assert.ok(Number.isFinite(exercise.rating), exercise.id);
    const result = playLine(exercise);
    if (exercise.topic.startsWith('xqMate')) assert.ok(result.mate, `${exercise.id} should end in mate`);
  }
});

test('every puzzle that ends in mate has a single winning move at every step before the last', () => {
  const failures = JSON.parse(run(`JSON.stringify(xqTopicExercises.filter((e) => {
    // Mate puzzles, including endgame puzzles (≤10 pieces) whose line ends in mate.
    const game = new XiangqiRules.Xiangqi(e.fen);
    e.moves.forEach((move, index) => { game.move(move); if (e.replies[index]) game.move(e.replies[index]); });
    return game.isCheckmate();
  }).flatMap((exercise) => {
    const game = new XiangqiRules.Xiangqi(exercise.fen);
    const bad = [];
    exercise.moves.forEach((move, index) => {
      const depth = exercise.moves.length - index;
      // Any mating move is accepted on the last move (Player.givesMate); earlier moves must be the only forced win.
      const mates = depth === 1 ? [[move.from, move.to]] : XqEngine.mateMoves(game.fen(), depth);
      if (mates.length !== 1 || mates[0][0] !== move.from || mates[0][1] !== move.to) bad.push(exercise.id + ' move ' + (index + 1) + ': ' + mates.map((m) => m.join('')).join('|'));
      game.move(move);
      if (exercise.replies[index]) game.move(exercise.replies[index]);
    });
    return bad;
  }))`));
  assert.deepEqual(failures, []);
});

test('every move in the opening tree is legal and every node has a name', () => {
  const count = run(`(() => {
    let positions = 0;
    const walk = (game, node) => {
      positions += 1;
      if (!node.name) throw new Error('unnamed node after ' + game.history().join(' '));
      for (const child of node.moves ?? []) {
        game.move(child.san);
        walk(game, child);
        game.undo();
      }
    };
    walk(new XiangqiRules.Xiangqi(), XqOpenings.tree);
    return positions;
  })()`);
  assert.ok(count >= 40, `only ${count} positions`);
  assert.equal(run('XqOpenings.meta().positions'), count);
});
