'use strict';

// HTML for every screen. Each function takes plain data and returns a string.
const Views = (() => {
  // The active game pack (see variants.js). Coach and the course data come from it.
  let V = null;
  let symbols = Player.symbols;
  let Coach = null;
  let chapters = null;
  let puzzleGroups = null;
  let topicExercises = null;

  function use(pack) {
    V = pack;
    ({ symbols, Coach, chapters, puzzleGroups, topicExercises } = pack);
  }

  const weekdays = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const shortDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const pathOffsets = [0, 1, 2, 1];
  const WEEK_GOAL = 4;
  const personIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4.5"/><path d="M3.5 21c.8-5 4.2-7.5 8.5-7.5s7.7 2.5 8.5 7.5z"/></svg>';
  const gearIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.4 7.4 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 2.6-1.5l2.4 1 2-3.4z"/></svg>';

  // ---- Course helpers ----
  function lessonComplete(lesson, solved) {
    return lesson.exercises.every(({ id }) => solved.has(id));
  }

  function chapterUnlocked(index, solved) {
    return chapters.slice(0, index).every(({ lessons }) => lessons.every((lesson) => lessonComplete(lesson, solved)));
  }

  function nextLesson(solved) {
    for (const [c, chapter] of chapters.entries()) {
      if (!chapterUnlocked(c, solved)) return null;
      const l = chapter.lessons.findIndex((lesson) => !lessonComplete(lesson, solved));
      if (l >= 0) return { c, l, chapter, lesson: chapter.lessons[l] };
    }
    return null;
  }

  function solvedCount(exercises, solved) {
    return exercises.filter(({ id }) => solved.has(id)).length;
  }

  // ---- Small pieces ----
  function bar(value, max, label) {
    const percent = max ? Math.round((value / max) * 100) : 0;
    return `<div class="bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><i style="width:${percent}%"></i></div>`;
  }

  function signed(delta) {
    return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
  }

  function longDate(key) {
    const [year, month, day] = key.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return `${weekdays[date.getDay()]}, ${day} tháng ${month}`;
  }

  function sideLabel(color) {
    return `<span class="turn-dot ${color}" aria-hidden="true"></span>${V.sides[color]} đi`;
  }

  // ---- Learn ----
  function learn({ solved }) {
    const next = nextLesson(solved);
    return `
      <h1 class="sr-only" tabindex="-1">Học</h1>
      <div class="course">
        ${chapters.map((chapter, c) => {
          const finished = chapter.lessons.filter((lesson) => lessonComplete(lesson, solved)).length;
          if (!chapterUnlocked(c, solved)) {
            return `<section class="unit-locked" aria-labelledby="unit-${c}">
              <p class="caption">Chương ${c + 1} · Đang khóa</p>
              <h2 id="unit-${c}">${chapter.title}</h2>
              <p>${chapter.description} Hoàn thành “${chapters[c - 1].title}” để mở khóa.</p>
            </section>`;
          }
          return `<section class="unit" aria-labelledby="unit-${c}">
            <p class="eyebrow">Chương ${c + 1} · ${finished}/${chapter.lessons.length} hoàn thành</p>
            <h2 id="unit-${c}" class="unit-title">${chapter.title}</h2>
            <p class="unit-desc">${chapter.description}</p>
            ${bar(finished, chapter.lessons.length, `Tiến độ chương ${c + 1}`)}
            <ol class="path">
              ${chapter.lessons.map((lesson, l) => {
                const done = lessonComplete(lesson, solved);
                const current = next?.c === c && next?.l === l;
                const count = solvedCount(lesson.exercises, solved);
                const total = lesson.exercises.length;
                const sub = done ? 'Đã hoàn thành'
                  : current ? `Tiếp theo · ${total} thế cờ`
                  : count ? `${count}/${total} thế cờ` : `${total} thế cờ`;
                return `<li style="--offset:${pathOffsets[l % pathOffsets.length]}">
                  <a class="path-node${done ? ' done' : ''}${current ? ' current' : ''}" href="#hoc/${c}/${l}"${current ? ' aria-current="step"' : ''}>
                    <span class="path-dot" aria-hidden="true">${done ? '✓' : symbols[lesson.piece]}</span>
                    <span class="path-copy"><strong>${lesson.title}</strong><span>${sub}</span></span>
                  </a>
                </li>`;
              }).join('')}
            </ol>
          </section>`;
        }).join('')}
      </div>`;
  }

  // ---- Puzzles ----
  function puzzles({ solved }) {
    return `
      <div class="page-heading">
        <h1 tabindex="-1">Puzzles</h1>
        <p>Chọn một chủ đề. Thế cờ được xếp từ dễ đến khó.</p>
      </div>
      <div class="puzzle-groups">
        ${puzzleGroups.map(({ title, topics }, index) => `
          <section aria-labelledby="group-${index}">
            <h2 class="caption" id="group-${index}">${title}</h2>
            <ul class="topic-grid">
              ${topics.map(({ id, title: name, piece, exercises }) => {
                const finished = solvedCount(exercises, solved);
                return `<li><a class="topic-card card" href="#puzzles/${id}">
                  <span class="tile" aria-hidden="true">${symbols[piece]}</span>
                  <strong>${name}</strong>
                  <span class="muted">${exercises.length.toLocaleString('vi-VN')} thế cờ${finished ? ` · ${finished} đã giải` : ''}</span>
                  ${bar(finished, exercises.length, `${name}: đã giải ${finished} trên ${exercises.length}`)}
                </a></li>`;
              }).join('')}
            </ul>
          </section>`).join('')}
      </div>`;
  }

  // ---- Player ----
  const feedbackTitles = {
    idle: 'Nước của bạn', hint: 'Gợi ý', wrong: 'Chưa đúng', continue: 'Đúng rồi', success: 'Chính xác',
  };

  function player(view) {
    const { session, back, title, heading, goal, meta, rating, delta, canSkip, note, voiceEnabled } = view;
    const feedback = session.feedback ?? { kind: 'idle', text: goal };
    const deltaText = feedback.delta ? ` · ${signed(feedback.delta)}` : '';
    const lessonControl = voiceEnabled === null ? '<span class="player-top-spacer"></span>' : `
      <button type="button" class="round-btn lesson-voice" data-action="lesson-voice" aria-label="Giọng đọc phản hồi" aria-pressed="${voiceEnabled}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="voice-on" d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/><path class="voice-off" d="m16 10 5 5m0-5-5 5"/></svg>
      </button>`;
    return `
      <div class="player">
        <div class="player-top">
          <a class="round-btn" href="${back.href}" aria-label="${back.label}"><span aria-hidden="true">←</span></a>
          <p class="player-source">${title}</p>
          ${rating === null ? lessonControl
            : `<span class="chip${delta ? (delta > 0 ? ' up' : ' down') : ''}">Rating ${rating}${delta ? ` <span aria-label="${delta > 0 ? 'tăng' : 'giảm'} ${Math.abs(delta)}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</span>` : ''}</span>`}
        </div>
        <div class="player-layout">
          <div class="player-info">
            <p class="caption player-meta">${sideLabel(session.playerColor)} · ${meta}${canSkip && !session.complete ? ' · <button type="button" class="link-btn" data-action="skip">Bỏ qua</button>' : ''}</p>
            <h1 id="exercise-title" class="player-heading" tabindex="-1">${heading}</h1>
          </div>
          <div class="board-wrap">
            <div class="board${V.boardClass}" role="grid" aria-label="Bàn cờ, bạn cầm quân ${V.sides[session.playerColor].toLowerCase()}">${V.renderBoard(session)}</div>
          </div>
          <div class="player-panel">
            <div class="card feedback ${feedback.kind}" role="status">
              <p class="caption">${feedback.title ?? feedbackTitles[feedback.kind]}${deltaText}</p>
              <p>${feedback.text}</p>
            </div>
            <div class="player-actions">
              ${session.complete
                ? `<button type="button" class="btn" data-action="reset">Làm lại</button>
                   <button type="button" class="btn primary" data-action="next">${view.nextLabel} <span aria-hidden="true">→</span></button>`
                : `<button type="button" class="btn" data-action="hint">Gợi ý</button>
                   <button type="button" class="btn" data-action="reset">Làm lại</button>`}
            </div>
            ${note ? `<p class="player-note">${note}</p>` : ''}
          </div>
        </div>
      </div>`;
  }

  // ---- Profile ----
  function ratingChart(history, rating) {
    if (history.length < 2) {
      return `<svg class="rating-chart" viewBox="0 0 300 80" aria-hidden="true">
        <path class="chart-guide" d="M22 70 Q150 62 292 12"/>
        <circle class="chart-dot" cx="12" cy="70" r="7"/>
      </svg>
      <p class="muted">Giải puzzle để đường rating bắt đầu đi lên. Lần thử đầu tiên của mỗi thế cờ mới được tính.</p>`;
    }
    const values = history.map(([, value]) => value);
    const min = Math.min(...values) - 10;
    const max = Math.max(...values) + 10;
    const points = values.map((value, index) => [
      12 + (index / (values.length - 1)) * 276,
      70 - ((value - min) / (max - min)) * 60,
    ]);
    const [lastX, lastY] = points[points.length - 1];
    return `<svg class="rating-chart" viewBox="0 0 300 80" role="img" aria-label="Biểu đồ rating, ${values.length} lần tính, hiện tại ${rating}">
      <polyline class="chart-line" points="${points.map((point) => point.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>
      <circle class="chart-dot" cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="6"/>
    </svg>`;
  }

  function milestone({ icon, tone, value, label, tiers, suffix = '' }) {
    const reached = tiers.filter((tier) => value >= tier).length;
    const next = tiers.find((tier) => value < tier);
    return `<div class="card milestone">
      <div class="milestone-top">
        <span class="tile ${tone}" aria-hidden="true">${icon}</span>
        <span class="tier-dots" aria-label="Đạt ${reached}/${tiers.length} mốc">${tiers.map((_, index) => `<i class="${index < reached ? 'on' : ''}"></i>`).join('')}</span>
      </div>
      <p class="milestone-value">${value}${suffix}</p>
      <p class="milestone-label">${label}</p>
      <p class="muted">${next === undefined ? 'Đã đạt mọi mốc' : `Mốc tiếp: ${next}`}</p>
    </div>`;
  }

  function weekCard(days, today) {
    const set = new Set(days);
    const week = Store.weekDays(today);
    const practiced = week.filter((day) => set.has(day)).length;
    return `<section class="card" aria-labelledby="week-title">
      <div class="card-row"><h2 class="caption" id="week-title">Tuần này</h2><span class="card-aside">${practiced}/${WEEK_GOAL} ngày</span></div>
      <ol class="week">
        ${week.map((day, index) => `<li><span class="week-dot${set.has(day) ? ' on' : ''}${day === today ? ' today' : ''}" aria-hidden="true">${set.has(day) ? '✓' : ''}</span>
          <span aria-hidden="true">${shortDays[index]}</span>
          <span class="sr-only">${longDate(day)}: ${set.has(day) ? 'đã luyện' : 'chưa luyện'}${day === today ? ', hôm nay' : ''}</span></li>`).join('')}
      </ol>
    </section>`;
  }

  function profile({ progress, today, days }) {
    const { solved } = progress;
    const lessonsDone = chapters.flatMap(({ lessons }) => lessons).filter((lesson) => lessonComplete(lesson, solved)).length;
    const puzzlesDone = topicExercises.filter(({ id }) => solved.has(id)).length;
    const chaptersDone = chapters.filter(({ lessons }) => lessons.every((lesson) => lessonComplete(lesson, solved))).length;
    const [year, month] = progress.createdAt.split('-').map(Number);
    const gain = progress.rating - Store.START_RATING;
    return `
      <div class="profile-head">
        <span class="avatar" aria-hidden="true">${V.icons.king}</span>
        <div><h1 id="profile-name" tabindex="-1">Bạn</h1><p class="muted">Học từ tháng ${month}/${year}</p></div>
        <button type="button" class="round-btn" data-action="settings" aria-label="Cài đặt">${gearIcon}</button>
      </div>
      <button type="button" class="btn account-button" data-action="account">Tài khoản</button>
      <div class="profile-grid">
        <section class="card rating-card" aria-labelledby="rating-title">
          <div class="card-row"><h2 class="caption" id="rating-title">Rating${V.id === 'chess' ? '' : ` ${V.name.toLowerCase()}`}</h2>
            <span class="card-aside">${progress.history.length < 2 ? 'Điểm xuất phát' : `${signed(gain)} so với lúc đầu`}</span></div>
          <p class="rating-value">${progress.rating}</p>
          ${ratingChart(progress.history, progress.rating)}
          <a class="btn cta" href="#hom-nay/puzzle">Giải puzzle hôm nay</a>
        </section>
        ${weekCard(days, today)}
        <section aria-labelledby="milestones-title" class="profile-section">
          <h2 class="caption" id="milestones-title">Cột mốc</h2>
          <div class="milestones">
            ${milestone({ icon: V.icons.lesson, tone: 'green', value: lessonsDone, label: 'Bài học', tiers: [1, 5, 10, chapters.flatMap(({ lessons }) => lessons).length] })}
            ${milestone({ icon: V.icons.puzzle, tone: 'green', value: puzzlesDone, label: 'Puzzle', tiers: [10, 50, 100, 500] })}
            ${milestone({ icon: V.icons.streak, tone: 'peach', value: Store.bestStreak(days), label: 'Chuỗi ngày tốt nhất', tiers: [3, 7, 14, 30] })}
            ${milestone({ icon: V.icons.chapter, tone: 'rose', value: chaptersDone, label: 'Chương hoàn thành', tiers: chapters.map((_, index) => index + 1), suffix: `/${chapters.length}` })}
          </div>
        </section>
        <section aria-labelledby="path-title" class="profile-section">
          <h2 class="caption" id="path-title">Lộ trình của bạn</h2>
          <ul class="path-list">
            ${chapters.map((chapter, c) => {
              const finished = chapter.lessons.filter((lesson) => lessonComplete(lesson, solved)).length;
              const unlocked = chapterUnlocked(c, solved);
              return `<li><div class="card-row"><strong>${chapter.title}</strong><span class="card-aside">${unlocked ? `${finished}/${chapter.lessons.length}` : 'Đang khóa'}</span></div>
                ${bar(finished, chapter.lessons.length, `Tiến độ ${chapter.title}`)}</li>`;
            }).join('')}
          </ul>
        </section>
      </div>`;
  }

  // ---- Today ----
  function today({ progress, today: date, days, daily, dailyTopic, play: playData }) {
    const { solved } = progress;
    const streak = Store.currentStreak(days, date);
    const next = nextLesson(solved);
    const dailyDone = solved.has(daily.id);
    return `
      <div class="today-brand"><span class="brand-mark" aria-hidden="true">${V.icons.brand}</span>Kỳ Trạm</div>
      <div class="page-heading">
        <p class="eyebrow">${longDate(date)}</p>
        <h1 tabindex="-1">Chào bạn</h1>
      </div>
      <div class="today-grid">
        <section class="card streak-card" aria-labelledby="streak-title">
          <div><h2 class="caption" id="streak-title">Chuỗi ngày</h2>
          <p class="streak-value"><span aria-hidden="true">🔥</span> ${streak} <span class="muted">ngày liên tiếp</span></p></div>
          <a class="chip" href="#ho-so" aria-label="Rating ${V.name.toLowerCase()} ${progress.rating}">Rating ${progress.rating}</a>
        </section>
        <section class="card" aria-labelledby="continue-title">
          <h2 class="caption" id="continue-title">Tiếp tục học</h2>
          ${next ? `<div class="continue-row">
              <span class="path-dot current-dot" aria-hidden="true">${symbols[next.lesson.piece]}</span>
              <div><strong>${next.lesson.title}</strong><p class="muted">Chương ${next.c + 1} · ${next.chapter.title}</p></div>
            </div>
            <a class="btn cta" href="#hoc/${next.c}/${next.l}">Học tiếp</a>`
            : '<p>Bạn đã hoàn thành toàn bộ lộ trình. Hãy luyện thêm ở Puzzles.</p><a class="btn" href="#puzzles">Mở Puzzles</a>'}
        </section>
        <section class="card" aria-labelledby="daily-title">
          <h2 class="caption" id="daily-title">Puzzle hôm nay</h2>
          <a class="daily-row" href="#hom-nay/puzzle">
            <span class="tile" aria-hidden="true">${symbols[dailyTopic.piece]}</span>
            <span class="daily-copy"><strong>${dailyTopic.title}</strong>
              <span class="muted">Độ khó ${daily.rating}${dailyDone ? ' · Đã giải ✓' : ''}</span></span>
            <span class="round-btn" aria-hidden="true">→</span>
          </a>
        </section>
        ${playCards(playData)}
      </div>`;
  }

  // ---- Play ----
  function compact(count) {
    if (count >= 1e9) return `${(count / 1e9).toFixed(1).replace('.', ',')} tỉ`;
    if (count >= 1e6) return `${(count / 1e6).toFixed(1).replace('.', ',')} tr`;
    if (count >= 1e4) return `${Math.round(count / 1000)}k`;
    return count.toLocaleString('vi-VN');
  }

  function gamesLabel(count) {
    if (count >= 1e9) return `${(count / 1e9).toFixed(1).replace('.', ',')} tỉ ván`;
    if (count >= 1e6) return `${(count / 1e6).toFixed(1).replace('.', ',')} triệu ván`;
    return `${count.toLocaleString('vi-VN')} ván`;
  }

  function featureCard({ href, tone, piece, caption, pro, title, text }) {
    return `<a class="card feature-card" href="${href}">
      <span class="tile feature-tile ${tone}" aria-hidden="true">${piece}</span>
      <span class="feature-copy">
        <span class="caption">${caption}${pro ? ' <span class="pro-badge">PRO</span>' : ''}</span>
        <strong>${title}</strong>
        <span class="muted">${text}</span>
      </span>
      <span class="feature-go" aria-hidden="true">›</span>
    </a>`;
  }

  // Cards shared by Today and the Play tab.
  // play = { coach: { moves, level } | null, games: number | null, positions: number | null }
  function playCards({ coach, games, positions }) {
    return `${featureCard({
      href: '#choi/huan-luyen', tone: 'peach', piece: V.icons.lesson, caption: 'Ván tập', title: `Đánh với ${Coach.NAME}`,
      text: coach ? `Ván dở · nước ${coach.moveNumber} · ${Coach.LEVEL_NAMES[coach.level]}` : 'Cô nhận xét từng nước. Được đi lại.',
    })}
    ${featureCard({
      href: '#choi/khai-cuoc', tone: 'slate', piece: V.icons.explorer, caption: 'Khai cuộc', pro: true, title: 'Khám phá khai cuộc',
      text: games ? `Tỉ lệ thắng từ ${gamesLabel(games)} · đoán nước`
        : positions ? `${positions} thế khai cuộc kinh điển · đoán nước` : 'Chưa có dữ liệu khai cuộc',
    })}`;
  }

  function play(data) {
    return `
      <div class="page-heading">
        <h1 tabindex="-1">Chơi</h1>
        <p>Áp dụng điều đã học vào ván thật.</p>
      </div>
      <div class="play-grid">${playCards(data)}</div>`;
  }

  function segmented(action, value, options, label) {
    return `<div class="segmented" role="group" aria-label="${label}">
      ${options.map(([key, text]) => `<button type="button" data-play-action="${action}" data-value="${key}" aria-pressed="${key === value}">${text}</button>`).join('')}
    </div>`;
  }

  const levelNotes = {
    easy: 'Dễ: cô chỉ nhìn một nước và đôi khi đi chưa chuẩn. Hợp với người mới học cách đi quân.',
    medium: 'Vừa: cô tính trước hai nước. Hợp với người đã học xong chương chiếu hết.',
    hard: 'Khó: cô tính trước ba nước và bắt mọi quân bị bỏ ngỏ.',
  };

  function coachSetup({ color, level }) {
    return `
      <div class="player coach-setup">
        <div class="player-top">
          <a class="round-btn" href="#choi" aria-label="Về tab Chơi"><span aria-hidden="true">←</span></a>
          <p class="player-source">Ván tập</p>
          <span class="player-top-spacer"></span>
        </div>
        <h1 class="sr-only" id="exercise-title" tabindex="-1">Ván mới với cô ${Coach.NAME}</h1>
        <div class="card coach-say"><span class="coach-avatar" aria-hidden="true">${V.icons.coach}</span>
          <p>Chào bạn, cô là ${Coach.NAME}. Mình đánh một ván nhé — đi sai cứ bấm “Đi lại”, cô sẽ giải thích.</p></div>
        <h2 class="caption setup-label">Bạn cầm quân</h2>
        ${segmented('color', color, [['w', `${V.sideSymbols.w} ${V.sides.w}`], ['b', `${V.sideSymbols.b} ${V.sides.b}`], ['random', 'Ngẫu nhiên']], 'Bạn cầm quân')}
        <h2 class="caption setup-label">Mức của cô ${Coach.NAME}</h2>
        ${segmented('level', level, [['easy', 'Dễ'], ['medium', 'Vừa'], ['hard', 'Khó']], `Mức của cô ${Coach.NAME}`)}
        <p class="muted setup-note">${levelNotes[level]}</p>
        <button type="button" class="btn cta setup-start" data-play-action="start">Bắt đầu</button>
      </div>`;
  }

  const labelTone = { best: 'good', good: 'good', inaccuracy: 'warn', mistake: 'bad' };

  function coachGame(view) {
    const { state, status, board, feedback, thinking, confirmResign } = view;
    const moveNumber = state.game.moveNumber();
    const summary = Coach.summary(state);
    const resultTitle = { win: 'Bạn thắng! 🎉', loss: `Cô ${Coach.NAME} thắng`, draw: 'Hòa' };
    let panel;
    if (status.over) {
      panel = `<div class="card coach-result ${status.result}" role="status">
          <p class="caption">Kết thúc · ${status.reason}</p>
          <p class="result-title">${resultTitle[status.result]}</p>
          ${feedback?.text ? `<p class="muted">${feedback.text}</p>` : ''}
          <p class="muted">${state.takebacks ? `Bạn đã đi lại ${state.takebacks} lần.` : 'Bạn không dùng nước đi lại nào.'}</p>
          <div class="label-summary">
            ${Object.entries(Coach.LABELS).map(([key, name]) => `<div><b>${summary[key]}</b>${name}</div>`).join('')}
          </div>
        </div>
        <div class="player-actions">
          <button type="button" class="btn" data-play-action="takeback"${Coach.canTakeback(state) ? '' : ' disabled'}>Đi lại</button>
          <button type="button" class="btn primary" data-play-action="new">Ván mới</button>
        </div>`;
    } else {
      const tone = feedback?.label ? labelTone[feedback.label] : feedback?.kind ?? '';
      panel = `<div class="card coach-say ${tone}" role="status">
          <span class="coach-avatar" aria-hidden="true">${V.icons.coach}</span>
          <div>
            ${feedback?.label ? `<span class="label-tag ${labelTone[feedback.label]}">${Coach.LABELS[feedback.label]}</span>` : ''}
            ${feedback?.kind === 'hint' ? '<span class="label-tag hint">Gợi ý</span>' : ''}
            <p>${feedback?.text ?? ''}</p>
            ${thinking ? `<p class="muted coach-reply">Cô ${Coach.NAME} đang nghĩ…</p>` : feedback?.reply ? `<p class="muted coach-reply">${feedback.reply}</p>` : ''}
          </div>
        </div>
        ${confirmResign ? `<div class="player-actions">
            <button type="button" class="btn danger" data-play-action="resign-yes">Xin thua</button>
            <button type="button" class="btn" data-play-action="resign-no">Chơi tiếp</button>
          </div>` : `<div class="player-actions three">
            <button type="button" class="btn" data-play-action="takeback"${Coach.canTakeback(state) && !thinking ? '' : ' disabled'}>Đi lại</button>
            <button type="button" class="btn" data-play-action="hint"${thinking ? ' disabled' : ''}>Gợi ý</button>
            <button type="button" class="btn" data-play-action="resign"${thinking ? ' disabled' : ''}>Xin thua</button>
          </div>`}`;
    }
    return `
      <div class="player coach-game">
        <div class="player-top">
          <a class="round-btn" href="#choi" aria-label="Về tab Chơi"><span aria-hidden="true">←</span></a>
          <p class="player-source">Ván tập · ${Coach.LEVEL_NAMES[state.level]}</p>
          <span class="chip">Nước ${moveNumber}</span>
        </div>
        <div class="player-layout">
          <div class="player-info">
            <p class="caption player-meta">${sideLabel(state.game.turn())} · Bạn cầm ${V.sides[state.color]}</p>
            <h1 id="exercise-title" class="sr-only" tabindex="-1">Ván tập với cô ${Coach.NAME}</h1>
          </div>
          <div class="board-wrap">
            <div class="board${V.boardClass}" role="grid" aria-label="Bàn cờ, bạn cầm quân ${V.sides[state.color].toLowerCase()}">${board}</div>
          </div>
          <div class="player-panel">${panel}</div>
        </div>
      </div>`;
  }

  function moveLine(sans) {
    return sans.map((san, index) => (index % 2 === 0 ? `${index / 2 + 1}.${san}` : san)).join(' ');
  }

  function wdb(percent) {
    const [w, d, b] = percent;
    return `<span class="wdb" aria-label="Trắng thắng ${w}%, hòa ${d}%, Đen thắng ${b}%">
      <span class="w" style="width:${w}%">${w >= 12 ? `${w}%` : ''}</span><span class="d" style="width:${d}%">${d >= 12 ? `${d}%` : ''}</span><span class="b" style="width:${b}%">${b >= 12 ? `${b}%` : ''}</span>
    </span>`;
  }

  // A tree without statistics (cờ tướng) shows each move's name instead of games and results.
  function movesTable(node, clickable) {
    const stats = node.total !== null;
    return `<div class="moves-table${stats ? '' : ' named'}" role="table" aria-label="Các nước tiếp theo">
      <div class="moves-head" role="row"><span role="columnheader">Nước</span>${stats
        ? '<span role="columnheader">Ván</span><span role="columnheader">Trắng · Hòa · Đen</span>'
        : '<span role="columnheader">Hướng đi</span>'}</div>
      ${node.moves.map((move) => `<${clickable ? `button type="button" data-play-action="explore-move" data-san="${move.san}"` : 'div'} class="move-row" role="row">
        <b role="cell">${move.san}</b>${stats
          ? `<span role="cell" class="muted">${compact(move.games)}</span><span role="cell">${wdb(move.percent)}</span>`
          : `<span role="cell" class="move-name">${move.name}${move.main ? ' <span class="label-tag good">Chính</span>' : ''}</span>`}
      </${clickable ? 'button' : 'div'}>`).join('')}
    </div>`;
  }

  const guessTitles = { best: 'Đúng rồi', listed: 'Gần đúng', rare: 'Ít gặp' };

  // Guess feedback for a named tree without statistics.
  function namedGuess(grade, san) {
    if (grade.verdict === 'best') return `${san} là nước chính: ${grade.top.name}.`;
    if (grade.verdict === 'listed') return `${san} cũng là một hướng đi (${grade.move.name}). Nước chính là <b>${grade.top.san}</b> — ${grade.top.name}.`;
    return `${san} nằm ngoài cây khai cuộc. Nước chính là <b>${grade.top.san}</b> — ${grade.top.name}.`;
  }

  function explorer(view) {
    const { available, meta, sans, node, opening, board, guessMode, guess, streak, turn } = view;
    const heading = opening?.name ?? (sans.length ? 'Khai cuộc chưa có tên' : 'Thế khởi đầu');
    let panel = '';
    if (!available) {
      panel = `<div class="card explorer-empty"><p class="empty-icon" aria-hidden="true">${V.icons.explorer}</p>
        <p><strong>Chưa có dữ liệu khai cuộc</strong></p>
        <p class="muted">Chạy <code>node tools/build-openings.js</code> để tạo <code>src/opening-data.js</code> (xem README).</p></div>`;
    } else {
      if (guess) {
        const { grade, san } = guess;
        const pct = (share) => `${Math.round(share * 100)}%`;
        const text = grade.share === undefined ? namedGuess(grade, san) : grade.verdict === 'best'
          ? `${san} là nước được chơi nhiều nhất (${pct(grade.share)} ván).`
          : grade.verdict === 'listed'
            ? `${san} là nước phổ biến <b>thứ ${grade.rank}</b> (${pct(grade.share)} ván). Phổ biến nhất là <b>${grade.top.san}</b> (${pct(grade.top.share)}).`
            : `${san} ít khi được chơi ở thế này. Nước phổ biến nhất là <b>${grade.top.san}</b> (${pct(grade.top.share)}).`;
        panel += `<div class="card guess-result ${grade.verdict}" role="status">
          <p class="caption">${guessTitles[grade.verdict]} · chuỗi đúng ${streak}</p>
          <p>${text}</p>
          <p class="muted">Bàn cờ đi tiếp theo ${grade.share === undefined ? 'nước chính' : 'nước phổ biến nhất'}.</p>
        </div>
        ${movesTable(guess.node, false)}`;
      } else if (!node || !node.moves.length) {
        panel += `<div class="card explorer-empty"><p class="empty-icon" aria-hidden="true">${V.icons.explorer}</p>
          <p><strong>Thế này nằm ngoài dữ liệu khai cuộc</strong></p>
          <p class="muted">Dữ liệu gồm các nhánh được chơi nhiều nhất. Lùi lại để xem tiếp.</p></div>`;
      } else if (guessMode) {
        panel += `<div class="card guess-prompt" role="status"><p class="caption">Đoán nước · chuỗi đúng ${streak}</p>
          <p>${V.sides[turn]} đi — đi nước bạn nghĩ ${node.total === null ? 'là nước chính của khai cuộc' : 'được chơi nhiều nhất'}.</p></div>
          <div class="moves-hidden" aria-hidden="true"><i></i><i></i><i></i></div>`;
      } else {
        panel += movesTable(node, true);
      }
    }
    const controls = `<div class="player-actions three">
        <button type="button" class="btn" data-play-action="explore-start"${sans.length ? '' : ' disabled'}>Về đầu</button>
        <button type="button" class="btn" data-play-action="explore-back"${sans.length ? '' : ' disabled'}>Lùi</button>
        ${guess ? '<button type="button" class="btn primary" data-play-action="guess-next">Đoán tiếp</button>'
          : '<button type="button" class="btn" data-play-action="explore-flip">Lật bàn</button>'}
      </div>`;
    return `
      <div class="player explorer">
        <div class="player-top">
          <a class="round-btn" href="#choi" aria-label="Về tab Chơi"><span aria-hidden="true">←</span></a>
          <p class="player-source">Khám phá khai cuộc</p>
          <button type="button" class="guess-switch" data-play-action="guess-toggle" aria-pressed="${guessMode}"${available ? '' : ' disabled'}><i aria-hidden="true"></i>Đoán</button>
        </div>
        <div class="player-layout">
          <div class="player-info">
            <p class="caption player-meta">${opening?.eco ? `${opening.eco} · ` : ''}Khai cuộc</p>
            <h1 id="exercise-title" class="explorer-heading" tabindex="-1">${heading}</h1>
            <p class="muted explorer-line">${sans.length ? moveLine(sans) : 'Chưa đi nước nào'}${node && node.total !== null && !guessMode ? ` · ${node.total.toLocaleString('vi-VN')} ván` : ''}</p>
          </div>
          <div class="board-wrap">
            <div class="board${V.boardClass}" role="grid" aria-label="Bàn cờ khám phá khai cuộc">${board}</div>
          </div>
          <div class="player-panel">
            ${panel}
            ${controls}
            ${meta?.note ? `<p class="player-note">${meta.note}</p>` : meta ? `<p class="player-note">Nguồn: ${meta.source.split(' (')[0]}, rating ${meta.ratings}, ${meta.speeds.length === 3 ? 'blitz, rapid, cổ điển' : meta.speeds.join(', ')}, lấy ${meta.fetched.split('-').slice(0, 2).reverse().join('/')}.</p>` : ''}
          </div>
        </div>
      </div>`;
  }

  return {
    use, personIcon, lessonComplete, chapterUnlocked, nextLesson, solvedCount, learn, puzzles, player, profile, today,
    play, coachSetup, coachGame, explorer, moveLine,
  };
})();
