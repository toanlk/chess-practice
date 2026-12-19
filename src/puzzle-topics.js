function puzzleMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

const puzzleGroups = [
  { title: 'Chiếu hết', topics: [
    ['mateIn1', 'Chiếu hết trong 1 nước', 'q', 'Tìm nước chiếu hết ngay.', 'Chiếu hết ngay'],
    ['mateIn2', 'Chiếu hết trong 2 nước', 'q', 'Buộc đối thủ bị chiếu hết sau hai lượt đi của bạn.', 'Chiếu hết trong 2 nước'],
    ['mateIn3', 'Chiếu hết trong 3 nước', 'q', 'Tìm chuỗi ba nước để chiếu hết.', 'Chiếu hết trong 3 nước'],
    ['backRankMate', 'Chiếu hết hàng cuối', 'r', 'Tận dụng việc vua đối thủ bị kẹt ở hàng cuối.', 'Chiếu hết ở hàng cuối'],
    ['kingsideAttack', 'Tấn công vua', 'k', 'Tìm cách đột phá vào cánh vua của đối thủ.', 'Phá cánh vua'],
  ] },
  { title: 'Chiến thuật', topics: [
    ['hangingPiece', 'Quân treo', 'p', 'Tìm quân đối thủ có thể bị bắt mà không được bảo vệ đủ.', 'Bắt quân treo'],
    ['fork', 'Đòn đôi', 'n', 'Dùng một quân uy hiếp nhiều mục tiêu cùng lúc.', 'Tìm đòn đôi'],
    ['pin', 'Ghim quân', 'b', 'Khai thác một quân đứng trước mục tiêu có giá trị cao hơn.', 'Tìm đòn ghim'],
    ['skewer', 'Xiên quân', 'r', 'Buộc quân đứng trước di chuyển để khai thác quân ở phía sau.', 'Tìm đòn xiên'],
    ['discoveredAttack', 'Tấn công mở', 'b', 'Di chuyển một quân để mở đường tấn công cho quân phía sau.', 'Mở đường tấn công'],
    ['doubleCheck', 'Chiếu đôi', 'n', 'Tìm nước để hai quân cùng chiếu vua.', 'Tìm nước chiếu đôi'],
    ['capturingDefender', 'Loại bỏ quân phòng thủ', 'b', 'Bắt quân đang bảo vệ mục tiêu quan trọng.', 'Loại quân phòng thủ'],
    ['deflection', 'Đánh lạc hướng', 'r', 'Buộc quân đối thủ rời nhiệm vụ phòng thủ.', 'Kéo quân phòng thủ đi'],
    ['attraction', 'Dụ quân', 'q', 'Dụ một quân đối thủ tới ô bất lợi.', 'Dụ quân vào bẫy'],
    ['trappedPiece', 'Bẫy quân', 'b', 'Khai thác một quân đối thủ có ít đường thoát.', 'Bẫy quân đối thủ'],
    ['intermezzo', 'Nước trung gian', 'n', 'Tìm một đòn mạnh có thể đi trước nước đáp thông thường.', 'Tìm nước trung gian'],
    ['sacrifice', 'Thí quân', 'q', 'Tìm cách nhường vật chất để đổi lấy lợi thế.', 'Thí quân giành lợi thế'],
  ] },
  { title: 'Tàn cuộc', topics: [
    ['promotion', 'Phong cấp', 'p', 'Tính đường đưa tốt tới hàng cuối hoặc ngăn đối thủ phong cấp.', 'Đưa tốt về đích'],
    ['pawnEndgame', 'Tàn cuộc tốt', 'p', 'Tìm nước tốt nhất khi trên bàn chỉ còn vua và tốt.', 'Tìm nước tốt nhất'],
    ['rookEndgame', 'Tàn cuộc xe', 'r', 'Tìm nước tốt nhất trong tàn cuộc xe.', 'Tìm nước tốt nhất'],
    ['queenEndgame', 'Tàn cuộc hậu', 'q', 'Tìm nước tốt nhất trong tàn cuộc hậu.', 'Tìm nước tốt nhất'],
  ] },
  { title: 'Khai cuộc', topics: [
    ['opening', 'Đòn chiến thuật khai cuộc', 'n', 'Khai thác cơ hội chiến thuật ngay trong giai đoạn khai cuộc.', 'Bắt lỗi khai cuộc'],
  ] },
  { title: 'Cấp câu lạc bộ', topics: [
    ['quietMove', 'Nước đi tĩnh', 'b', 'Tính đến cả những nước không bắt quân và không chiếu.', 'Tìm nước tĩnh'],
    ['clearance', 'Dọn đường', 'r', 'Giải phóng một ô hoặc một đường đi cho quân khác.', 'Dọn đường cho quân'],
    ['interference', 'Chặn đường phòng thủ', 'b', 'Tìm cách cắt đường liên kết giữa các quân đối thủ.', 'Cắt đường phòng thủ'],
    ['xRayAttack', 'Tấn công xuyên tuyến', 'r', 'Tính sức tấn công hoặc phòng thủ xuyên qua quân ở giữa.', 'Tấn công xuyên tuyến'],
    ['defensiveMove', 'Tìm nước phòng thủ', 'k', 'Tìm nước hóa giải mối đe dọa của đối thủ.', 'Tìm nước phòng thủ'],
  ] },
].map(({ title, topics }) => ({
  title,
  topics: topics.map(([id, title, piece, goal, prompt]) => ({
    id, title, piece, goal, prompt,
    exercises: puzzleData[id].map(([sourceId, fen, line, rating]) => {
      const [setup, ...lineMoves] = line.split(' ').map(puzzleMove);
      return {
        id: `lichess-${sourceId}`,
        fen,
        setup,
        moves: lineMoves.filter((_, index) => index % 2 === 0),
        replies: lineMoves.filter((_, index) => index % 2 === 1),
        rating,
        topic: id,
        level: `Độ khó ${rating}`,
      };
    }),
  })),
}));

const puzzleTopics = puzzleGroups.flatMap(({ topics }) => topics);
const topicExercises = puzzleTopics.flatMap(({ exercises }) => exercises);
