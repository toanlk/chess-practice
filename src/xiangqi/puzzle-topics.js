'use strict';

// Cờ tướng puzzle topics over src/xiangqi/puzzle-data.js, in the same shape as src/puzzle-topics.js.
const xqPuzzleGroups = [
  { title: 'Chiếu hết', topics: [
    ['mateIn1', 'Chiếu hết 1 nước', 'r', 'Tìm nước chiếu hết ngay.', 'Chiếu hết ngay'],
    ['mateIn2', 'Chiếu hết 2 nước', 'c', 'Chiếu liên tục và chiếu hết sau hai lượt đi của bạn.', 'Chiếu hết trong 2 nước'],
    ['mateIn3', 'Chiếu hết 3 nước', 'n', 'Tìm chuỗi ba nước chiếu liên tục để chiếu hết.', 'Chiếu hết trong 3 nước'],
  ] },
  { title: 'Chiến thuật', topics: [
    ['capture', 'Ăn quân', 'r', 'Tìm quân đối thủ có thể ăn mà không bị ăn lại.', 'Ăn quân lời'],
    ['check', 'Chiếu để ăn quân', 'n', 'Chiếu tướng trước, đối thủ phải đỡ, rồi ăn quân.', 'Chiếu rồi ăn quân'],
    ['tactic', 'Đòn chiến thuật', 'c', 'Một nước đe dọa hai mục tiêu hoặc mở đường, rồi ăn quân ở nước sau.', 'Tìm đòn chiến thuật'],
  ] },
  { title: 'Tàn cuộc', topics: [
    ['endgame', 'Tàn cuộc', 'p', 'Ít quân trên bàn: tìm nước chiếu hết hoặc ăn quân quyết định.', 'Tìm nước tốt nhất'],
  ] },
].map(({ title, topics }) => ({
  title,
  // Topic ids go into the URL (#puzzles/xqMateIn1), so they stay word characters only.
  topics: topics.map(([id, name, piece, goal, prompt]) => ({
    id: `xq${id[0].toUpperCase()}${id.slice(1)}`, title: name, piece, goal, prompt,
    exercises: (xqPuzzleData[id] ?? []).map(([sourceId, fen, line, rating]) => {
      const moves = line.split(' ').map((uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) }));
      return {
        id: sourceId,
        fen,
        moves: moves.filter((_, index) => index % 2 === 0),
        replies: moves.filter((_, index) => index % 2 === 1),
        rating,
        topic: `xq${id[0].toUpperCase()}${id.slice(1)}`,
        level: `Độ khó ${rating}`,
      };
    }),
  })).filter(({ exercises }) => exercises.length > 0),
})).filter(({ topics }) => topics.length > 0);

const xqPuzzleTopics = xqPuzzleGroups.flatMap(({ topics }) => topics);
const xqTopicExercises = xqPuzzleTopics.flatMap(({ exercises }) => exercises);
