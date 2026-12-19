'use strict';

const app = document.querySelector('#app');
const promotionDialog = document.querySelector('#promotion');
const promotionOptions = document.querySelector('#promotion-options');
const settingsDialog = document.querySelector('#settings');
const variantSwitch = document.querySelector('[data-variant-switch]');

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const voicePreferenceKey = 'ky-tram-lesson-voice';
const lessonSpeech = typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;
let lessonVoiceEnabled = true;
try {
  lessonVoiceEnabled = storage()?.getItem(voicePreferenceKey) !== 'off';
} catch {
  // The voice toggle still works for this visit when storage is unavailable.
}

let today = Store.dateKey();
// The active game pack (cờ vua or cờ tướng, see variants.js) and the progress of each pack.
let active = Variants.get(Variants.stored(storage()));
const progressBy = new Map();
function loadProgress(pack) {
  return Store.load(storage(), pack.knownIds, today, pack.progressKey, pack.legacyKey);
}
Variants.all().forEach((pack) => progressBy.set(pack.id, loadProgress(pack)));
let progress = progressBy.get(active.id);
let current = null; // { key, kind, exercises, index, session, lastDelta }
let pendingPromotion = null;
let previousHash = null;

function persist() {
  Store.save(storage(), progress, active.progressKey);
}

// Practice days of both games count for the streak.
function allDays() {
  return [...new Set([...progressBy.values()].flatMap(({ days }) => days))].sort();
}

function applyVariant(pack) {
  active = pack;
  progress = progressBy.get(pack.id);
  Views.use(pack);
  Play.use(pack);
  document.body.dataset.variant = pack.id;
  document.querySelectorAll('.tabbar .tab-icon').forEach((icon, index) => {
    if (pack.tabIcons[index]) icon.textContent = pack.tabIcons[index];
  });
  document.querySelectorAll('.brand-mark').forEach((mark) => { mark.textContent = pack.icons.brand; });
  const next = Variants.other(pack.id);
  variantSwitch.setAttribute('aria-label', `Chuyển sang ${next.name.toLowerCase()}`);
  variantSwitch.querySelector('.variant-piece').textContent = next.icons.brand;
  variantSwitch.querySelector('.variant-name').textContent = next.name;
  document.title = `Kỳ Trạm · ${pack.name}`;
}

function refreshDate() {
  today = Store.dateKey();
}

function dailyExercise() {
  const exercise = Store.dailyPuzzle(progress, active.topicExercises, today);
  persist();
  return exercise;
}

// ---- Routing ----
function normalize(hash) {
  if (hash === '' || hash === '#' || hash === '#luyen-tap') return '#hom-nay';
  if (/^#bai-hoc(\/|$)/.test(hash)) return hash.replace('#bai-hoc', '#hoc');
  return hash;
}

function resolve(hash) {
  if (hash === '#hom-nay') return { tab: 'hom-nay', screen: 'today' };
  if (hash === '#hom-nay/puzzle') return { tab: 'hom-nay', screen: 'player', kind: 'daily' };
  if (hash === '#hoc') return { tab: 'hoc', screen: 'learn' };
  const lessonRoute = /^#hoc\/(\d+)\/(\d+)$/.exec(hash);
  if (lessonRoute) {
    const c = Number(lessonRoute[1]);
    const lesson = active.chapters[c]?.lessons[Number(lessonRoute[2])];
    return lesson && Views.chapterUnlocked(c, progress.solved)
      ? { tab: 'hoc', screen: 'player', kind: 'lesson', lesson }
      : { redirect: '#hoc' };
  }
  if (hash === '#puzzles') return { tab: 'puzzles', screen: 'puzzles' };
  const topicRoute = /^#puzzles\/(\w+)$/.exec(hash);
  if (topicRoute) {
    const topic = active.puzzleTopics.find(({ id }) => id === topicRoute[1]);
    return topic ? { tab: 'puzzles', screen: 'player', kind: 'topic', topic } : { redirect: '#puzzles' };
  }
  if (hash === '#choi') return { tab: 'choi', screen: 'play' };
  if (hash === '#choi/huan-luyen') return { tab: 'choi', screen: 'coach' };
  if (hash === '#choi/khai-cuoc') return { tab: 'choi', screen: 'explorer' };
  if (hash === '#ho-so') return { tab: 'ho-so', screen: 'profile' };
  return { redirect: '#hom-nay' };
}

function currentRoute() {
  const hash = normalize(location.hash);
  if (hash !== location.hash) history.replaceState(null, '', hash);
  const route = resolve(hash);
  if (route.redirect) {
    history.replaceState(null, '', route.redirect);
    return { ...resolve(route.redirect), hash: route.redirect };
  }
  return { ...route, hash };
}

function firstOpen(exercises) {
  return Math.max(exercises.findIndex(({ id }) => !progress.solved.has(id)), 0);
}

function openPlayer(route) {
  if (current?.key === route.hash) return;
  const exercises = route.kind === 'lesson' ? route.lesson.exercises
    : route.kind === 'topic' ? route.topic.exercises
    : [dailyExercise()];
  current = { key: route.hash, route, exercises, index: 0, session: null, lastDelta: 0 };
  startExercise(route.kind === 'daily' ? 0 : firstOpen(exercises));
}

function startExercise(index) {
  if (current.route.kind === 'lesson') lessonSpeech?.cancel();
  current.index = index;
  current.session = Player.createSession(current.exercises[index], active.Rules);
  current.lastDelta = 0;
}

function rateable() {
  return current.route.kind !== 'lesson' && Store.canRate(progress, current.session.exercise);
}

function applyRating(won) {
  if (!rateable()) return 0;
  const delta = Store.ratePuzzle(progress, current.session.exercise, won, today);
  current.lastDelta = delta;
  persist();
  return delta;
}

function playerView() {
  const { route, session, exercises, index } = current;
  const exercise = session.exercise;
  if (route.kind === 'lesson') {
    const finished = exercises.every(({ id }) => progress.solved.has(id));
    const nextOpen = exercises.findIndex(({ id }) => !progress.solved.has(id));
    return {
      session,
      back: { href: '#hoc', label: 'Về lộ trình học' },
      title: route.lesson.title,
      heading: exercise.title,
      goal: exercise.goal,
      meta: `Thế cờ ${index + 1}/${exercises.length}`,
      rating: null,
      voiceEnabled: lessonSpeech ? lessonVoiceEnabled : null,
      nextLabel: finished || nextOpen < 0 ? 'Về lộ trình' : 'Tiếp theo',
      note: route.lesson.description,
      hintFallback: route.lesson.description,
    };
  }
  const topic = route.kind === 'topic' ? route.topic : active.puzzleTopics.find(({ id }) => id === exercise.topic);
  return {
    session,
    back: route.kind === 'topic' ? { href: '#puzzles', label: 'Về danh sách chủ đề' } : { href: '#hom-nay', label: 'Về Hôm nay' },
    title: route.kind === 'topic' ? topic.title : 'Puzzle hôm nay',
    heading: topic.prompt,
    goal: topic.goal,
    meta: `Độ khó ${exercise.rating}${route.kind === 'topic' ? ` · ${index + 1}/${exercises.length}` : ''}`,
    rating: progress.rating,
    delta: current.lastDelta,
    canSkip: route.kind === 'topic',
    nextLabel: route.kind === 'daily' ? 'Về Hôm nay' : 'Tiếp theo',
    hintFallback: topic.goal,
  };
}

function render(focusSquare) {
  const route = currentRoute();
  document.querySelectorAll('[data-tab]').forEach((link) => {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.body.dataset.screen = route.screen;
  if (route.screen === 'player') {
    openPlayer(route);
    app.innerHTML = Views.player(playerView());
  } else {
    current = null;
    const data = { progress, solved: progress.solved, today, days: allDays() };
    if (route.screen === 'today') {
      const daily = dailyExercise();
      app.innerHTML = Views.today({ ...data, daily, dailyTopic: active.puzzleTopics.find(({ id }) => id === daily.topic), play: Play.summary() });
    } else if (route.screen === 'learn') app.innerHTML = Views.learn(data);
    else if (route.screen === 'play') app.innerHTML = Views.play(Play.summary());
    else if (route.screen === 'coach' || route.screen === 'explorer') app.innerHTML = Play.html(route.screen);
    else if (route.screen === 'puzzles') app.innerHTML = Views.puzzles(data);
    else {
      app.innerHTML = Views.profile(data);
      Account.paintProfile();
    }
  }
  if (focusSquare) app.querySelector(`[data-square="${focusSquare}"]`)?.focus();
  return route;
}

// ---- Solving ----
const lessonMoveLines = {
  illegal: [
    'Thử ô khác nha!',
    'Nhìn ô đang sáng nhé!',
    'Ô đó chưa đi được.',
    'Chọn lại ô đến nhé!',
  ],
  wrong: [
    'Thử nước khác nha!',
    'Xem lại mục tiêu nhé!',
    'Thử hướng khác xem!',
    'Mình thử lại nhé!',
  ],
  continue: ['Hay đó, đi tiếp nha!', 'Đúng hướng rồi!', 'Tới lượt bạn rồi!', 'Tìm nước tiếp nhé!'],
  solved: ['Giỏi quá!', 'Bạn làm được rồi!', 'Tuyệt vời!', 'Giải đẹp lắm!', 'Xong rồi, hay quá!'],
  mate: ['Chiếu hết rồi!', 'Chiếu hết đẹp lắm!', 'Chiếu hết, hay quá!'],
};
const lessonMoveLineIndex = { illegal: 0, wrong: 0, continue: 0, solved: 0, mate: 0 };

function speakLessonFeedback(text) {
  if (!lessonSpeech || !lessonVoiceEnabled) return;
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
  utterance.rate = 0.95;
  utterance.pitch = 1.1;
  const voices = lessonSpeech.getVoices();
  const voice = voices.find(({ lang }) => lang.toLowerCase() === 'vi-vn')
    ?? voices.find(({ lang }) => /^vi(?:-|$)/i.test(lang));
  if (voice) utterance.voice = voice;
  lessonSpeech.cancel();
  lessonSpeech.speak(utterance);
}

function showMoveFeedback(status, focusSquare) {
  const { feedback, game } = current.session;
  if (current.route.kind === 'lesson') {
    const outcome = status === 'solved' && game.isCheckmate() ? 'mate' : status;
    const lines = lessonMoveLines[outcome];
    const index = lessonMoveLineIndex[outcome];
    lessonMoveLineIndex[outcome] = (index + 1) % lines.length;
    feedback.title = lines[index];
  }
  render(focusSquare);
  if (feedback.title) speakLessonFeedback(feedback.title);
}

function playMove(input, focusSquare) {
  const { session } = current;
  const wasClean = session.clean;
  const result = Player.attempt(session, input);
  if (result.status === 'illegal') {
    session.feedback = { kind: 'wrong', text: 'Quân đã chọn không thể đi đến ô đó.' };
  } else if (result.status === 'wrong') {
    const delta = wasClean ? applyRating(false) : 0;
    session.feedback = { kind: 'wrong', text: 'Nước đi hợp lệ nhưng chưa đạt mục tiêu. Hãy thử nước khác.', delta };
  } else if (result.status === 'continue') {
    session.feedback = { kind: 'continue', text: session.exercise.replyText ?? 'Đối thủ đã đáp lại. Hãy tìm nước tiếp theo.' };
  } else {
    const delta = session.clean ? applyRating(true) : 0;
    Store.markSolved(progress, session.exercise.id, today);
    persist();
    session.feedback = { kind: 'success', text: session.exercise.success ?? 'Bạn đã giải đúng thế cờ.', delta };
  }
  showMoveFeedback(result.status, focusSquare);
}

function selectSquare(square, keyboard) {
  const { session } = current;
  if (session.complete) return;
  const focusSquare = keyboard ? square : undefined;
  const piece = session.game.get(square);
  if (piece?.color === session.game.turn()) {
    session.selected = session.selected === square ? null : square;
    render(focusSquare);
    return;
  }
  if (!session.selected) return;
  const attempts = Player.legalTargets(session, session.selected).filter((move) => move.to === square);
  if (attempts.length === 0) {
    session.feedback = { kind: 'wrong', text: 'Quân đã chọn không thể đi đến ô đó.' };
    showMoveFeedback('illegal', focusSquare);
    return;
  }
  if (attempts[0].promotion) {
    askPromotion(session.selected, square, attempts.map(({ promotion }) => promotion), (move, keyboardPick) => {
      if (current) playMove(move, keyboardPick ? move.to : undefined);
    });
    return;
  }
  playMove({ from: session.selected, to: square }, focusSquare);
}

function revealHeading(keyboard) {
  const heading = app.querySelector('#exercise-title');
  if (!heading) return;
  if (keyboard) heading.focus({ preventScroll: true });
  const { top, bottom } = heading.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) heading.scrollIntoView({ block: 'center' });
}

function goNext() {
  const { route, exercises, index } = current;
  if (route.kind === 'daily') {
    location.hash = '#hom-nay';
    return false;
  }
  if (route.kind === 'lesson') {
    const nextOpen = exercises.findIndex(({ id }) => !progress.solved.has(id));
    if (nextOpen < 0) {
      location.hash = '#hoc';
      return false;
    }
    startExercise(nextOpen);
    return true;
  }
  const after = [...exercises.keys()].map((offset) => (index + 1 + offset) % exercises.length)
    .find((candidate) => !progress.solved.has(exercises[candidate].id));
  startExercise(after ?? (index + 1) % exercises.length);
  return true;
}

app.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const keyboard = event.detail === 0;
  if (button.dataset.square && current) {
    selectSquare(button.dataset.square, keyboard);
    return;
  }
  const action = button.dataset.action;
  if (action === 'settings') {
    openSettings();
    return;
  }
  if (action === 'account') {
    Account.open();
    return;
  }
  if (!current) return;
  switch (action) {
    case 'lesson-voice':
      lessonVoiceEnabled = !lessonVoiceEnabled;
      button.setAttribute('aria-pressed', String(lessonVoiceEnabled));
      if (!lessonVoiceEnabled) lessonSpeech?.cancel();
      try {
        storage()?.setItem(voicePreferenceKey, lessonVoiceEnabled ? 'on' : 'off');
      } catch {
        // Keep the in-memory choice.
      }
      return;
    case 'reset':
      startExercise(current.index);
      break;
    case 'hint': {
      const view = playerView();
      const wasClean = current.session.clean;
      const hint = Player.hint(current.session, view.hintFallback);
      const delta = wasClean ? applyRating(false) : 0;
      current.session.feedback = { kind: 'hint', text: hint.text, delta };
      break;
    }
    case 'skip':
      startExercise((current.index + 1) % current.exercises.length);
      render();
      revealHeading(keyboard);
      return;
    case 'next':
      if (!goNext()) return;
      render();
      revealHeading(keyboard);
      return;
    default:
      return;
  }
  render();
  if (keyboard) (app.querySelector(`[data-action="${action}"]`) ?? app.querySelector('[data-square]'))?.focus();
});

app.addEventListener('keydown', (event) => {
  const square = event.target.dataset?.square;
  if (!square) return;
  // Chess has 8 columns, the xiangqi board 9 intersections per row.
  const columns = event.target.closest('.xq-board') ? 9 : 8;
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
  if (offset === undefined) return;
  event.preventDefault();
  const squares = [...app.querySelectorAll('[data-square]')];
  const index = squares.indexOf(event.target);
  if ((offset === -1 && index % columns === 0) || (offset === 1 && index % columns === columns - 1)) return;
  squares[index + offset]?.focus();
});

// Shared by the solving screen and the play screens: onPick(move, keyboard) runs after a piece is chosen.
function askPromotion(from, to, choices, onPick) {
  pendingPromotion = { from, to, onPick };
  promotionOptions.innerHTML = choices.map((promotion) => `
    <button type="button" class="promotion-piece" data-promotion="${promotion}" aria-label="Phong ${Player.pieceNames[promotion]}">
      <span aria-hidden="true">${Player.symbols[promotion]}</span>${Player.pieceNames[promotion]}
    </button>`).join('');
  promotionDialog.showModal();
}

promotionOptions.addEventListener('click', (event) => {
  const promotion = event.target.closest('[data-promotion]')?.dataset.promotion;
  if (!promotion || !pendingPromotion) return;
  const { from, to, onPick } = pendingPromotion;
  promotionDialog.close();
  onPick({ from, to, promotion }, event.detail === 0);
});
document.querySelector('#cancel-promotion').addEventListener('click', () => promotionDialog.close());
promotionDialog.addEventListener('close', () => { pendingPromotion = null; });

// ---- Settings ----
function openSettings() {
  settingsDialog.dataset.step = 'menu';
  settingsDialog.showModal();
}

settingsDialog.addEventListener('click', (event) => {
  const action = event.target.closest('[data-settings]')?.dataset.settings;
  if (action === 'ask') settingsDialog.dataset.step = 'confirm';
  if (action === 'back') settingsDialog.dataset.step = 'menu';
  if (action === 'close') settingsDialog.close();
  if (action === 'clear') {
    Variants.all().forEach((pack) => {
      Store.clear(storage(), pack.progressKey, pack.legacyKey);
      progressBy.set(pack.id, Store.load(null, pack.knownIds, today));
    });
    Play.clear();
    progress = progressBy.get(active.id);
    persist();
    settingsDialog.close();
    render();
  }
});

// ---- Switching game ----
variantSwitch.addEventListener('click', (event) => {
  if (current?.route.kind === 'lesson') lessonSpeech?.cancel();
  current = null;
  applyVariant(Variants.other(active.id));
  Variants.remember(storage(), active.id);
  const root = Variants.rootHash(location.hash);
  if (location.hash === root) {
    refreshDate();
    render();
    window.scrollTo(0, 0);
  } else {
    location.hash = root;
  }
  // Keyboard users keep focus on the switch so they can switch back at once.
  if (event.detail === 0) variantSwitch.focus();
});

// ---- Navigation ----
window.addEventListener('hashchange', () => {
  if (current?.route.kind === 'lesson') lessonSpeech?.cancel();
  if (promotionDialog.open) promotionDialog.close();
  if (settingsDialog.open) settingsDialog.close();
  Account.close();
  refreshDate();
  const leaving = previousHash;
  const route = render();
  previousHash = route.hash;
  window.scrollTo(0, 0);
  if (route.screen === 'player') {
    app.querySelector('#exercise-title')?.focus({ preventScroll: true });
  } else {
    // Coming back from an exercise: focus the card that opened it.
    const origin = leaving && app.querySelector(`a[href="${leaving}"]`);
    if (origin) {
      origin.focus({ preventScroll: true });
      origin.scrollIntoView({ block: 'center' });
    } else {
      app.querySelector('h1')?.focus({ preventScroll: true });
    }
  }
});

applyVariant(active);

Play.init({
  app,
  storage,
  render,
  practiced() {
    refreshDate();
    Store.recordPractice(progress, today);
    persist();
  },
});

previousHash = render().hash;
