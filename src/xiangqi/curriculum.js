'use strict';

// Cờ tướng course: five chapters opened in order, like the chess course in src/curriculum.js.
// FEN is UCCI (files a–i, ranks 0–9 from Red). Red ('w') is at the bottom. Every position is
// checked by tests/xiangqi-content.test.js: legal moves, legal replies, mate where the goal says mate.
const xqChapters = [
  {
    title: 'Cách đi quân',
    description: 'Học cách đi và ăn quân của bảy loại quân cờ tướng.',
    lessons: [
      {
        title: 'Quân xe', piece: 'r',
        description: 'Xe đi ngang hoặc dọc bao nhiêu điểm cũng được, miễn là đường đi trống.',
        exercises: [{
          id: 'xq-learn-rook', title: 'Xe tiến thẳng cột', fen: '3k5/9/n8/9/9/9/9/9/9/R3K4 w - - 0 1',
          goal: 'Dùng xe đỏ ăn mã đen ở a7.', hint: 'Cột a từ a1 đến a6 đều trống, xe đi thẳng lên được.',
          success: 'Xe đi dọc cột a và ăn mã. Xe là quân mạnh nhất bàn cờ.', moves: [{ from: 'a0', to: 'a7' }],
        }],
      },
      {
        title: 'Quân pháo', piece: 'c',
        description: 'Pháo đi như xe. Khi ăn quân, pháo phải nhảy qua đúng một quân ở giữa, gọi là ngòi.',
        exercises: [
          {
            id: 'xq-learn-cannon-move', title: 'Pháo đi như xe', fen: '3k5/9/9/9/9/9/9/1C7/9/4K4 w - - 0 1',
            goal: 'Đưa pháo từ b2 sang cột giữa e2.', hint: 'Hàng 2 trống, pháo đi ngang như xe.',
            success: 'Pháo vào cột giữa. Đây là thế “pháo đầu” quen thuộc.', moves: [{ from: 'b2', to: 'e2' }],
          },
          {
            id: 'xq-learn-cannon-capture', title: 'Pháo ăn qua ngòi', fen: '3k3n1/9/9/7p1/9/9/9/7C1/9/4K4 w - - 0 1',
            goal: 'Dùng pháo đỏ ăn mã đen ở h9.', hint: 'Tốt đen ở h6 làm ngòi. Pháo nhảy qua nó để ăn mã.',
            success: 'Pháo nhảy qua đúng một quân (ngòi) để ăn mã.', moves: [{ from: 'h2', to: 'h9' }],
          },
        ],
      },
      {
        title: 'Quân mã', piece: 'n',
        description: 'Mã đi chéo hình chữ nhật 1×2. Nếu điểm sát bên theo hướng đi có quân, mã bị cản chân.',
        exercises: [
          {
            id: 'xq-learn-horse', title: 'Mã nhảy chéo', fen: '3k5/9/9/9/9/3c5/9/2N6/9/4K4 w - - 0 1',
            goal: 'Dùng mã đỏ ăn pháo đen ở d4.', hint: 'Từ c2, mã đi thẳng một điểm lên c3 rồi chéo tới d4.',
            success: 'Mã ăn pháo. Điểm c3 trống nên mã không bị cản.', moves: [{ from: 'c2', to: 'd4' }],
          },
          {
            id: 'xq-learn-horse-leg', title: 'Mã bị cản chân', fen: '3k5/9/9/9/9/3c5/4P1r2/4N4/9/4K4 w - - 0 1',
            goal: 'Dùng mã ăn quân đen. Chú ý chân mã.',
            hint: 'Tốt đỏ ở e3 cản đường mã đi lên. Hướng sang phải (qua f2) vẫn trống.',
            success: 'Mã không lên d4 được vì bị cản ở e3, nhưng ăn được xe ở g3.', moves: [{ from: 'e2', to: 'g3' }],
          },
        ],
      },
      {
        title: 'Quân tượng', piece: 'b',
        description: 'Tượng đi chéo hai điểm, không qua sông. Nếu điểm giữa (mắt tượng) có quân, tượng bị cản.',
        exercises: [{
          id: 'xq-learn-elephant', title: 'Tượng giữ nhà', fen: '3k5/9/9/9/9/9/9/4n4/9/2B1K4 w - - 0 1',
          goal: 'Dùng tượng đỏ ăn mã đen ở e2.', hint: 'Từ c0, tượng đi chéo hai điểm qua d1 tới e2.',
          success: 'Tượng ăn mã. Tượng chỉ ở bên sông nhà để phòng thủ.', moves: [{ from: 'c0', to: 'e2' }],
        }],
      },
      {
        title: 'Quân sĩ', piece: 'a',
        description: 'Sĩ đi chéo một điểm và chỉ đi trong cung (ô 3×3 có đường chéo).',
        exercises: [{
          id: 'xq-learn-advisor', title: 'Sĩ bảo vệ cung', fen: '3k5/9/9/9/9/9/9/9/4n4/3AK4 w - - 0 1',
          goal: 'Dùng sĩ đỏ ăn mã đen đã vào cung.', hint: 'Sĩ ở d0 đi chéo một điểm tới e1.',
          success: 'Sĩ ăn mã ngay trong cung.', moves: [{ from: 'd0', to: 'e1' }],
        }],
      },
      {
        title: 'Quân tướng', piece: 'k',
        description: 'Tướng đi một điểm ngang hoặc dọc trong cung. Hai tướng không được nhìn thẳng mặt nhau trên một cột trống.',
        exercises: [
          {
            id: 'xq-learn-king', title: 'Tướng ăn quân', fen: '3k5/9/9/9/9/9/9/9/4n4/4K4 w - - 0 1',
            goal: 'Dùng tướng đỏ ăn mã đen ở e1.', hint: 'Tướng tiến thẳng một điểm lên e1.',
            success: 'Tướng ăn mã. Tướng chỉ đi một điểm mỗi nước.', moves: [{ from: 'e0', to: 'e1' }],
          },
          {
            id: 'xq-learn-flying-general', title: 'Không lộ mặt tướng', fen: '4k4/9/9/9/9/9/9/9/3p5/3K5 w - - 0 1',
            goal: 'Tướng đỏ đang bị tốt chiếu. Hãy thoát chiếu.',
            hint: 'Sang e0 thì hai tướng nhìn thẳng mặt nhau trên cột e — không được. Hãy ăn tốt.',
            success: 'Tướng ăn tốt ở d1. Ô e0 bị cấm vì lộ mặt tướng.', moves: [{ from: 'd0', to: 'd1' }],
          },
        ],
      },
      {
        title: 'Quân tốt', piece: 'p',
        description: 'Tốt chỉ tiến một điểm. Sang sông rồi, tốt đi được thêm sang ngang, nhưng không bao giờ lùi.',
        exercises: [
          {
            id: 'xq-learn-pawn-forward', title: 'Tốt qua sông', fen: '3k5/9/9/9/9/4P4/9/9/9/4K4 w - - 0 1',
            goal: 'Tiến tốt đỏ qua sông.', hint: 'Tốt ở e4 tiến thẳng một điểm lên e5 là sang sông.',
            success: 'Tốt đã qua sông. Từ giờ nó đi được cả sang ngang.', moves: [{ from: 'e4', to: 'e5' }],
          },
          {
            id: 'xq-learn-pawn-side', title: 'Tốt đi ngang', fen: '3k5/9/9/3nP4/9/9/9/9/9/4K4 w - - 0 1',
            goal: 'Dùng tốt đỏ ăn mã đen ở d6.', hint: 'Tốt e6 đã qua sông nên đi ngang sang d6 được.',
            success: 'Tốt qua sông ăn quân sang ngang.', moves: [{ from: 'e6', to: 'd6' }],
          },
        ],
      },
    ],
  },
  {
    title: 'Chiếu hết cơ bản',
    description: 'Các thế chiếu hết kinh điển: xe, song xe, pháo trùng, mã tốt và lộ mặt tướng.',
    lessons: [
      {
        title: 'Xe chiếu hết', piece: 'r',
        description: 'Tốt đỏ ở c8 khóa điểm d8, tướng đỏ khóa cột e. Chỉ cần một nước xe.',
        exercises: [{
          id: 'xq-mate-rook', title: 'Xe xuống đáy', fen: '3k5/2P6/9/8p/9/9/9/9/R8/4K4 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Đưa xe lên hàng 9 để chiếu ngang.',
          success: 'Tướng đen không sang e9 được (lộ mặt tướng), d8 bị tốt khống chế.', moves: [{ from: 'a1', to: 'a9' }],
        }],
      },
      {
        title: 'Song xe', piece: 'r',
        description: 'Một xe khóa hàng, xe kia chiếu. Tướng đỏ khóa cột f.',
        exercises: [{
          id: 'xq-mate-two-rooks', title: 'Hai xe phối hợp', fen: '4k4/R8/9/9/9/9/9/9/1R7/5K3 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Xe a8 đã khóa hàng 8. Xe còn lại chiếu ở hàng 9.',
          success: 'Song xe chiếu hết: hàng 8 bị khóa, f9 bị tướng đỏ khống chế.', moves: [{ from: 'b1', to: 'b9' }],
        }],
      },
      {
        title: 'Pháo trùng', piece: 'c',
        description: 'Hai pháo trên cùng một cột: pháo trước làm ngòi cho pháo sau. Chặn bằng sĩ cũng không thoát.',
        exercises: [{
          id: 'xq-mate-double-cannon', title: 'Trùng pháo cột giữa', fen: '3aka3/9/9/9/9/4C4/7C1/9/9/4K4 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Đưa pháo h3 vào cột e, đứng sau pháo e4.',
          success: 'Pháo trùng chiếu hết. Sĩ lên e8 thì pháo trước lại có ngòi.', moves: [{ from: 'h3', to: 'e3' }],
        }],
      },
      {
        title: 'Mã tốt chiếu hết', piece: 'n',
        description: 'Tốt khóa điểm e8 và các điểm bên cạnh, mã chiếu từ ngoài cung.',
        exercises: [{
          id: 'xq-mate-horse-pawn', title: 'Mã nhảy vào chiếu', fen: '3aka3/9/4P4/7N1/9/9/9/9/9/4K4 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Mã ở f7 chiếu được tướng e9. Đi từ h6 qua g6.',
          success: 'Mã chiếu, tốt e7 khóa điểm e8, hai sĩ tự chặn đường thoát.', moves: [{ from: 'h6', to: 'f7' }],
        }],
      },
      {
        title: 'Lộ mặt tướng', piece: 'k',
        description: 'Tướng đỏ ở cột e cấm tướng đen sang cột e. Mã khống chế d8.',
        exercises: [{
          id: 'xq-mate-face', title: 'Tướng cũng biết đánh', fen: '3k5/9/9/2N5p/9/9/9/9/1R7/4K4 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Xe chiếu ở hàng 9. Ô e9 bị cấm vì lộ mặt tướng.',
          success: 'Tướng đen không có điểm thoát: e9 lộ mặt tướng, d8 bị mã khống chế.', moves: [{ from: 'b1', to: 'b9' }],
        }],
      },
    ],
  },
  {
    title: 'Khai cuộc',
    description: 'Những nước mở màn phổ biến nhất và lý do chúng được chơi.',
    lessons: [
      {
        title: 'Pháo đầu', piece: 'c',
        description: 'Pháo vào cột giữa nhắm thẳng tốt đầu và tướng đối phương. Đây là khai cuộc phổ biến nhất.',
        exercises: [{
          id: 'xq-open-central-cannon', title: 'Pháo 2 bình 5', fen: 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1',
          goal: 'Đi Pháo đầu: đưa pháo h2 vào cột giữa.', hint: 'Pháo ở cột 2 (h2) bình sang cột 5 (e2).',
          success: 'Pháo 2 bình 5 (P2-5): pháo nhắm tốt đầu e6 qua ngòi.', moves: [{ from: 'h2', to: 'e2' }],
        }],
      },
      {
        title: 'Bình phong mã', piece: 'n',
        description: 'Gặp Pháo đầu, bên Đen lên mã giữ tốt đầu. Hai mã hai bên trông như bức bình phong.',
        exercises: [{
          id: 'xq-open-screen-horse', title: 'Mã 8 tiến 7', fen: 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1',
          setup: { from: 'h2', to: 'e2' },
          goal: 'Đỏ vừa đi Pháo đầu. Lên mã để bảo vệ tốt đầu e6.', hint: 'Mã h9 nhảy tới g7, từ đó giữ được e6.',
          success: 'Mã 8 tiến 7 (M8.7): tốt đầu đã có mã bảo vệ.', moves: [{ from: 'h9', to: 'g7' }],
        }],
      },
      {
        title: 'Thuận pháo', piece: 'c',
        description: 'Đáp Pháo đầu bằng pháo đầu cùng phía. Hai bên cùng tấn công cột giữa.',
        exercises: [{
          id: 'xq-open-same-cannon', title: 'Đen cũng pháo đầu', fen: 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1',
          setup: { from: 'h2', to: 'e2' },
          goal: 'Đáp lại bằng Thuận pháo: đưa pháo cùng phía với pháo đỏ vào cột giữa.',
          hint: 'Pháo đỏ đi từ cột h. Pháo đen cùng phía là pháo h7.',
          success: 'Pháo 8 bình 5 (P8-5): Thuận pháo, hai pháo đầu đối nhau.', moves: [{ from: 'h7', to: 'e7' }],
        }],
      },
      {
        title: 'Ra xe sớm', piece: 'r',
        description: 'Mã lên rồi, xe ở góc nên ra ngay. Xe ra sớm là nguyên tắc quan trọng nhất của khai cuộc.',
        exercises: [{
          id: 'xq-open-rook-out', title: 'Xe 1 bình 2', fen: 'rnbakab1r/9/1c4nc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1N2/9/RNBAKAB1R w - - 0 1',
          goal: 'Mã h0 đã lên g2. Ra xe ở góc i0.', hint: 'Điểm h0 đã trống. Xe đi ngang sang h0 để nhìn lên cột h.',
          success: 'Xe 1 bình 2 (X1-2): xe ra cột h, sẵn sàng tiến lên.', moves: [{ from: 'i0', to: 'h0' }],
        }],
      },
    ],
  },
  {
    title: 'Chiến thuật',
    description: 'Bắt đôi, ăn quân bỏ ngỏ, xiên và đòn mở.',
    lessons: [
      {
        title: 'Bắt đôi bằng mã', piece: 'n',
        description: 'Một nước mã vừa chiếu tướng vừa đe dọa xe. Đối thủ phải lo tướng trước.',
        exercises: [{
          id: 'xq-tactic-fork', title: 'Mã chiếu, ăn xe', fen: '3aka3/9/r8/1N7/9/9/9/9/9/3K5 w - - 0 1',
          goal: 'Chiếu tướng bằng mã rồi ăn xe.', hint: 'Mã ở c8 chiếu được tướng e9 và nhắm xe a7.',
          continuationHint: 'Tướng đen đã lên e8. Mã ăn xe ở a7.',
          replyText: 'Tướng đen lên e8 để tránh chiếu, bỏ lại xe a7.',
          success: 'Mã bắt đôi: chiếu tướng rồi ăn xe.', moves: [{ from: 'b6', to: 'c8' }, { from: 'c8', to: 'a7' }],
          replies: [{ from: 'e9', to: 'e8' }],
        }],
      },
      {
        title: 'Ăn quân bỏ ngỏ', piece: 'r',
        description: 'Trước khi ăn, xem quân đó có được bảo vệ không. Ăn quân không ai giữ là lời nhất.',
        exercises: [{
          id: 'xq-tactic-hanging', title: 'Mã không ai giữ', fen: '3rk4/9/n8/9/9/R2c5/9/9/9/5K3 w - - 0 1',
          goal: 'Ăn một quân đen mà không bị ăn lại.',
          hint: 'Pháo d4 có xe d9 giữ. Mã a7 thì không có quân nào giữ.',
          success: 'Xe ăn mã bỏ ngỏ. Nếu ăn pháo d4, xe d9 sẽ ăn lại xe của bạn.',
          moves: [{ from: 'a4', to: 'a7' }],
        }],
      },
      {
        title: 'Xiên bằng xe', piece: 'r',
        description: 'Xe chiếu tướng, tướng tránh đi thì lộ quân phía sau.',
        exercises: [{
          id: 'xq-tactic-skewer', title: 'Chiếu ngang, ăn xe', fen: '9/3k3r1/9/9/9/9/9/9/R8/4K4 w - - 0 1',
          goal: 'Chiếu tướng rồi ăn xe phía sau.', hint: 'Xe lên a8 chiếu ngang hàng 8.',
          continuationHint: 'Tướng đã rời hàng 8. Xe ăn xe h8.',
          replyText: 'Tướng đen lên d9, để lộ xe h8.',
          success: 'Đòn xiên: tướng tránh chiếu, xe phía sau mất.', moves: [{ from: 'a1', to: 'a8' }, { from: 'a8', to: 'h8' }],
          replies: [{ from: 'd8', to: 'd9' }],
        }],
      },
      {
        title: 'Đòn mở', piece: 'n',
        description: 'Quân đứng trước chạy đi, mở đường cho xe phía sau chiếu tướng, đồng thời tự tấn công.',
        exercises: [{
          id: 'xq-tactic-discovered', title: 'Mã chạy, xe chiếu', fen: '4k4/2r6/9/9/9/4N4/9/9/4R4/5K3 w - - 0 1',
          goal: 'Mở đường cho xe chiếu, mã nhắm xe đen.', hint: 'Mã e4 nhảy tới d6: xe e1 chiếu, mã nhắm c8.',
          continuationHint: 'Tướng đen đã sang d9. Mã ăn xe c8.',
          replyText: 'Tướng đen sang d9 để tránh chiếu.',
          success: 'Đòn mở: xe chiếu tướng, mã ăn xe.', moves: [{ from: 'e4', to: 'd6' }, { from: 'd6', to: 'c8' }],
          replies: [{ from: 'e9', to: 'd9' }],
        }],
      },
    ],
  },
  {
    title: 'Tàn cuộc',
    description: 'Chiếu hết khi trên bàn còn ít quân.',
    lessons: [
      {
        title: 'Tốt chiếu hết', piece: 'p',
        description: 'Các tốt qua sông phối hợp với tướng: mỗi tốt khóa một điểm.',
        exercises: [{
          id: 'xq-end-pawns', title: 'Ba tốt vây cung', fen: '4k1P2/5P3/4P4/8p/9/9/9/9/9/3K5 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Tốt f8 tiến lên f9 chiếu ngang. Tốt g9 bảo vệ nó.',
          success: 'Tốt chiếu hết: e8 bị tốt e7 khóa, d9 lộ mặt tướng, f9 có tốt g9 giữ.', moves: [{ from: 'f8', to: 'f9' }],
        }],
      },
      {
        title: 'Mã cao tốt', piece: 'n',
        description: 'Tốt ở d8 khóa d9 và e8, tướng đỏ khóa cột f. Mã chiếu mà không được chặn cột f.',
        exercises: [{
          id: 'xq-end-horse-pawn', title: 'Mã tốt tàn cuộc', fen: '4k4/3P5/9/7N1/9/9/9/9/8p/5K3 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Mã chiếu từ g8 để cột f vẫn thông cho tướng đỏ khống chế f9.',
          success: 'Mã cao tốt chiếu hết: d9, e8 bị tốt khóa, f9 lộ mặt tướng.', moves: [{ from: 'h6', to: 'g8' }],
        }],
      },
      {
        title: 'Xe tướng chiếu hết', piece: 'r',
        description: 'Tướng đỏ khóa cột e, xe chiếu dọc cột f.',
        exercises: [{
          id: 'xq-end-rook', title: 'Xe dồn tướng', fen: '5k3/9/9/9/9/9/9/9/R8/4K4 w - - 0 1',
          goal: 'Chiếu hết trong một nước.', hint: 'Chiếu dọc cột f. Tướng đen không sang được cột e.',
          success: 'Xe chiếu cột f, tướng đen bị kẹt: cột e lộ mặt tướng.', moves: [{ from: 'a1', to: 'f1' }],
        }],
      },
    ],
  },
];
