'use strict';

// The cờ tướng practice game against coach Mirai: same API as Coach (src/coach.js), with xiangqi rules,
// XqEngine and comments about xiangqi principles. No DOM access, so tests can load it in Node.
const XqCoach = (() => {
  const { Xiangqi, NAMES: names } = XiangqiRules;
  const NAME = typeof Coach !== 'undefined' ? Coach.NAME : 'Mirai';
  const LABELS = {
    best: 'Tốt nhất', good: 'Tốt', inaccuracy: 'Thiếu chính xác', mistake: 'Sai lầm',
  };
  const LEVEL_NAMES = { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' };
  const value = { p: 1, a: 2, b: 2, n: 4, c: 4.5, r: 9, k: 100 };
  const REVIEW_DEPTH = 2;
  const capital = (text) => text[0].toUpperCase() + text.slice(1);

  function pick(lines, seed) {
    return lines[Math.abs(seed) % lines.length];
  }

  function newGame({ color = 'w', level = 'medium' } = {}) {
    return {
      color: color === 'b' ? 'b' : 'w',
      level: LEVEL_NAMES[level] ? level : 'medium',
      game: new Xiangqi(),
      log: [], // one entry per player move: { san, label, text, reply }
      takebacks: 0,
      hints: 0,
      resigned: false,
      lastMove: null,
    };
  }

  function status(state) {
    const { game } = state;
    if (state.resigned) return { over: true, result: 'loss', reason: 'Bạn xin thua' };
    if (game.isCheckmate()) {
      return { over: true, result: game.turn() === state.color ? 'loss' : 'win', reason: 'Chiếu hết' };
    }
    // No legal move is a loss in xiangqi, even without check.
    if (game.isStalemate()) {
      return { over: true, result: game.turn() === state.color ? 'loss' : 'win', reason: 'Hết nước đi' };
    }
    if (game.isThreefoldRepetition()) return { over: true, result: 'draw', reason: 'Lặp lại thế cờ ba lần' };
    if (game.isDrawByMoveLimit()) return { over: true, result: 'draw', reason: '60 nước mỗi bên không ăn quân' };
    if (game.isInsufficientMaterial()) return { over: true, result: 'draw', reason: 'Không còn quân tấn công' };
    return { over: false };
  }

  function playerToMove(state) {
    return !status(state).over && state.game.turn() === state.color;
  }

  function coachToMove(state) {
    return !status(state).over && state.game.turn() !== state.color;
  }

  // ---- Board facts used by the comments ----
  function weakPieces(game, color) {
    const enemy = color === 'w' ? 'b' : 'w';
    const found = [];
    for (const row of game.board()) {
      for (const piece of row) {
        if (!piece || piece.color !== color || piece.type === 'k') continue;
        const attackers = game.attackers(piece.square, enemy);
        if (!attackers.length) continue;
        const defended = game.attackers(piece.square, color).length > 0;
        const cheapest = Math.min(...attackers.map((square) => value[game.get(square).type]));
        if (!defended || cheapest < value[piece.type]) found.push({ ...piece, undefended: !defended });
      }
    }
    return found.sort((a, b) => value[b.type] - value[a.type]);
  }

  const backRank = (color) => (color === 'w' ? '0' : '9');
  const crossed = (color, square) => (color === 'w' ? Number(square[1]) >= 5 : Number(square[1]) <= 4);

  // ---- Review of a player move ----
  function classify(loss) {
    if (loss < 30) return 'best';
    if (loss < 90) return 'good';
    if (loss < 200) return 'inaccuracy';
    return 'mistake';
  }

  function openingNote(before, move, history) {
    if (before.moveNumber() > 8 || move.captured || before.inCheck()) return null;
    if (move.piece === 'k' || move.piece === 'a') {
      return 'Đi tướng, sĩ sớm không giúp ra quân. Ưu tiên ra xe, lên mã, đặt pháo.';
    }
    const earlier = history.filter((item) => item.color === move.color);
    if (move.piece !== 'p' && earlier.some((item) => item.to === move.from) && before.moveNumber() <= 6) {
      return 'Trong khai cuộc, đừng đi một quân hai lần khi xe, mã còn chưa ra.';
    }
    return null;
  }

  function praise(before, move, after, seed) {
    if (after.inCheck()) return 'Chiếu! Đối thủ buộc phải lo cho tướng trước.';
    if (move.captured) return `Ăn ${names[move.captured]} ở ${move.to} — đúng lúc.`;
    if (before.moveNumber() <= 8) {
      if (move.piece === 'r' && move.from[1] === backRank(move.color) && 'ai'.includes(move.from[0])) {
        return 'Ra xe sớm — đúng nguyên tắc khai cuộc.';
      }
      if (move.piece === 'n' && move.from[1] === backRank(move.color)) {
        return pick(['Lên mã sớm, quân nào cũng nên có việc làm.', 'Mã ra để giữ tốt và chuẩn bị tấn công.'], seed);
      }
      if (move.piece === 'c' && move.to[0] === 'e') return 'Pháo vào cột giữa, nhắm thẳng tốt đầu và tướng đối phương.';
    }
    if (move.piece === 'p' && crossed(move.color, move.to) && !crossed(move.color, move.from)) {
      return 'Tốt qua sông, giờ đi được cả sang ngang.';
    }
    return pick(['Nước đi chắc chắn.', 'Giữ thế cờ ổn định.', 'Nước hợp lý, không để lại điểm yếu.'], seed);
  }

  function criticism(after, move, best, playerColor) {
    if (best.score > XqEngine.MATE - 100) return `Có nước dẫn tới chiếu hết: ${best.san}.`;
    const weak = weakPieces(after, playerColor);
    if (weak.length) {
      const piece = weak[0];
      return piece.undefended
        ? `${capital(names[piece.type])} ở ${piece.square} không được bảo vệ — đối thủ có thể ăn miễn phí.`
        : `${capital(names[piece.type])} ở ${piece.square} đang bị một quân rẻ hơn tấn công.`;
    }
    if (best.captured && !move.captured) return `Bạn bỏ lỡ ${best.san} — có quân để ăn.`;
    return `Nước tốt hơn là ${best.san}.`;
  }

  // Returns the review of a move before it is played: { label, text, best }.
  function review(state, input) {
    const before = new Xiangqi(state.game.fen());
    const history = state.game.history({ verbose: true });
    const scored = XqEngine.analyse(before.fen(), { depth: REVIEW_DEPTH });
    const best = scored[0];
    best.captured = before.get(best.to)?.type;
    const played = scored.find((item) => item.from === input.from && item.to === input.to);
    const after = new Xiangqi(before.fen());
    const move = after.move(input);
    const loss = played ? Math.max(0, best.score - played.score) : 0;
    const label = played === best ? 'best' : classify(loss);
    const seed = history.length;
    let text;
    if (after.isCheckmate()) text = 'Chiếu hết! Một đòn kết thúc thật gọn.';
    else if (label === 'inaccuracy' || label === 'mistake') text = criticism(after, move, best, state.color);
    else {
      text = praise(before, move, after, seed);
      if (label === 'good' && best.san !== move.san) text += ` Mạnh hơn một chút là ${best.san}.`;
    }
    const note = openingNote(before, move, history);
    if (note && label !== 'best') text += ` ${note}`;
    return { label, title: LABELS[label], text, best: best.san };
  }

  // ---- Moves ----
  function legal(state, input) {
    return state.game.moves({ verbose: true }).some((move) => move.from === input.from && move.to === input.to);
  }

  function playerMove(state, input) {
    if (!playerToMove(state) || !legal(state, input)) return { status: 'illegal' };
    const result = review(state, input);
    const move = state.game.move(input);
    state.lastMove = move;
    state.log.push({ san: move.san, label: result.label, text: result.text, reply: null });
    return { status: 'ok', move, review: result };
  }

  function replyText(state, move) {
    const after = state.game;
    if (after.isCheckmate()) return 'Chiếu hết. Cô thắng ván này — bấm “Đi lại” để thử cách khác nhé.';
    if (after.isStalemate()) return `Cô đi ${move.san}. Bạn hết nước đi — trong cờ tướng như vậy là thua.`;
    if (after.inCheck()) return `Cô đi ${move.san} và chiếu! Hãy che, ăn quân chiếu hoặc đưa tướng tránh.`;
    if (move.captured) return `Cô đi ${move.san}, ăn ${names[move.captured]} ở ${move.to}.`;
    const threatened = weakPieces(after, state.color)
      .find((piece) => after.attackers(piece.square, move.color).includes(move.to));
    if (threatened) return `Cô đi ${move.san}, nhắm vào ${names[threatened.type]} ở ${threatened.square} của bạn.`;
    if (after.moveNumber() <= 8 && (move.piece === 'n' || move.piece === 'r')) return `Cô đi ${move.san}: cô cũng ra quân.`;
    if (after.moveNumber() <= 8 && move.piece === 'c' && move.to[0] === 'e') return `Cô đi ${move.san}: pháo đầu nhắm cột giữa.`;
    return `Cô đi ${move.san}.`;
  }

  function coachMove(state, rng = Math.random) {
    if (!coachToMove(state)) return null;
    const choice = XqEngine.bestMove(state.game.fen(), state.level, rng);
    const move = state.game.move({ from: choice.from, to: choice.to });
    state.lastMove = move;
    const text = replyText(state, move);
    const entry = state.log[state.log.length - 1];
    if (entry && !entry.reply) entry.reply = { san: move.san, text };
    return { move, text };
  }

  function canTakeback(state) {
    return state.resigned || state.log.length > 0;
  }

  function takeback(state) {
    if (!canTakeback(state)) return false;
    if (state.resigned) {
      state.resigned = false;
      state.takebacks += 1;
      return true;
    }
    const { game } = state;
    while (game.history().length && game.turn() === state.color) game.undo();
    game.undo();
    state.log.pop();
    state.takebacks += 1;
    state.lastMove = game.history({ verbose: true }).at(-1) ?? null;
    return true;
  }

  function resign(state) {
    if (status(state).over) return false;
    state.resigned = true;
    return true;
  }

  function hint(state) {
    if (!playerToMove(state)) return null;
    const best = XqEngine.analyse(state.game.fen(), { depth: REVIEW_DEPTH })[0];
    state.hints += 1;
    return { square: best.from, text: `Thử tìm nước cho ${names[state.game.get(best.from).type]} ở ${best.from}.` };
  }

  function summary(state) {
    const counts = { best: 0, good: 0, inaccuracy: 0, mistake: 0 };
    state.log.forEach(({ label }) => { counts[label] += 1; });
    return counts;
  }

  // Moves are stored as coordinates (h2e2): the Vietnamese notation depends on the position.
  function serialize(state) {
    return {
      color: state.color,
      level: state.level,
      moves: state.game.history({ verbose: true }).map(({ lan }) => lan),
      log: state.log,
      takebacks: state.takebacks,
      hints: state.hints,
      resigned: state.resigned,
    };
  }

  function restore(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.moves)) return null;
    const state = newGame(data);
    try {
      data.moves.forEach((lan) => state.game.move(lan));
    } catch {
      return null;
    }
    state.log = Array.isArray(data.log) ? data.log.filter((entry) => LABELS[entry?.label]) : [];
    state.takebacks = Number(data.takebacks) || 0;
    state.hints = Number(data.hints) || 0;
    state.resigned = data.resigned === true;
    state.lastMove = state.game.history({ verbose: true }).at(-1) ?? null;
    return state;
  }

  return {
    NAME, LABELS, LEVEL_NAMES,
    newGame, status, playerToMove, coachToMove, playerMove, coachMove,
    canTakeback, takeback, resign, hint, summary, serialize, restore, review,
  };
})();
