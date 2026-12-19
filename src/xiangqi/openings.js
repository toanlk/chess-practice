'use strict';

// Cờ tướng opening explorer: a hand-written tree of named openings, no statistics.
// Same API as Openings (src/openings.js); lookup().total is null so the view shows names instead of numbers.
// Moves are written as coordinates (h2e2) and turned into Vietnamese notation when the tree is built.
// tests/xiangqi-content.test.js checks that every move is legal.
const XqOpenings = (() => {
  // [move, name, children]; the first child is the main line.
  const LINES = [
    ['h2e2', 'Pháo đầu', [
      ['h9g7', 'Pháo đầu đối Bình phong mã', [
        ['h0g2', 'Pháo đầu, lên mã phải', [
          ['i9h9', 'Bình phong mã, xe đen ra', [
            ['i0h0', 'Pháo đầu Bình phong mã chính', [
              ['b9c7', 'Bình phong mã đủ hai mã', [
                ['h0h4', 'Xe tuần hà', []],
                ['g3g4', 'Pháo đầu, tốt 3 tiến', []],
                ['b0c2', 'Pháo đầu, lên mã trái', []],
              ]],
              ['c6c5', 'Bình phong mã, tốt 7 tiến', []],
            ]],
            ['b0c2', 'Pháo đầu, lên đủ hai mã', []],
          ]],
          ['b9c7', 'Bình phong mã, lên mã trái', [
            ['i0h0', 'Pháo đầu, ra xe', []],
            ['g3g4', 'Pháo đầu, tốt 3 tiến', []],
          ]],
          ['g6g5', 'Bình phong mã, tốt 3 tiến', []],
        ]],
        ['g3g4', 'Pháo đầu, tốt 3 tiến sớm', []],
        ['b0c2', 'Pháo đầu, lên mã trái', []],
      ]],
      ['h7e7', 'Thuận pháo', [
        ['h0g2', 'Thuận pháo, lên mã', [
          ['h9g7', 'Thuận pháo, đen lên mã', [
            ['i0i1', 'Thuận pháo trực xa', []],
            ['i0h0', 'Thuận pháo hoành xa', []],
          ]],
          ['i9i8', 'Thuận pháo, xe đen tiến', []],
        ]],
      ]],
      ['b7e7', 'Nghịch pháo', [
        ['h0g2', 'Nghịch pháo, lên mã', [
          ['b9c7', 'Nghịch pháo, đen lên mã', []],
        ]],
      ]],
      ['b9c7', 'Pháo đầu đối mã trái', [
        ['h0g2', 'Pháo đầu, lên mã', [
          ['h7f7', 'Phản cung mã', []],
        ]],
      ]],
      ['g6g5', 'Pháo đầu đối tiến tốt', []],
    ]],
    ['g3g4', 'Tiên nhân chỉ lộ', [
      ['g6g5', 'Đối binh cục', [
        ['h0g2', 'Đối binh, lên mã', []],
      ]],
      ['h7g7', 'Tiên nhân đối Pháo đáy tốt', [
        ['h2e2', 'Pháo đáy tốt, đỏ pháo đầu', []],
      ]],
      ['c9e7', 'Tiên nhân đối Phi tượng', []],
      ['b7e7', 'Tiên nhân đối Pháo đầu', []],
    ]],
    ['h0g2', 'Khởi mã cục', [
      ['g6g5', 'Khởi mã đối tiến tốt', [
        ['g3g4', 'Khởi mã, đối binh', []],
      ]],
      ['h9g7', 'Khởi mã đối khởi mã', []],
      ['h7e7', 'Khởi mã đối Pháo đầu', []],
    ]],
    ['c0e2', 'Phi tượng cục', [
      ['h7e7', 'Phi tượng đối Pháo đầu', []],
      ['g6g5', 'Phi tượng đối tiến tốt', []],
      ['h9g7', 'Phi tượng đối lên mã', []],
    ]],
    ['h2d2', 'Quá cung pháo', [
      ['h9g7', 'Quá cung pháo đối lên mã', []],
    ]],
    ['h2f2', 'Sĩ giác pháo', [
      ['h9g7', 'Sĩ giác pháo đối lên mã', []],
    ]],
  ];

  const positions = new Map();
  let count = 0;

  function key(fen) {
    return fen.split(' ').slice(0, 2).join(' ');
  }

  // Builds { name, moves: [{ san, name, main, moves }] } and indexes every position by FEN.
  function build(game, name, lines) {
    count += 1;
    const node = { name, moves: [] };
    positions.set(key(game.fen()), node);
    lines.forEach(([coords, childName, children], index) => {
      const move = game.move(coords);
      const child = build(game, childName, children);
      game.undo();
      node.moves.push({ san: move.san, name: childName, main: index === 0, moves: child.moves, node: child });
    });
    return node;
  }

  const tree = build(new XiangqiRules.Xiangqi(), 'Thế khởi đầu', LINES);

  function available() {
    return true;
  }

  function meta() {
    return {
      positions: count,
      note: 'Cây khai cuộc biên soạn tay: tên các thế khai cuộc phổ biến, không có số liệu thống kê.',
    };
  }

  function lookup(fen) {
    const node = positions.get(key(fen));
    if (!node) return null;
    return {
      total: null,
      percent: null,
      eco: null,
      name: node.name,
      moves: node.moves.map(({ san, name, main }) => ({ san, name, main })),
    };
  }

  // The most specific name along a line of positions (FENs, start first); the start itself has no opening name.
  function name(fens) {
    for (let index = fens.length - 1; index >= 1; index -= 1) {
      const node = positions.get(key(fens[index]));
      if (node) return { name: node.name, eco: null };
    }
    return null;
  }

  // best = the main move, listed = another move in the tree, rare = outside the tree. No share: no statistics.
  function grade(fen, san) {
    const node = lookup(fen);
    if (!node || !node.moves.length) return null;
    const top = node.moves[0];
    const rank = node.moves.findIndex((move) => move.san === san);
    if (rank === 0) return { verdict: 'best', rank: 1, top, move: top };
    if (rank > 0) return { verdict: 'listed', rank: rank + 1, top, move: node.moves[rank] };
    return { verdict: 'rare', rank: null, top, move: null };
  }

  return { key, available, meta, lookup, name, grade, tree };
})();
