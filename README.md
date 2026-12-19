# Kỳ Trạm

Web app học cờ vua và cờ tướng bằng tiếng Việt. Phần cờ vua có 22 bài và 26 thế cờ tương tác (cờ tướng xem mục [Cờ tướng](#cờ-tướng)). Lộ trình gồm năm chương về cách đi quân, chiếu hết, khai cuộc, chiến thuật và tàn cuộc. Chương tiếp theo mở khi người học hoàn thành mọi bài trong chương hiện tại.

App có năm tab: Hôm nay (chuỗi ngày, bài học kế tiếp, puzzle hôm nay, lối vào ván tập và khai cuộc), Học (lộ trình theo chương), Puzzles (chủ đề), Chơi (ván tập và khám phá khai cuộc) và Hồ sơ (rating, tuần này, cột mốc, lộ trình). Bài học, chủ đề puzzle và puzzle hôm nay dùng chung một màn giải cờ. Gợi ý có hai nấc: lần đầu hiện chữ, lần sau tô ô quân cần đi. Khi lời giải kết thúc bằng chiếu hết, mọi nước chiếu hết khác cũng được tính là đúng.

Rating puzzle bắt đầu ở 600 và chỉ tính lần thử đầu tiên của mỗi puzzle. Giải đúng ngay mà không dùng gợi ý thì rating tăng. Đi sai nước đầu hoặc dùng gợi ý thì rating giảm. Bài học không ảnh hưởng rating.

chess.js kiểm tra tính hợp lệ của nước đi. Mỗi thế cờ có mục tiêu, gợi ý và chuỗi nước giải. Một số thế cờ có nước đáp mẫu của đối thủ. Tiến độ được lưu trong trình duyệt dưới khóa `ky-tram-progress-v2`. Dữ liệu cũ ở khóa `ky-tram-progress-v1` được chuyển sang tự động. Có thể xóa tiến độ, gồm cả ván tập đang dở, trong Hồ sơ › Cài đặt.

## Tab Chơi

**Ván tập với Mirai.** Người chơi chọn bên (Trắng, Đen hoặc ngẫu nhiên) và mức (Dễ, Vừa, Khó) rồi đánh trọn một ván với máy. Sau mỗi nước, cô Mirai gắn một nhãn (Tốt nhất, Tốt, Thiếu chính xác, Sai lầm) và nói lý do, chẳng hạn quân bị bỏ ngỏ, nước bắt quân bị bỏ lỡ hoặc nguyên tắc khai cuộc. Sau mỗi nước đáp, cô nói ý đồ của nước đó. Có thể đi lại không giới hạn, xin gợi ý và xin thua. Ván dở được lưu dưới khóa `ky-tram-game-v1`. Một ván kết thúc được tính là một ngày luyện tập nhưng không đổi rating. Máy là một engine alpha-beta nhỏ trong `src/engine.js`. Phần nhận xét nằm trong `src/coach.js`.

**Khám phá khai cuộc.** Mỗi thế cờ hiện tên khai cuộc, mã ECO, số ván và tỉ lệ Trắng thắng, hòa, Đen thắng của các nước tiếp theo. Ở chế độ Đoán nước, số liệu được ẩn đi. Người chơi đi nước mình nghĩ được chơi nhiều nhất. App báo đúng, báo thứ hạng của nước đó, hoặc báo nước ít gặp, rồi đi tiếp theo nước phổ biến nhất. Nhãn PRO chỉ để trang trí, mọi tính năng đều mở.

Số liệu được đóng gói sẵn trong `src/opening-data.js`, nên app vẫn chạy offline. Tệp này được tạo từ [Lichess Opening Explorer](https://lichess.org/analysis#explorer), với dữ liệu từ [cơ sở dữ liệu mở Lichess](https://database.lichess.org/) theo giấy phép CC0. Phạm vi gồm ván blitz, rapid và cổ điển của người chơi có rating 1400–1999. API cần một token cá nhân Lichess không cấp quyền nào, tạo tại [lichess.org/account/oauth/token](https://lichess.org/account/oauth/token). Để tạo lại dữ liệu:

```bash
LICHESS_TOKEN=<token> node tools/build-openings.js
```

Script duyệt từ thế đầu theo chiều rộng. Mỗi thế giữ tối đa 5 nước có ít nhất 3% số ván và 2.000 ván, sâu tối đa 12 nửa nước, tổng cộng tối đa 1.200 thế, và nghỉ 1,1 giây giữa hai lần gọi. Một lần chạy mất khoảng 25 phút. Token chỉ được đọc từ biến môi trường và không được ghi ra tệp.

## Puzzles

Tab Puzzles có 3.695 thế cờ thực chiến thuộc 27 chủ đề. Dữ liệu được đóng gói trong `src/puzzle-data.js` từ [cơ sở dữ liệu mở Lichess](https://database.lichess.org/#puzzles) theo giấy phép CC0. Các bài trong mỗi chủ đề được xếp theo độ khó của thế cờ trên Lichess và có thể giải ngay khi mở app.

## Cờ tướng

Nút ở góc phải chuyển nhanh giữa cờ vua và cờ tướng. Trên điện thoại, nút nằm ở góc trên bên phải của năm màn chính và ẩn trong màn giải cờ, ván tập và khai cuộc. Trên màn hình rộng, nút là phần tử cuối của thanh trên cùng. Bấm nút thì app ở lại tab đang mở. Lựa chọn được lưu dưới khóa `ky-tram-variant`, và lần đầu mở app vẫn vào cờ vua.

Cờ tướng có đủ năm tab như cờ vua. Lộ trình gồm 5 chương (Cách đi quân, Chiếu hết cơ bản, Khai cuộc, Chiến thuật, Tàn cuộc) với 23 bài. Mỗi môn có tiến độ, rating (bắt đầu từ 600), puzzle hôm nay và ván tập dở riêng, lưu dưới các khóa `ky-tram-xiangqi-progress-v1` và `ky-tram-xiangqi-game-v1`. Chuỗi ngày tính chung cho cả hai môn. Xóa tiến độ trong Hồ sơ › Cài đặt sẽ xóa dữ liệu của cả hai môn.

Luật cờ tướng nằm trong `src/xiangqi/rules.js`, gồm cung, sông, cản mắt tượng, cản chân mã, pháo ăn qua ngòi, tốt qua sông đi ngang và cấm lộ mặt tướng. Bên hết nước đi bị xử thua. Ván tập hòa khi một thế cờ lặp lại ba lần, hoặc sau 60 nước mỗi bên không ăn quân. App không cài luật cấm chiếu dai và đuổi dai. Tọa độ theo UCCI: cột a–i, hàng 0–9 tính từ phía Đỏ. Biên bản ghi theo ký hiệu Việt, ví dụ `P2-5`, `M8.7`, `X1/1`, `Xt.3`.

Puzzle cờ tướng nằm trong `src/xiangqi/puzzle-data.js`. Tệp này được sinh từ các ván máy tự đánh bằng script dưới đây. Script chỉ giữ những thế có một lời giải duy nhất đã được engine chứng minh: chiếu liên tục đến chiếu hết trong 1–3 nước, ăn quân, chiếu để ăn quân, đòn chiến thuật hai nước và tàn cuộc.

```bash
node tools/build-xiangqi-puzzles.js --games 600 --seed 1
```

Khai cuộc cờ tướng là cây biên soạn tay trong `src/xiangqi/openings.js`, gồm Pháo đầu, Bình phong mã, Thuận pháo, Nghịch pháo, Phản cung mã, Tiên nhân chỉ lộ, Khởi mã, Phi tượng, Quá cung pháo và Sĩ giác pháo. Cây chỉ có tên thế cờ, không có tỉ lệ thắng. Chế độ Đoán nước chấm theo nước chính của cây.

## Chạy trên máy

Mở `index.html` trực tiếp trong trình duyệt. Khi đưa lên web, tải `index.html` cùng hai thư mục `src/` và `vendor/` lên máy chủ tĩnh. Mọi tệp JavaScript và CSS được đọc từ các đường dẫn tương đối.

Mã giao diện được chia thành `src/variants.js` (gói theo môn cờ), `src/xiangqi/` (luật, bàn cờ, bài học, puzzle, engine, nhận xét và khai cuộc cờ tướng), `src/store.js` (tiến độ, rating, puzzle hôm nay), `src/player.js` (logic giải cờ), `src/engine.js` (máy đánh cờ), `src/coach.js` (ván tập và nhận xét), `src/openings.js` (tra cứu khai cuộc), `src/views.js` (các màn hình), `src/play.js` (sự kiện của tab Chơi) và `src/main.js` (điều hướng và sự kiện). Chạy test bằng Node 20 trở lên, không cần cài thêm gói:

```bash
node --test tests/*.test.js
```

Mã giao diện và dữ liệu bài tập nằm trong `src/`. Bản JavaScript cục bộ của chess.js nằm trong `vendor/` cùng giấy phép. Trình duyệt lưu tiến độ riêng cho từng địa chỉ của trang, vì vậy bản mở từ tệp và bản chạy qua HTTP có thể hiển thị tiến độ khác nhau.

## Bật tài khoản Firebase

1. Trong [Firebase Console](https://console.firebase.google.com/), tạo hoặc chọn dự án rồi đăng ký Web App. Trong **Authentication › Sign-in method**, bật **Email/Password**.
2. Tạo **Realtime Database** ở chế độ khóa. Trong tab **Rules**, đăng các quy tắc từ [database.rules.json](database.rules.json). Nếu cơ sở dữ liệu đã có quy tắc, thêm nhánh `users/$uid/profile` và kiểm tra các quy tắc cấp cha để bảo đảm hồ sơ chỉ mở cho chính chủ.
3. Điền cấu hình Web App vào [src/firebase-config.js](src/firebase-config.js), gồm `apiKey`, `authDomain`, `databaseURL`, `projectId` và `appId`. Lấy `databaseURL` từ màn hình Realtime Database nếu cấu hình Web App chưa có trường này.
4. Mở ứng dụng qua HTTP trên máy phát triển hoặc HTTPS khi triển khai. Trong **Hồ sơ › Tài khoản**, người dùng có thể đăng ký, đăng nhập, đặt lại mật khẩu, đổi tên hiển thị và đăng xuất. Firebase Authentication quản lý email, mật khẩu và phiên đăng nhập. Realtime Database chỉ lưu tên hiển thị tại `users/<uid>/profile/displayName`. Tiến độ luyện cờ tiếp tục lưu theo trình duyệt.

Khi chưa cấu hình Firebase, người dùng vẫn có thể học và giải puzzle.
