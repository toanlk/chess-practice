'use strict';

// Builds src/xiangqi/puzzle-data.js from games the engine plays against itself.
// Only positions with a single, engine-proven solution are kept:
//   mateIn1/2/3  every attacker move checks, the last one mates, and the first move is the only one that does;
//   capture      one capture wins at least a minor piece and no other move comes close;
//   check        a check that wins material two moves later;
//   tactic       a quiet move that wins material two moves later;
//   endgame      any of the above with at most 10 pieces on the board.
// Usage: node tools/build-xiangqi-puzzles.js [--games 400] [--seed 1]
// Deterministic for a given seed. No network access.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = vm.createContext({ console });
for (const file of ['src/xiangqi/rules.js', 'src/xiangqi/engine.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { XiangqiRules, XqEngine } = vm.runInContext('({ XiangqiRules, XqEngine })', context);
const { Xiangqi } = XiangqiRules;

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? Number(args[index + 1]) : fallback;
};
const GAMES = option('games', 400);
let seed = option('seed', 1) >>> 0;

const TARGET = { mateIn1: 90, mateIn2: 90, mateIn3: 45, capture: 70, check: 50, tactic: 50, endgame: 50 };
const found = Object.fromEntries(Object.keys(TARGET).map((topic) => [topic, []]));
const seen = new Set();

function rng() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function hash(text) {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

const uci = ([from, to]) => from + to;
const pieces = (fen) => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
const full = (topic) => found[topic].length >= TARGET[topic];

function add(topic, fen, line, rating) {
  const key = fen.split(' ').slice(0, 2).join(' ');
  if (seen.has(key)) return false;
  const bucket = pieces(fen) <= 10 && !full('endgame') ? 'endgame' : topic;
  if (full(bucket)) return false;
  seen.add(key);
  found[bucket].push([`xq-${hash(key).toString(36)}`, fen, line.join(' '), Math.round(rating)]);
  return true;
}

// Plays a checking-mate line with the most stubborn defence; returns the move list.
// Before the last move, the player's move must be the only forced mate (checking or quiet), or another winning move would
// be marked wrong. On the last move any mate is accepted by the player, so the first checking mate is enough.
function mateLine(fen, n) {
  const game = new Xiangqi(fen);
  const line = [];
  for (let step = n; step >= 1; step -= 1) {
    const mates = XqEngine.checkMateMoves(game.fen(), step);
    if (!mates.length || (step > 1 && XqEngine.mateMoves(game.fen(), step).length !== 1)) return null;
    const first = mates[0];
    game.move({ from: first[0], to: first[1] });
    line.push(uci(first));
    if (game.isCheckmate()) return line;
    const reply = XqEngine.stubbornReply(game.fen(), step - 1);
    game.move({ from: reply[0], to: reply[1] });
    line.push(uci(reply));
  }
  return game.isCheckmate() ? line : null;
}

function tryMate(fen) {
  for (let n = 1; n <= 3; n += 1) {
    const moves = XqEngine.checkMateMoves(fen, n);
    if (moves.length === 0) continue;
    if (moves.length > 1) return true; // several solutions: not a puzzle, and no point looking deeper
    const topic = `mateIn${n}`;
    if (full(topic) && (pieces(fen) > 10 || full('endgame'))) return true;
    const line = mateLine(fen, n);
    if (!line) return true;
    const checks = new Xiangqi(fen).moves({ verbose: true }).length;
    add(topic, fen, line, 500 + n * 300 + Math.min(checks, 40) * 6 + (hash(fen) % 60));
    return true;
  }
  return false;
}

// Material puzzles: a clearly best move that wins at least 300 centipawns over the static score.
function tryMaterial(fen) {
  if (full('capture') && full('check') && full('tactic') && full('endgame')) return;
  const scored = XqEngine.analyse(fen, { depth: 2, timeMs: 400 });
  if (scored.length < 3) return;
  const game = new Xiangqi(fen);
  const side = game.turn();
  const stand = XqEngine.evaluate(fen) * (side === 'w' ? 1 : -1);
  const [best, second] = scored;
  if (Math.abs(best.score) > XqEngine.MATE - 1000) return;
  if (best.score - stand < 300 || best.score - second.score < 250) return;
  const first = game.move({ from: best.from, to: best.to });
  // A simple capture of an undefended piece.
  if (first.captured) {
    add('capture', fen, [best.from + best.to], 650 + Math.min(best.score - stand, 600) / 3 + (hash(fen) % 50));
    return;
  }
  // Two-step tactic: the opponent's best reply, then a capture that cashes in.
  const reply = XqEngine.analyse(game.fen(), { depth: 2, timeMs: 400 })[0];
  if (!reply) return;
  game.move({ from: reply.from, to: reply.to });
  const finish = XqEngine.analyse(game.fen(), { depth: 2, timeMs: 400 });
  if (finish.length < 2 || finish[0].score - finish[1].score < 200) return;
  const cash = new Xiangqi(game.fen()).move({ from: finish[0].from, to: finish[0].to });
  if (!cash.captured) return;
  const topic = isCheck(fen, best) ? 'check' : 'tactic';
  add(topic, fen, [best.from + best.to, reply.from + reply.to, finish[0].from + finish[0].to],
    (topic === 'check' ? 950 : 1150) + Math.min(best.score - stand, 600) / 3 + (hash(fen) % 80));
}

function isCheck(fen, move) {
  const game = new Xiangqi(fen);
  game.move({ from: move.from, to: move.to });
  return game.inCheck();
}

function playGame() {
  const game = new Xiangqi();
  const opening = 2 + Math.floor(rng() * 6);
  for (let ply = 0; ply < 180 && !game.isGameOver(); ply += 1) {
    const fen = game.fen();
    if (ply >= 10) {
      if (!tryMate(fen) && ply % 2 === 0) tryMaterial(fen);
    }
    let move;
    if (ply < opening) {
      const list = game.moves({ verbose: true });
      move = list[Math.floor(rng() * list.length)];
    } else {
      move = XqEngine.bestMove(fen, rng() < 0.7 ? 'easy' : 'medium', rng, { timeMs: 300 });
    }
    game.move({ from: move.from, to: move.to });
  }
}

const started = Date.now();
for (let index = 0; index < GAMES; index += 1) {
  playGame();
  if (Object.keys(TARGET).every(full)) break;
  if (index % 10 === 9) {
    const counts = Object.entries(found).map(([topic, list]) => `${topic} ${list.length}`).join(', ');
    console.error(`${index + 1} ván · ${Math.round((Date.now() - started) / 1000)} s · ${counts}`);
  }
}

// Easier puzzles first inside each topic, like the chess topics.
Object.values(found).forEach((list) => list.sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0])));
const body = Object.entries(found)
  .map(([topic, list]) => `  ${topic}: [\n${list.map((entry) => `    ${JSON.stringify(entry)},`).join('\n')}\n  ],`)
  .join('\n');
const output = `'use strict';

// Generated by tools/build-xiangqi-puzzles.js from engine self-play (seed ${option('seed', 1)}). Do not edit by hand.
// Fields: id, FEN (side to move solves), UCI line (player, reply, player, …), rating.
const xqPuzzleData = {
${body}
};
`;
fs.writeFileSync(path.join(root, 'src/xiangqi/puzzle-data.js'), output);
console.error(`Đã ghi ${Object.values(found).reduce((sum, list) => sum + list.length, 0)} puzzle.`);
