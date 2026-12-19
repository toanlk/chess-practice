'use strict';

// Xiangqi (cờ tướng) rules with the subset of the chess.js API that Player, Coach and Play use.
// Squares follow UCCI: files a–i from Red's left, ranks 0–9 from Red's side; FEN is UCCI FEN.
// Red is 'w' so shared code that compares colors keeps working. No DOM access.
const XiangqiRules = (() => {
  const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
  const FILES = 'abcdefghi';
  const LETTERS = { k: 'Tg', a: 'S', b: 'T', n: 'M', r: 'X', c: 'P', p: 'B' };
  const NAMES = { k: 'tướng', a: 'sĩ', b: 'tượng', n: 'mã', r: 'xe', c: 'pháo', p: 'tốt' };
  const GLYPHS = {
    w: { k: '帥', a: '仕', b: '相', n: '傌', r: '俥', c: '炮', p: '兵' },
    b: { k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' },
  };
  const ALIAS = { e: 'b', h: 'n' };
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const KNIGHT = [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
  const MOVE_LIMIT = 120; // 60 moves each without a capture

  const fileOf = (index) => index % 9;
  const rankOf = (index) => Math.floor(index / 9);
  const at = (file, rank) => (file >= 0 && file < 9 && rank >= 0 && rank < 10 ? rank * 9 + file : -1);
  const name = (index) => FILES[fileOf(index)] + rankOf(index);
  const enemy = (color) => (color === 'w' ? 'b' : 'w');
  const forward = (color) => (color === 'w' ? 1 : -1);
  const inPalace = (color, file, rank) => file >= 3 && file <= 5 && (color === 'w' ? rank >= 0 && rank <= 2 : rank >= 7 && rank <= 9);
  const ownSide = (color, rank) => (color === 'w' ? rank <= 4 : rank >= 5);

  function index(square) {
    if (typeof square !== 'string' || !/^[a-i][0-9]$/.test(square)) return -1;
    return at(FILES.indexOf(square[0]), Number(square[1]));
  }

  class Xiangqi {
    constructor(fen = START_FEN) {
      this.load(fen);
    }

    load(fen) {
      const [placement, side = 'w', , , half = '0', full = '1'] = String(fen).trim().split(/\s+/);
      const rows = placement.split('/');
      if (rows.length !== 10) throw new Error(`FEN không hợp lệ: ${fen}`);
      this._board = new Array(90).fill(null);
      rows.forEach((row, r) => {
        const rank = 9 - r;
        let file = 0;
        for (const char of row) {
          if (/\d/.test(char)) { file += Number(char); continue; }
          const lower = char.toLowerCase();
          const type = ALIAS[lower] ?? lower;
          if (!LETTERS[type] || file > 8) throw new Error(`FEN không hợp lệ: ${fen}`);
          this._board[at(file, rank)] = { type, color: char === lower ? 'b' : 'w' };
          file += 1;
        }
        if (file !== 9) throw new Error(`FEN không hợp lệ: ${fen}`);
      });
      this._turn = side === 'b' ? 'b' : 'w';
      this._half = Number(half) || 0;
      this._full = Number(full) || 1;
      this._history = [];
      this._seen = new Map([[this._key(), 1]]);
    }

    reset() {
      this.load(START_FEN);
    }

    _key() {
      return this._placement() + this._turn;
    }

    _placement() {
      const rows = [];
      for (let rank = 9; rank >= 0; rank -= 1) {
        let row = '';
        let empty = 0;
        for (let file = 0; file < 9; file += 1) {
          const piece = this._board[at(file, rank)];
          if (!piece) { empty += 1; continue; }
          if (empty) row += empty;
          empty = 0;
          row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
        }
        rows.push(row + (empty || ''));
      }
      return rows.join('/');
    }

    fen() {
      return `${this._placement()} ${this._turn} - - ${this._half} ${this._full}`;
    }

    turn() {
      return this._turn;
    }

    get(square) {
      const i = index(square);
      const piece = i < 0 ? null : this._board[i];
      return piece ? { ...piece } : null;
    }

    board() {
      return Array.from({ length: 10 }, (_, r) => Array.from({ length: 9 }, (__, file) => {
        const i = at(file, 9 - r);
        const piece = this._board[i];
        return piece ? { ...piece, square: name(i) } : null;
      }));
    }

    // ---- Move generation (internal moves are [from, to] index pairs) ----
    _pseudo(color, only = -1) {
      const moves = [];
      const board = this._board;
      const add = (from, to) => {
        const target = board[to];
        if (!target || target.color !== color) moves.push([from, to]);
      };
      for (let from = 0; from < 90; from += 1) {
        if (only >= 0 && from !== only) continue;
        const piece = board[from];
        if (!piece || piece.color !== color) continue;
        const f = fileOf(from);
        const r = rankOf(from);
        switch (piece.type) {
          case 'k':
            for (const [df, dr] of ORTHO) if (inPalace(color, f + df, r + dr)) add(from, at(f + df, r + dr));
            break;
          case 'a':
            for (const [df, dr] of DIAG) if (inPalace(color, f + df, r + dr)) add(from, at(f + df, r + dr));
            break;
          case 'b':
            for (const [df, dr] of DIAG) {
              const to = at(f + 2 * df, r + 2 * dr);
              if (to >= 0 && ownSide(color, r + 2 * dr) && !board[at(f + df, r + dr)]) add(from, to);
            }
            break;
          case 'n':
            for (const [df, dr] of KNIGHT) {
              const to = at(f + df, r + dr);
              const leg = Math.abs(df) === 2 ? at(f + df / 2, r) : at(f, r + dr / 2);
              if (to >= 0 && !board[leg]) add(from, to);
            }
            break;
          case 'r':
          case 'c':
            for (const [df, dr] of ORTHO) {
              let screen = false;
              for (let step = 1; ; step += 1) {
                const to = at(f + df * step, r + dr * step);
                if (to < 0) break;
                const target = board[to];
                if (piece.type === 'r') {
                  if (!target) { moves.push([from, to]); continue; }
                  if (target.color !== color) moves.push([from, to]);
                  break;
                }
                if (!screen) {
                  if (!target) { moves.push([from, to]); continue; }
                  screen = true;
                  continue;
                }
                if (target) {
                  if (target.color !== color) moves.push([from, to]);
                  break;
                }
              }
            }
            break;
          case 'p': {
            const ahead = at(f, r + forward(color));
            if (ahead >= 0) add(from, ahead);
            if (!ownSide(color, r)) {
              if (f > 0) add(from, at(f - 1, r));
              if (f < 8) add(from, at(f + 1, r));
            }
            break;
          }
          default:
        }
      }
      return moves;
    }

    _king(color) {
      for (let i = 0; i < 90; i += 1) {
        const piece = this._board[i];
        if (piece && piece.type === 'k' && piece.color === color) return i;
      }
      return -1;
    }

    // True when color's general is attacked, including facing the enemy general on an open file.
    _kingAttacked(color) {
      const board = this._board;
      const king = this._king(color);
      if (king < 0) return true;
      const them = enemy(color);
      const f = fileOf(king);
      const r = rankOf(king);
      for (const [df, dr] of ORTHO) {
        let seen = 0;
        for (let step = 1; ; step += 1) {
          const i = at(f + df * step, r + dr * step);
          if (i < 0) break;
          const piece = board[i];
          if (!piece) continue;
          seen += 1;
          if (seen === 1) {
            if (piece.color === them && (piece.type === 'r' || (piece.type === 'k' && df === 0))) return true;
          } else {
            if (piece.color === them && piece.type === 'c') return true;
            break;
          }
        }
      }
      for (const [df, dr] of KNIGHT) {
        const i = at(f + df, r + dr);
        const piece = i >= 0 ? board[i] : null;
        if (piece && piece.color === them && piece.type === 'n' && !board[at(f + Math.sign(df), r + Math.sign(dr))]) return true;
      }
      const ahead = at(f, r - forward(them));
      if (ahead >= 0 && board[ahead]?.color === them && board[ahead].type === 'p') return true;
      for (const df of [-1, 1]) {
        const i = at(f + df, r);
        const piece = i >= 0 ? board[i] : null;
        if (piece && piece.color === them && piece.type === 'p' && !ownSide(them, r)) return true;
      }
      return false;
    }

    _make(from, to) {
      const captured = this._board[to];
      this._board[to] = this._board[from];
      this._board[from] = null;
      return captured;
    }

    _unmake(from, to, captured) {
      this._board[from] = this._board[to];
      this._board[to] = captured;
    }

    _legal(color = this._turn, only = -1) {
      return this._pseudo(color, only).filter(([from, to]) => {
        const captured = this._make(from, to);
        const ok = !this._kingAttacked(color);
        this._unmake(from, to, captured);
        return ok;
      });
    }

    // ---- Vietnamese notation ----
    _fileNumber(color, file) {
      return color === 'w' ? 9 - file : file + 1;
    }

    _notation(from, to) {
      const piece = this._board[from];
      const { color, type } = piece;
      const f = fileOf(from);
      const r = rankOf(from);
      const tf = fileOf(to);
      const tr = rankOf(to);
      const same = [];
      for (let rank = 0; rank < 10; rank += 1) {
        const other = this._board[at(f, rank)];
        if (other && other.color === color && other.type === type) same.push(rank);
      }
      let label = LETTERS[type];
      if (same.length > 1) {
        // Order from the front (closest to the enemy) to the back.
        const order = same.sort((a, b) => (color === 'w' ? b - a : a - b));
        const position = order.indexOf(r);
        label += order.length === 2 ? (position === 0 ? 't' : 's')
          : position === 0 ? 't' : position === order.length - 1 ? 's' : 'g';
      } else {
        label += this._fileNumber(color, f);
      }
      const dr = (tr - r) * forward(color);
      if (dr === 0) return `${label}-${this._fileNumber(color, tf)}`;
      const op = dr > 0 ? '.' : '/';
      const straight = 'krcp'.includes(type);
      return `${label}${op}${straight ? Math.abs(dr) : this._fileNumber(color, tf)}`;
    }

    _describe(from, to) {
      const piece = this._board[from];
      const captured = this._board[to];
      const move = {
        color: piece.color,
        from: name(from),
        to: name(to),
        piece: piece.type,
        san: this._notation(from, to),
        lan: name(from) + name(to),
      };
      if (captured) move.captured = captured.type;
      return move;
    }

    moves({ square, verbose = false } = {}) {
      const only = square === undefined ? -1 : index(square);
      if (square !== undefined && only < 0) return [];
      const list = this._legal(this._turn, only).map(([from, to]) => this._describe(from, to));
      return verbose ? list : list.map(({ san }) => san);
    }

    _find(input) {
      const legal = this._legal();
      if (typeof input === 'string') {
        const text = input.trim();
        if (/^[a-i][0-9][a-i][0-9]$/.test(text)) {
          const from = index(text.slice(0, 2));
          const to = index(text.slice(2));
          return legal.find((move) => move[0] === from && move[1] === to);
        }
        return legal.find(([from, to]) => this._notation(from, to) === text);
      }
      if (input && typeof input === 'object') {
        const from = index(input.from);
        const to = index(input.to);
        return legal.find((move) => move[0] === from && move[1] === to);
      }
      return undefined;
    }

    move(input) {
      const found = this._find(input);
      if (!found) throw new Error(`Nước đi không hợp lệ: ${JSON.stringify(input)}`);
      const [from, to] = found;
      const before = this.fen();
      const move = this._describe(from, to);
      const captured = this._make(from, to);
      this._history.push({ from, to, captured, half: this._half, full: this._full, move });
      if (this._turn === 'b') this._full += 1;
      this._half = captured ? 0 : this._half + 1;
      this._turn = enemy(this._turn);
      const key = this._key();
      this._seen.set(key, (this._seen.get(key) ?? 0) + 1);
      return { ...move, before, after: this.fen() };
    }

    undo() {
      const last = this._history.pop();
      if (!last) return null;
      const key = this._key();
      const count = this._seen.get(key) ?? 0;
      if (count <= 1) this._seen.delete(key); else this._seen.set(key, count - 1);
      this._unmake(last.from, last.to, last.captured);
      this._turn = enemy(this._turn);
      this._half = last.half;
      this._full = last.full;
      return last.move;
    }

    history({ verbose = false } = {}) {
      return this._history.map(({ move }) => (verbose ? { ...move } : move.san));
    }

    // Squares of color's pieces that attack (or defend) square, ignoring pins. Used by the coach.
    attackers(square, color) {
      const target = index(square);
      if (target < 0) return [];
      const saved = this._board[target];
      this._board[target] = { type: saved?.type ?? 'p', color: enemy(color) };
      const from = this._pseudo(color).filter(([, to]) => to === target).map(([origin]) => name(origin));
      this._board[target] = saved;
      return [...new Set(from)];
    }

    moveNumber() {
      return this._full;
    }

    inCheck() {
      return this._kingAttacked(this._turn);
    }

    isCheck() {
      return this.inCheck();
    }

    isCheckmate() {
      return this.inCheck() && this._legal().length === 0;
    }

    // No legal move without being in check. In xiangqi this is a loss, not a draw.
    isStalemate() {
      return !this.inCheck() && this._legal().length === 0;
    }

    isThreefoldRepetition() {
      return (this._seen.get(this._key()) ?? 0) >= 3;
    }

    isDrawByMoveLimit() {
      return this._half >= MOVE_LIMIT;
    }

    // Neither side has a piece that can cross the river to attack.
    isInsufficientMaterial() {
      return !this._board.some((piece) => piece && 'rncp'.includes(piece.type));
    }

    isDraw() {
      return this.isThreefoldRepetition() || this.isDrawByMoveLimit() || this.isInsufficientMaterial();
    }

    isGameOver() {
      return this._legal().length === 0 || this.isDraw();
    }
  }

  return { Xiangqi, START_FEN, FILES, NAMES, GLYPHS, LETTERS, index, name };
})();
