'use strict';

// One pack per game (cờ vua, cờ tướng). main.js, Views and Play read the active pack instead of globals.
// Every pack has the same shape; the chess pack only wraps the existing modules. No DOM access.
const Variants = (() => {
  const KEY = 'ky-tram-variant';

  function chessPack() {
    const lessonExercises = chapters.flatMap(({ lessons }) => lessons.flatMap(({ exercises }) => exercises));
    return {
      id: 'chess',
      name: 'Cờ vua',
      Rules: ChessRules.Chess,
      chapters,
      puzzleGroups,
      puzzleTopics,
      topicExercises,
      knownIds: [...puzzles, ...topicExercises, ...lessonExercises].map(({ id }) => id),
      symbols: Player.symbols,
      pieceNames: Player.pieceNames,
      sides: { w: 'Trắng', b: 'Đen' },
      sideSymbols: { w: '♔', b: '♚' },
      icons: { brand: '♞', king: '♚', lesson: '♞', puzzle: '♛', streak: '♜', chapter: '♚', coach: '♛', explorer: '♝' },
      tabIcons: ['♚', '♞', '♝', '♛'],
      boardClass: '',
      renderBoard: Player.renderBoard,
      Coach,
      Openings,
      progressKey: Store.KEY,
      legacyKey: Store.LEGACY_KEY,
      gameKey: 'ky-tram-game-v1',
    };
  }

  function xiangqiPack() {
    const lessonExercises = xqChapters.flatMap(({ lessons }) => lessons.flatMap(({ exercises }) => exercises));
    const red = XiangqiRules.GLYPHS.w;
    return {
      id: 'xiangqi',
      name: 'Cờ tướng',
      Rules: XiangqiRules.Xiangqi,
      chapters: xqChapters,
      puzzleGroups: xqPuzzleGroups,
      puzzleTopics: xqPuzzleTopics,
      topicExercises: xqTopicExercises,
      knownIds: [...xqTopicExercises, ...lessonExercises].map(({ id }) => id),
      symbols: red,
      pieceNames: XiangqiRules.NAMES,
      sides: { w: 'Đỏ', b: 'Đen' },
      sideSymbols: { w: '帥', b: '將' },
      icons: { brand: red.k, king: red.k, lesson: red.n, puzzle: red.c, streak: red.r, chapter: red.k, coach: red.c, explorer: red.n },
      tabIcons: [red.k, red.n, red.c, red.r],
      boardClass: ' xq-board',
      renderBoard: XqBoard.render,
      Coach: XqCoach,
      Openings: XqOpenings,
      progressKey: 'ky-tram-xiangqi-progress-v1',
      legacyKey: null,
      gameKey: 'ky-tram-xiangqi-game-v1',
    };
  }

  let packs = null;

  function all() {
    if (!packs) packs = [chessPack(), xiangqiPack()];
    return packs;
  }

  function get(id) {
    return all().find((pack) => pack.id === id) ?? all()[0];
  }

  function other(id) {
    return all().find((pack) => pack.id !== id);
  }

  function stored(storage) {
    try {
      return get(storage?.getItem(KEY)).id;
    } catch {
      return 'chess';
    }
  }

  function remember(storage, id) {
    try {
      storage?.setItem(KEY, id);
    } catch {
      // The choice still holds for this visit.
    }
  }

  // Switching game keeps the tab but leaves an exercise, game or explorer for the tab's main screen.
  function rootHash(hash) {
    const tab = /^#(hom-nay|hoc|puzzles|choi|ho-so)(?:\/|$)/.exec(hash)?.[1];
    return tab ? `#${tab}` : '#hom-nay';
  }

  return { KEY, all, get, other, stored, remember, rootHash };
})();
