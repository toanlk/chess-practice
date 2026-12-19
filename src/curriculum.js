const chapters = [
  {
    title: 'Cách đi quân',
    description: 'Học cách di chuyển, bắt quân và thực hiện các nước đi đặc biệt.',
    lessons: [
      {
        title: 'Quân xe', piece: 'r',
        description: 'Xe đi ngang hoặc dọc qua các ô trống và dừng khi bắt quân.',
        exercises: [{
          id: 'learn-rook', title: 'Tiến dọc cột d', fen: 'k7/3p4/8/8/3R4/8/8/7K w - - 0 1',
          goal: 'Dùng xe trắng bắt tốt đen ở d7.', hint: 'Xe có thể đi thẳng từ d4 đến d7.',
          success: 'Xe đi dọc cột d qua hai ô trống rồi bắt tốt.', moves: [{ from: 'd4', to: 'd7' }],
        }],
      },
      {
        title: 'Quân tượng', piece: 'b',
        description: 'Tượng đi chéo. Trong suốt ván cờ, mỗi tượng ở trên những ô cùng màu với ô xuất phát.',
        exercises: [{
          id: 'learn-bishop', title: 'Theo đường chéo', fen: 'k7/8/8/8/5n2/8/8/2B4K w - - 0 1',
          goal: 'Dùng tượng trắng bắt mã đen.', hint: 'Từ c1, đường chéo qua d2 và e3 dẫn tới f4.',
          success: 'Tượng đã bắt mã ở f4 theo đường chéo.', moves: [{ from: 'c1', to: 'f4' }],
        }],
      },
      {
        title: 'Quân hậu', piece: 'q',
        description: 'Hậu đi ngang, dọc hoặc chéo qua bất kỳ số ô trống nào.',
        exercises: [{
          id: 'learn-queen', title: 'Từ giữa bàn đến góc', fen: 'k6r/8/8/8/3Q4/8/8/6K1 w - - 0 1',
          goal: 'Dùng hậu trắng bắt xe ở h8.', hint: 'd4 và h8 nằm trên cùng đường chéo.',
          success: 'Hậu đã đi chéo bốn ô để bắt xe.', moves: [{ from: 'd4', to: 'h8' }],
        }],
      },
      {
        title: 'Quân mã', piece: 'n',
        description: 'Mã đi hình chữ L và có thể nhảy qua các quân khác.',
        exercises: [{
          id: 'learn-knight', title: 'Nhảy qua hàng tốt', fen: 'k7/8/8/8/8/2p5/PPPP4/1N5K w - - 0 1',
          goal: 'Dùng mã trắng bắt tốt ở c3.', hint: 'Từ b1, đi hai hàng lên và một cột sang phải.',
          success: 'Mã nhảy qua hàng tốt trắng và bắt tốt ở c3.', moves: [{ from: 'b1', to: 'c3' }],
        }],
      },
      {
        title: 'Quân vua', piece: 'k',
        description: 'Vua đi một ô theo mọi hướng. Ô đến phải an toàn trước đòn tấn công của đối phương.',
        exercises: [{
          id: 'learn-king', title: 'Bắt tốt an toàn', fen: 'k7/8/8/8/4K3/3p4/8/8 w - - 0 1',
          goal: 'Dùng vua trắng bắt tốt đen.', hint: 'Ô d3 nằm chéo sát vua trắng và ở xa vua đen.',
          success: 'Vua đi một ô theo đường chéo để bắt tốt.', moves: [{ from: 'e4', to: 'd3' }],
        }],
      },
      {
        title: 'Quân tốt', piece: 'p',
        description: 'Tốt tiến thẳng một ô, có thể tiến hai ô ở nước đầu và bắt quân chéo một ô về phía trước.',
        exercises: [
          {
            id: 'learn-pawn-push', title: 'Hai ô từ vị trí ban đầu', fen: 'k7/8/8/8/8/8/4P3/7K w - - 0 1',
            goal: 'Tiến tốt trắng từ e2 lên hai ô.', hint: 'Cả e3 và e4 đều trống, nên tốt có thể đến e4.',
            success: 'Tốt đã đến e4 trong một nước.', moves: [{ from: 'e2', to: 'e4' }],
          },
          {
            id: 'learn-pawn-capture', title: 'Tốt bắt chéo', fen: 'k7/8/8/3p4/4P3/8/8/7K w - - 0 1',
            goal: 'Dùng tốt trắng bắt tốt đen ở d5.', hint: 'Tốt ở e4 có thể bắt chéo lên d5.',
            success: 'Tốt đã bắt quân chéo một ô về phía trước.', moves: [{ from: 'e4', to: 'd5' }],
          },
        ],
      },
      {
        title: 'Nước đi đặc biệt', piece: 'k',
        description: 'Thử nhập thành, bắt tốt qua đường và phong cấp.',
        exercises: [
          {
            id: 'learn-castle', title: 'Nhập thành cánh vua', fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1',
            goal: 'Nhập thành cánh vua cho Trắng.', hint: 'Chọn vua e1 rồi chọn g1. Xe sẽ tự chuyển sang f1.',
            success: 'Vua tới g1 và xe tới f1 trong cùng một nước.', moves: [{ from: 'e1', to: 'g1' }],
          },
          {
            id: 'learn-en-passant', title: 'Bắt tốt qua đường', fen: 'k7/8/8/3pP3/8/8/8/7K w - d6 0 2',
            goal: 'Tốt đen vừa đi từ d7 xuống d5. Hãy bắt qua đường bằng tốt trắng.',
            hint: 'Đi từ e5 tới d6 ngay ở lượt này. Tốt đen ở d5 sẽ bị bắt.',
            success: 'Tốt trắng vào d6 và bắt tốt đen ở d5.', moves: [{ from: 'e5', to: 'd6' }],
          },
          puzzles.find(({ id }) => id === 'promote-queen'),
        ],
      },
      {
        title: 'Ôn tập cách đi quân', piece: 'r',
        description: 'Quan sát quân chắn đường và chọn hướng đi có thể bắt quân.',
        exercises: [{
          id: 'learn-movement-review', title: 'Đường nào còn mở?', fen: 'k7/8/8/3P4/3R1p2/8/8/7K w - - 0 1',
          goal: 'Dùng xe trắng bắt tốt đen. Tốt trắng đang chặn hướng lên.',
          hint: 'Xe ở d4 có thể đi ngang qua e4 để tới f4.',
          success: 'Xe giữ nguyên hàng và bắt tốt ở f4.', moves: [{ from: 'd4', to: 'f4' }],
        }],
      },
    ],
  },
  {
    title: 'Các mẫu chiếu hết',
    description: 'Tìm nước chiếu quyết định bằng xe, hậu hoặc mã.',
    lessons: [
      {
        title: 'Chiếu hết hàng cuối', piece: 'r',
        description: 'Xe có thể chiếu hết trên hàng cuối khi các tốt chặn đường lui của vua.',
        exercises: puzzles.filter(({ lesson }) => lesson === 'mate'),
      },
      {
        title: 'Chiếu hết bằng hậu', piece: 'q',
        description: 'Hậu kiểm soát các ô sát vua đối phương. Vua mình có thể bảo vệ hậu khi hậu áp sát.',
        exercises: [{
          id: 'learn-queen-mate', title: 'Hậu áp sát', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1',
          goal: 'Chiếu hết trong một nước bằng hậu.', hint: 'Đưa hậu đến g7, ô do vua trắng bảo vệ.',
          success: 'Hậu chiếu vua và khống chế các ô thoát. Vua trắng bảo vệ hậu.', moves: [{ from: 'g6', to: 'g7' }],
        }],
      },
      {
        title: 'Chiếu hết bằng xe', piece: 'r',
        description: 'Xe chiếu dọc một cột trong khi vua mình khóa các ô thoát bên cạnh.',
        exercises: [{
          id: 'learn-rook-mate', title: 'Khóa vua ở góc', fen: '7k/5K2/8/8/8/8/8/R7 w - - 0 1',
          goal: 'Dùng xe chiếu hết dọc cột h.', hint: 'Vua trắng giữ g7 và g8. Đưa xe a1 sang h1.',
          success: 'Xe kiểm soát cột h. Vua đen không thể thoát sang cột g.', moves: [{ from: 'a1', to: 'h1' }],
        }],
      },
      {
        title: 'Chiếu hết ngộp', piece: 'n',
        description: 'Khi quân mình vây kín vua, một cú nhảy của mã có thể chiếu hết.',
        exercises: [{
          id: 'learn-smothered-mate', title: 'Cú nhảy vào f7', fen: '6rk/6pp/7N/8/8/8/8/K7 w - - 0 1',
          goal: 'Dùng mã trắng chiếu hết trong một nước.', hint: 'Từ f7, mã chiếu vua ở h8 qua các quân đang vây vua.',
          success: 'Xe và tốt đen chắn mọi ô thoát. Không quân nào bắt được mã.', moves: [{ from: 'h6', to: 'f7' }],
        }],
      },
    ],
  },
  {
    title: 'Nguyên tắc khai cuộc',
    description: 'Chiếm trung tâm, phát triển quân và đưa vua tới nơi an toàn.',
    lessons: [
      {
        title: 'Chiếm trung tâm', piece: 'p',
        description: 'Đặt tốt ở trung tâm giúp kiểm soát nhiều ô và mở đường cho các quân phía sau.',
        exercises: [{
          id: 'learn-opening-center', title: 'Mở đường bằng tốt vua',
          fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          goal: 'Đưa tốt trước vua tới e4.', hint: 'Tốt trước vua ở e2. Hai ô phía trước đều trống.',
          success: 'Tốt ở e4 kiểm soát d5 và f5, đồng thời mở đường cho tượng f1.', moves: [{ from: 'e2', to: 'e4' }],
        }],
      },
      {
        title: 'Phát triển quân', piece: 'n',
        description: 'Đưa mã và tượng ra khỏi hàng xuất phát để chúng tham gia kiểm soát bàn cờ.',
        exercises: [{
          id: 'learn-opening-knight', title: 'Phát triển mã có mục đích',
          fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
          goal: 'Đưa mã g1 ra ô có thể tấn công tốt đen ở e5.', hint: 'Từ f3, mã tấn công e5 và d4.',
          success: 'Mã f3 vừa phát triển vừa gây áp lực lên tốt e5.', moves: [{ from: 'g1', to: 'f3' }],
        }],
      },
      {
        title: 'An toàn cho vua', piece: 'k',
        description: 'Nhập thành đưa vua về một cánh và giúp xe bước vào cuộc.',
        exercises: [{
          id: 'learn-opening-castle', title: 'Nhập thành cánh hậu',
          fen: '4k3/pp3ppp/8/8/2P5/8/PPQ2PPP/R3K3 w Q - 0 1',
          goal: 'Nhập thành cánh hậu cho Trắng.', hint: 'Chọn vua ở e1 rồi chọn c1.',
          success: 'Vua về c1, còn xe từ a1 sang d1.', moves: [{ from: 'e1', to: 'c1' }],
        }],
      },
    ],
  },
  {
    title: 'Chiến thuật cơ bản',
    description: 'Tập đòn đôi, ghim, xiên và nhận ra quân không được bảo vệ.',
    lessons: [
      {
        title: 'Đòn đôi của mã', piece: 'n',
        description: 'Tấn công vua và một quân giá trị khác cùng lúc để buộc đối phương ưu tiên tránh chiếu.',
        exercises: puzzles.filter(({ lesson }) => lesson === 'knight'),
      },
      {
        title: 'Ghim quân', piece: 'b',
        description: 'Khi đứng trên đường chiếu tới vua, quân bị ghim không thể rời đường đó và để vua bị chiếu.',
        exercises: puzzles.filter(({ lesson }) => lesson === 'pin'),
      },
      {
        title: 'Đòn xiên', piece: 'r',
        description: 'Chiếu quân vua phía trước để khi vua tránh đi, quân phía sau bị lộ.',
        exercises: [{
          id: 'learn-skewer', title: 'Hậu đứng sau vua', fen: 'q7/k7/1R6/1K6/8/8/8/8 w - - 0 1',
          goal: 'Đưa xe đến sát vua đen để chiếu, rồi bắt hậu.', hint: 'Đưa xe từ b6 sang a6, ô được vua trắng bảo vệ.',
          continuationHint: 'Vua đã rời cột a. Đưa xe từ a6 lên a8.',
          replyText: 'Vua đen sang b7, để lộ hậu a8.',
          success: 'Xe chiếu vua rồi bắt hậu trên cùng cột a.',
          moves: [{ from: 'b6', to: 'a6' }, { from: 'a6', to: 'a8' }], reply: { from: 'a7', to: 'b7' },
        }],
      },
      {
        title: 'Quân bỏ ngỏ', piece: 'b',
        description: 'Trước khi bắt quân, kiểm tra xem đối thủ có thể bắt lại quân vừa đi hay không.',
        exercises: [{
          id: 'learn-loose-piece', title: 'Xe không người bảo vệ', fen: 'k7/5r2/8/8/2B5/8/8/7K w - - 0 1',
          goal: 'Dùng tượng trắng bắt xe đen đang bỏ ngỏ.', hint: 'Đường chéo từ c4 qua d5 và e6 tới f7.',
          success: 'Tượng bắt xe ở f7. Vua đen ở quá xa để bắt lại.', moves: [{ from: 'c4', to: 'f7' }],
        }],
      },
    ],
  },
  {
    title: 'Tàn cuộc cơ bản',
    description: 'Phối hợp vua với tốt, xe hoặc hậu khi trên bàn còn ít quân.',
    lessons: [
      {
        title: 'Vua hộ tống tốt', piece: 'p',
        description: 'Vua có thể đi sát để bảo vệ tốt thông trên đường tới hàng phong cấp.',
        exercises: [{
          id: 'learn-endgame-pawn', title: 'Tiến tốt có vua bảo vệ', fen: '6k1/8/3KP3/8/8/8/8/8 w - - 0 1',
          goal: 'Tiến tốt lên hàng bảy trong khi vẫn được vua trắng bảo vệ.',
          hint: 'Vua ở d6 bảo vệ ô e7.',
          success: 'Tốt đã lên e7 và được vua trắng bảo vệ.', moves: [{ from: 'e6', to: 'e7' }],
        }],
      },
      {
        title: 'Xe cắt đường vua', piece: 'r',
        description: 'Một xe kiểm soát trọn một cột có thể giới hạn vùng di chuyển của vua đối phương.',
        exercises: [{
          id: 'learn-endgame-rook', title: 'Dựng rào trên cột e', fen: '7k/8/8/8/8/2K5/8/R7 w - - 0 1',
          goal: 'Đưa xe sang cột e để giữ vua đen ở phía bên phải.',
          hint: 'Từ a1, xe có thể đi ngang tới e1.',
          success: 'Xe khống chế cột e. Vua đen không thể bước qua cột đó.', moves: [{ from: 'a1', to: 'e1' }],
        }],
      },
      {
        title: 'Vua và hậu kết thúc ván', piece: 'q',
        description: 'Phối hợp vua và hậu sau khi dồn vua đối phương ra mép bàn.',
        exercises: [{
          id: 'learn-endgame-queen', title: 'Kết thúc ở mép bàn', fen: 'k7/8/1QK5/8/8/8/8/8 w - - 0 1',
          goal: 'Đưa hậu tới ô sát vua đen để chiếu hết, có vua trắng bảo vệ.',
          hint: 'Vua ở c6 bảo vệ ô b7.',
          success: 'Hậu ở b7 chiếu hết vua a8 và được vua trắng bảo vệ.', moves: [{ from: 'b6', to: 'b7' }],
        }],
      },
    ],
  },
];
