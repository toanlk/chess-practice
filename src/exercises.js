const lessons = [
  {
    id: 'mate',
    title: 'Chiếu hết hàng cuối',
    description: 'Khi các quân tốt tự chặn đường lui của vua, xe có thể chiếu hết dọc theo hàng cuối.',
    tip: 'Tìm một ô trên hàng cuối mà xe có thể tới. Kiểm tra các ô thoát, khả năng chặn chiếu và khả năng bắt xe.',
  },
  {
    id: 'knight',
    title: 'Đòn đôi của mã',
    description: 'Mã có thể tấn công hai mục tiêu cùng lúc. Khi một mục tiêu là vua, đối thủ phải xử lý nước chiếu trước.',
    tip: 'Từ vị trí của vua và quân muốn bắt, tìm một ô mà mã có thể tấn công cả hai.',
  },
  {
    id: 'pin',
    title: 'Ghim và bắt quân',
    description: 'Một quân bị ghim vào vua không thể rời đường chiếu nếu nước đi đó khiến vua bị chiếu.',
    tip: 'Xem quân nào đang nằm giữa vua và một quân tầm xa. Sau đó kiểm tra xem quân ấy có được bảo vệ hay không.',
  },
  {
    id: 'promotion',
    title: 'Phong cấp tốt',
    description: 'Khi tới hàng cuối, tốt được đổi thành hậu, xe, tượng hoặc mã cùng màu.',
    tip: 'Hậu thường có sức tấn công lớn nhất. Trong một số thế, chọn quân khác có thể tránh hòa hoặc tạo nước chiếu.',
  },
];

const puzzles = [
  {
    id: 'back-rank-white', lesson: 'mate', title: 'Hàng tám khóa kín', level: 'Cơ bản',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    goal: 'Dùng xe chiếu hết trong một nước.',
    hint: 'Ba quân tốt đen đang chắn đường lui của vua. Đưa xe lên hàng tám.',
    success: 'Xe kiểm soát cả hàng tám. Vua đen không có ô thoát và không có quân nào chặn chiếu.',
    moves: [{ from: 'a1', to: 'a8' }],
  },
  {
    id: 'fork-queen', lesson: 'knight', title: 'Một mã, hai mục tiêu', level: 'Trung cấp',
    fen: '3q3k/7p/8/4N3/8/8/8/6K1 w - - 0 1',
    goal: 'Chiếu vua bằng mã, rồi bắt hậu.',
    hint: 'Tìm ô mà từ đó mã tấn công cả vua h8 và hậu d8.',
    continuationHint: 'Vua đã tránh chiếu. Hậu vẫn ở ô d8.',
    replyText: 'Vua đen lùi về g8. Hãy đi tiếp.',
    success: 'Từ f7, mã vừa chiếu vua h8 vừa tấn công hậu d8. Sau khi vua chạy, mã bắt hậu.',
    moves: [{ from: 'e5', to: 'f7' }, { from: 'f7', to: 'd8' }],
    reply: { from: 'h8', to: 'g8' },
  },
  {
    id: 'pinned-knight', lesson: 'pin', title: 'Mã chắn trước vua', level: 'Cơ bản',
    fen: '4k3/8/2n5/1B6/8/8/8/6K1 w - - 0 1',
    goal: 'Bắt mã đen bằng một nước chiếu.',
    hint: 'Tượng b5, mã c6 và vua e8 nằm trên cùng đường chéo.',
    success: 'Tượng bắt mã ở c6 và tiếp tục chiếu vua e8 qua đường chéo.',
    moves: [{ from: 'b5', to: 'c6' }],
  },
  {
    id: 'back-rank-black', lesson: 'mate', title: 'Xe đen xuống hàng một', level: 'Cơ bản',
    fen: 'r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
    goal: 'Cầm quân đen và chiếu hết trong một nước.',
    hint: 'Hàng một của trắng đang trống. Vua trắng bị các quân tốt chắn phía trước.',
    success: 'Xe đen chiếu dọc hàng một. Các tốt trắng chặn cả ba ô thoát của vua.',
    moves: [{ from: 'a8', to: 'a1' }],
  },
  {
    id: 'promote-queen', lesson: 'promotion', title: 'Tốt tới đích', level: 'Cơ bản',
    fen: '8/P5k1/8/8/8/8/8/6K1 w - - 0 1',
    goal: 'Đưa tốt trắng tới hàng tám và phong hậu.',
    hint: 'Di chuyển tốt từ a7 đến a8, rồi chọn hậu trong hộp thoại.',
    success: 'Tốt đã trở thành hậu ngay khi đến a8.',
    moves: [{ from: 'a7', to: 'a8', promotion: 'q' }],
  },
];
