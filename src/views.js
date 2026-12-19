'use strict';

// HTML for every screen. Each function takes plain data and returns a string.
const Views = (() => {
  const { symbols } = Player;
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
    return `<span class="turn-dot ${color}" aria-hidden="true"></span>${color === 'w' ? 'Trắng đi' : 'Đen đi'}`;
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
            <div class="board" role="grid" aria-label="Bàn cờ, ${session.playerColor === 'w' ? 'bạn cầm quân trắng' : 'bạn cầm quân đen'}">${Player.renderBoard(session)}</div>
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

  function profile({ progress, today }) {
    const { solved } = progress;
    const lessonsDone = chapters.flatMap(({ lessons }) => lessons).filter((lesson) => lessonComplete(lesson, solved)).length;
    const puzzlesDone = topicExercises.filter(({ id }) => solved.has(id)).length;
    const chaptersDone = chapters.filter(({ lessons }) => lessons.every((lesson) => lessonComplete(lesson, solved))).length;
    const [year, month] = progress.createdAt.split('-').map(Number);
    const gain = progress.rating - Store.START_RATING;
    return `
      <div class="profile-head">
        <span class="avatar" aria-hidden="true">♚</span>
        <div><h1 id="profile-name" tabindex="-1">Bạn</h1><p class="muted">Học từ tháng ${month}/${year}</p></div>
        <button type="button" class="round-btn" data-action="settings" aria-label="Cài đặt">${gearIcon}</button>
      </div>
      <button type="button" class="btn account-button" data-action="account">Tài khoản</button>
      <div class="profile-grid">
        <section class="card rating-card" aria-labelledby="rating-title">
          <div class="card-row"><h2 class="caption" id="rating-title">Rating</h2>
            <span class="card-aside">${progress.history.length < 2 ? 'Điểm xuất phát' : `${signed(gain)} so với lúc đầu`}</span></div>
          <p class="rating-value">${progress.rating}</p>
          ${ratingChart(progress.history, progress.rating)}
          <a class="btn cta" href="#hom-nay/puzzle">Giải puzzle hôm nay</a>
        </section>
        ${weekCard(progress.days, today)}
        <section aria-labelledby="milestones-title" class="profile-section">
          <h2 class="caption" id="milestones-title">Cột mốc</h2>
          <div class="milestones">
            ${milestone({ icon: '♞', tone: 'green', value: lessonsDone, label: 'Bài học', tiers: [1, 5, 10, 22] })}
            ${milestone({ icon: '♛', tone: 'green', value: puzzlesDone, label: 'Puzzle', tiers: [10, 50, 100, 500] })}
            ${milestone({ icon: '♜', tone: 'peach', value: Store.bestStreak(progress.days), label: 'Chuỗi ngày tốt nhất', tiers: [3, 7, 14, 30] })}
            ${milestone({ icon: '♚', tone: 'rose', value: chaptersDone, label: 'Chương hoàn thành', tiers: [1, 2, 3, 4, 5], suffix: `/${chapters.length}` })}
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
  function today({ progress, today: date, daily, dailyTopic }) {
    const { solved } = progress;
    const streak = Store.currentStreak(progress.days, date);
    const next = nextLesson(solved);
    const dailyDone = solved.has(daily.id);
    return `
      <div class="today-brand"><span class="brand-mark" aria-hidden="true">♞</span>Kỳ Trạm</div>
      <div class="page-heading">
        <p class="eyebrow">${longDate(date)}</p>
        <h1 tabindex="-1">Chào bạn</h1>
      </div>
      <div class="today-grid">
        <section class="card streak-card" aria-labelledby="streak-title">
          <div><h2 class="caption" id="streak-title">Chuỗi ngày</h2>
          <p class="streak-value"><span aria-hidden="true">🔥</span> ${streak} <span class="muted">ngày liên tiếp</span></p></div>
          <a class="chip" href="#ho-so">Rating ${progress.rating}</a>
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
      </div>`;
  }

  return { personIcon, lessonComplete, chapterUnlocked, nextLesson, solvedCount, learn, puzzles, player, profile, today };
})();
