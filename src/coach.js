'use strict';

// The practice game against coach Mirai: game state, takebacks, results and the coach's comments.
// No DOM access, so tests can load it in Node.
const Coach = (() => {
  const { Chess } = ChessRules;
  const NAME = 'Mirai';
  const LABELS = {
    best: 'Tốt nhất', good: 'Tốt', inaccuracy: 'Thiếu chính xác', mistake: 'Sai lầm',
  };
  const LEVEL_NAMES = { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' };
  const names = { k: 'vua', q: 'hậu', r: 'xe', b: 'tượng', n: 'mã', p: 'tốt' };
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const REVIEW_DEPTH = 2;

  function pick(lines, seed) {
    return lines[Math.abs(seed) % lines.length];
  }

  function newGame({ color = 'w', level = 'medium' } = {}) {
    return {
      color: color === 'b' ? 'b' : 'w',
      level: LEVEL_NAMES[level] ? level : 'medium',
      game: new Chess(),
      log: [], // one entry per player move: { san, label, text, reply }
      takebacks: 0,
      hints: 0,
      resigned: false,
      lastMove: null,
    };
  }

  function playerToMove(state) {
    return !status(state).over && state.game.turn() === state.color;
  }

  function coachToMove(state) {
    return !status(state).over && state.game.turn() !== state.color;
  }

  function status(state) {
    const { game } = state;
    if (state.resigned) return { over: true, result: 'loss', reason: 'Bạn xin thua' };
    if (game.isCheckmate()) {
      return { over: true, result: game.turn() === state.color ? 'loss' : 'win', reason: 'Chiếu hết' };
    }
    if (game.isStalemate()) return { over: true, result: 'draw', reason: 'Hết nước đi (hòa pat)' };
    if (game.isInsufficientMaterial()) return { over: true, result: 'draw', reason: 'Không đủ quân để chiếu hết' };
    if (game.isThreefoldRepetition()) return { over: true, result: 'draw', reason: 'Lặp lại thế cờ ba lần' };
    if (game.isDrawByFiftyMoves()) return { over: true, result: 'draw', reason: '50 nước không bắt quân, không đi tốt' };
    return { over: false };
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

  function isOpening(game) {
    return game.moveNumber() <= 10;
  }

  // ---- Review of a player move ----
  function classify(loss) {
    if (loss < 30) return 'best';
    if (loss < 90) return 'good';
    if (loss < 200) return 'inaccuracy';
    return 'mistake';
  }

  function openingNote(before, move, history) {
    if (before.moveNumber() > 10) return null;
    if (move.piece === 'q' && before.moveNumber() <= 6 && !move.captured) {
      return 'Đưa hậu ra sớm dễ bị quân nhẹ của đối thủ đuổi, mất nhịp ra quân.';
    }
    const earlier = history.filter((item) => item.color === move.color);
    if (!move.captured && move.piece !== 'p' && move.piece !== 'k' && earlier.some((item) => item.to === move.from)
      && before.moveNumber() <= 8) {
      return 'Trong khai cuộc, cố gắng không đi một quân hai lần khi còn quân chưa ra.';
    }
    return null;
  }

  function praise(before, move, after, seed) {
    if (move.san.includes('+')) return 'Chiếu! Đối thủ buộc phải lo cho vua trước.';
    if (move.flags.includes('k') || move.flags.includes('q')) return 'Nhập thành đưa vua vào chỗ an toàn và nối hai xe.';
    if (move.captured) return `Bắt ${names[move.captured]} ở ${move.to} — đúng lúc.`;
    if (move.promotion) return `Phong cấp thành ${names[move.promotion]}!`;
    if (isOpening(before)) {
      const backRank = move.color === 'w' ? '1' : '8';
      if ((move.piece === 'n' || move.piece === 'b') && move.from[1] === backRank) {
        return pick(['Ra quân nhẹ sớm — đúng nguyên tắc khai cuộc.', `Đưa ${names[move.piece]} vào cuộc, quân nào cũng nên có việc làm.`], seed);
      }
      if (move.piece === 'p' && ['d', 'e'].includes(move.to[0])) return 'Tốt trung tâm giành không gian cho các quân phía sau.';
    }
    return pick([
      'Nước đi chắc chắn.',
      'Giữ thế cờ ổn định.',
      'Nước hợp lý, không để lại điểm yếu.',
    ], seed);
  }

  function criticism(after, move, best, playerColor) {
    if (best.score > Engine.MATE - 100) return `Có nước chiếu hết: ${best.san}.`;
    const weak = weakPieces(after, playerColor);
    if (weak.length) {
      const piece = weak[0];
      return piece.undefended
        ? `${names[piece.type][0].toUpperCase()}${names[piece.type].slice(1)} ở ${piece.square} không được bảo vệ — đối thủ có thể bắt miễn phí.`
        : `${names[piece.type][0].toUpperCase()}${names[piece.type].slice(1)} ở ${piece.square} đang bị một quân rẻ hơn tấn công.`;
    }
    if (best.san.includes('x') && !move.captured) return `Bạn bỏ lỡ ${best.san} — có quân để bắt.`;
    return `Nước tốt hơn là ${best.san}.`;
  }

  // Returns the review of a move before it is played: { label, text, best }.
  function review(state, input) {
    const before = new Chess(state.game.fen());
    const history = state.game.history({ verbose: true });
    const scored = Engine.analyse(before.fen(), { depth: REVIEW_DEPTH });
    const best = scored[0];
    const played = scored.find((item) => item.from === input.from && item.to === input.to
      && (item.promotion ?? null) === (input.promotion ?? null));
    const after = new Chess(before.fen());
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
    return state.game.moves({ verbose: true })
      .some((move) => move.from === input.from && move.to === input.to && (move.promotion ?? null) === (input.promotion ?? null));
  }

  // Plays the player's move and reviews it. Returns { status: 'illegal' } or { status: 'ok', move, review }.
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
    if (move.san.includes('+')) return `Cô đi ${move.san} và chiếu! Hãy che chắn hoặc đưa vua ra chỗ an toàn.`;
    if (move.flags.includes('k') || move.flags.includes('q')) return 'Cô nhập thành để vua an toàn.';
    if (move.captured) return `Cô đi ${move.san}, bắt ${names[move.captured]} ở ${move.to}.`;
    const threatened = weakPieces(after, state.color)
      .find((piece) => after.attackers(piece.square, move.color).includes(move.to));
    if (threatened) return `Cô đi ${move.san}, nhắm vào ${names[threatened.type]} ở ${threatened.square} của bạn.`;
    if (isOpening(after) && (move.piece === 'n' || move.piece === 'b')) return `Cô đi ${move.san}: cô cũng ra quân.`;
    if (isOpening(after) && move.piece === 'p' && ['d', 'e', 'c'].includes(move.to[0])) return `Cô đi ${move.san} để tranh trung tâm.`;
    return `Cô đi ${move.san}.`;
  }

  // The coach's reply. Returns { move, text } or null when it is not the coach's turn.
  function coachMove(state, rng = Math.random) {
    if (!coachToMove(state)) return null;
    const choice = Engine.bestMove(state.game.fen(), state.level, rng);
    const move = state.game.move({ from: choice.from, to: choice.to, promotion: choice.promotion });
    state.lastMove = move;
    const text = replyText(state, move);
    const entry = state.log[state.log.length - 1];
    if (entry && !entry.reply) entry.reply = { san: move.san, text };
    return { move, text };
  }

  function canTakeback(state) {
    return state.resigned || state.log.length > 0;
  }

  // Back to the position before the player's last move (the coach's reply goes too).
  // After resigning, a takeback only withdraws the resignation.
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

  // Square of the piece the best move uses.
  function hint(state) {
    if (!playerToMove(state)) return null;
    const best = Engine.analyse(state.game.fen(), { depth: REVIEW_DEPTH })[0];
    state.hints += 1;
    return { square: best.from, text: `Thử tìm nước cho ${names[state.game.get(best.from).type]} ở ${best.from}.` };
  }

  function summary(state) {
    const counts = { best: 0, good: 0, inaccuracy: 0, mistake: 0 };
    state.log.forEach(({ label }) => { counts[label] += 1; });
    return counts;
  }

  function serialize(state) {
    return {
      color: state.color,
      level: state.level,
      moves: state.game.history(),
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
      data.moves.forEach((san) => state.game.move(san));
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
