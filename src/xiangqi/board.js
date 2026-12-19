'use strict';

// HTML for the xiangqi board: an SVG of lines, palaces and the river under 90 intersection buttons.
// Same contract as Player.renderBoard: (session, { orientation, marked }) → HTML string. No DOM access.
const XqBoard = (() => {
  const { FILES, GLYPHS, NAMES } = XiangqiRules;

  // Lines through cell centres of a 9×10 grid drawn in a 90×100 box.
  function lines() {
    const x = (file) => 5 + file * 10;
    const y = (row) => 5 + row * 10;
    const parts = [];
    for (let row = 0; row < 10; row += 1) parts.push(`M${x(0)} ${y(row)}H${x(8)}`);
    for (let file = 0; file < 9; file += 1) {
      if (file === 0 || file === 8) parts.push(`M${x(file)} ${y(0)}V${y(9)}`);
      else parts.push(`M${x(file)} ${y(0)}V${y(4)}M${x(file)} ${y(5)}V${y(9)}`);
    }
    parts.push(`M${x(3)} ${y(0)}L${x(5)} ${y(2)}M${x(5)} ${y(0)}L${x(3)} ${y(2)}`);
    parts.push(`M${x(3)} ${y(7)}L${x(5)} ${y(9)}M${x(5)} ${y(7)}L${x(3)} ${y(9)}`);
    // Small corner marks where cannons and soldiers start.
    const marks = [[1, 2], [7, 2], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [1, 7], [7, 7], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]];
    marks.forEach(([file, row]) => {
      const cx = x(file);
      const cy = y(row);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => {
        if ((file === 0 && dx < 0) || (file === 8 && dx > 0)) return;
        parts.push(`M${cx + dx * 1.5} ${cy + dy * 3.5}V${cy + dy * 1.5}H${cx + dx * 3.5}`);
      });
    });
    return `<svg class="xq-lines" viewBox="0 0 90 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="${parts.join('')}"/>
      <text x="25" y="51.6">Sở hà</text><text x="65" y="51.6">Hán giới</text>
    </svg>`;
  }
  const LINES = lines();

  // Vietnamese file numbers: Red counts 1–9 from its right, Black from its own right.
  function fileNumber(color, file) {
    return color === 'w' ? 9 - file : file + 1;
  }

  function render(session, options = {}) {
    const { game, playerColor, selected, lastMove } = session;
    const orientation = options.orientation ?? playerColor;
    const ranks = orientation === 'w' ? [9, 8, 7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const files = orientation === 'w' ? [...FILES] : [...FILES].reverse();
    const allowed = selected ? game.moves({ square: selected, verbose: true }) : [];
    const marked = options.marked ?? (session.exercise ? Player.hintSquare(session) : null);
    const bottom = orientation;
    const top = orientation === 'w' ? 'b' : 'w';

    const cells = ranks.flatMap((rank, row) => files.map((file, column) => {
      const square = file + rank;
      const piece = game.get(square);
      const legal = allowed.some((move) => move.to === square);
      const classes = [
        'square', 'xq-point',
        square === selected ? 'selected' : '',
        square === marked ? 'hinted' : '',
        square === lastMove?.from || square === lastMove?.to ? 'recent' : '',
      ].filter(Boolean).join(' ');
      const fileIndex = FILES.indexOf(file);
      const description = piece ? `${NAMES[piece.type]} ${piece.color === 'w' ? 'đỏ' : 'đen'}` : 'giao điểm trống';
      return `<button type="button" class="${classes}" data-square="${square}" aria-label="${square}, ${description}" aria-pressed="${square === selected}">
        ${row === 0 ? `<span class="xq-num top" aria-hidden="true">${fileNumber(top, fileIndex)}</span>` : ''}
        ${row === 9 ? `<span class="xq-num bottom" aria-hidden="true">${fileNumber(bottom, fileIndex)}</span>` : ''}
        ${piece ? `<span class="xq-piece ${piece.color === 'w' ? 'red' : 'black'}" aria-hidden="true">${GLYPHS[piece.color][piece.type]}</span>` : ''}
        ${legal ? `<span class="move-marker${piece ? ' capture' : ''}" aria-hidden="true"></span>` : ''}
      </button>`;
    }));
    return LINES + cells.join('');
  }

  return { render, fileNumber };
})();
