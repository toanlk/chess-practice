'use strict';

// One solving session per exercise, shared by lessons, puzzle topics and the daily puzzle.
// The session logic has no DOM access; renderBoard only returns HTML.
const Player = (() => {
  const { Chess } = ChessRules;
  const symbols = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const pieceNames = { k: 'vua', q: 'hậu', r: 'xe', b: 'tượng', n: 'mã', p: 'tốt' };
  const files = 'abcdefgh';

  // Rules is the game class of the active pack (chess.js or XiangqiRules.Xiangqi); both share this API.
  function createSession(exercise, Rules = Chess) {
    const game = new Rules(exercise.fen);
    const lastMove = exercise.setup ? game.move(exercise.setup) : null;
    return {
      exercise,
      game,
      lastMove,
      playerColor: game.turn(),
      selected: null,
      step: 0,
      hintLevel: 0,
      complete: false,
      // Stays true until the player makes a wrong move or asks for a hint.
      clean: true,
      feedback: null,
    };
  }

  function sameMove(move, expected) {
    return move.from === expected.from && move.to === expected.to && move.promotion === expected.promotion;
  }

  function givesMate(fen, move, Rules = Chess) {
    const probe = new Rules(fen);
    try {
      probe.move(move);
    } catch {
      return false;
    }
    return probe.isCheckmate();
  }

  // Returns { status: 'illegal' | 'wrong' | 'continue' | 'solved', move, reply }.
  function attempt(session, input) {
    if (session.complete) return { status: 'illegal' };
    const { exercise, game } = session;
    const expected = exercise.moves[session.step];
    const isLast = session.step === exercise.moves.length - 1;
    // Any checkmate is as good as the stored one when the solution itself ends in mate.
    const mateExpected = isLast && givesMate(game.fen(), expected, game.constructor);
    let move;
    try {
      move = game.move(input);
    } catch {
      return { status: 'illegal' };
    }
    if (!move) return { status: 'illegal' };
    if (!sameMove(move, expected) && !(mateExpected && game.isCheckmate())) {
      game.undo();
      session.clean = false;
      return { status: 'wrong', move };
    }
    session.lastMove = move;
    session.selected = null;
    session.hintLevel = 0;
    session.step += 1;
    if (session.step === exercise.moves.length) {
      session.complete = true;
      return { status: 'solved', move };
    }
    const reply = game.move(exercise.replies?.[session.step - 1] ?? exercise.reply);
    session.lastMove = reply;
    return { status: 'continue', move, reply };
  }

  // First hint is text, the second also marks the piece to move.
  function hint(session, fallback) {
    session.hintLevel = Math.min(session.hintLevel + 1, 2);
    session.clean = false;
    const { exercise, step } = session;
    const from = exercise.moves[step].from;
    if (session.hintLevel === 2) return { text: `Đi quân ở ô ${from}.`, square: from };
    const text = (step ? exercise.continuationHint : exercise.hint) ?? fallback ?? 'Tìm nước mạnh nhất cho bên đang đi.';
    return { text, square: null };
  }

  function hintSquare(session) {
    return session.hintLevel >= 2 ? session.exercise.moves[session.step]?.from : null;
  }

  function legalTargets(session, square) {
    return session.game.moves({ square, verbose: true });
  }

  // options.orientation overrides the side shown at the bottom; options.marked highlights one square.
  function renderBoard(session, options = {}) {
    const { game, playerColor, selected, lastMove } = session;
    const orientation = options.orientation ?? playerColor;
    const ranks = orientation === 'w' ? '87654321' : '12345678';
    const columns = orientation === 'w' ? files : [...files].reverse().join('');
    const allowed = selected ? legalTargets(session, selected) : [];
    const marked = options.marked ?? (session.exercise ? hintSquare(session) : null);

    return Array.from(ranks).flatMap((rank, row) =>
      Array.from(columns, (file, column) => {
        const square = file + rank;
        const piece = game.get(square);
        const legal = allowed.some((move) => move.to === square);
        const classes = [
          'square',
          (row + column) % 2 ? 'dark' : 'light',
          square === selected ? 'selected' : '',
          square === marked ? 'hinted' : '',
          square === lastMove?.from || square === lastMove?.to ? 'recent' : '',
        ].filter(Boolean).join(' ');
        const description = piece
          ? `${pieceNames[piece.type]} ${piece.color === 'w' ? 'trắng' : 'đen'}`
          : 'ô trống';
        return `<button type="button" class="${classes}" data-square="${square}" aria-label="${square}, ${description}" aria-pressed="${square === selected}">
          ${column === 0 ? `<span class="rank" aria-hidden="true">${rank}</span>` : ''}
          ${row === 7 ? `<span class="file" aria-hidden="true">${file}</span>` : ''}
          ${piece ? `<span class="piece piece-${piece.color}" aria-hidden="true">${symbols[piece.type]}</span>` : ''}
          ${legal ? `<span class="move-marker${piece ? ' capture' : ''}" aria-hidden="true"></span>` : ''}
        </button>`;
      }),
    ).join('');
  }

  return { symbols, pieceNames, createSession, attempt, hint, hintSquare, legalTargets, renderBoard };
})();
