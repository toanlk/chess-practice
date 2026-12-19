'use strict';

const app = document.querySelector('#app');
const promotionDialog = document.querySelector('#promotion');
const promotionOptions = document.querySelector('#promotion-options');
const settingsDialog = document.querySelector('#settings');

const lessonExercises = chapters.flatMap(({ lessons }) => lessons.flatMap(({ exercises }) => exercises));
const knownIds = [...puzzles, ...topicExercises, ...lessonExercises].map(({ id }) => id);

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
let progress = Store.load(storage(), knownIds, today);
let current = null; // { key, kind, exercises, index, session, lastDelta }
let pendingPromotion = null;
let previousHash = null;

function persist() {
  Store.save(storage(), progress);
}

function refreshDate() {
  today = Store.dateKey();
}

function dailyExercise() {
  const exercise = Store.dailyPuzzle(progress, topicExercises, today);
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
    const lesson = chapters[c]?.lessons[Number(lessonRoute[2])];
    return lesson && Views.chapterUnlocked(c, progress.solved)
      ? { tab: 'hoc', screen: 'player', kind: 'lesson', lesson }
      : { redirect: '#hoc' };
  }
  if (hash === '#puzzles') return { tab: 'puzzles', screen: 'puzzles' };
  const topicRoute = /^#puzzles\/(\w+)$/.exec(hash);
  if (topicRoute) {
    const topic = puzzleTopics.find(({ id }) => id === topicRoute[1]);
    return topic ? { tab: 'puzzles', screen: 'player', kind: 'topic', topic } : { redirect: '#puzzles' };
  }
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
  current.session = Player.createSession(current.exercises[index]);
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
  const topic = route.kind === 'topic' ? route.topic : puzzleTopics.find(({ id }) => id === exercise.topic);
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
    const data = { progress, solved: progress.solved, today };
    if (route.screen === 'today') {
      const daily = dailyExercise();
      app.innerHTML = Views.today({ ...data, daily, dailyTopic: puzzleTopics.find(({ id }) => id === daily.topic) });
    } else if (route.screen === 'learn') app.innerHTML = Views.learn(data);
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
    'Ô đó nằm ngoài đường đi của quân này rồi. Thử ô khác nhé!',
    'Quân này chưa tới được ô đó. Nhìn lại các ô đang sáng nha!',
    'Mình chọn lại ô đến nhé. Quân này không đi được tới đó.',
    'Ô đó chưa đi được đâu. Thử một ô trên đường đi của quân này nhé!',
  ],
  wrong: [
    'Nước đó đi được, nhưng chưa đạt mục tiêu. Mình thử thêm một nước nhé!',
    'Thử hay đó! Mình nhìn lại mục tiêu rồi chọn nước khác nha.',
    'Chưa trúng ý của thế cờ này rồi. Bạn thử một hướng khác nhé!',
    'Cứ thong thả nha. Tìm một nước khác giúp bạn đạt mục tiêu của bài nhé!',
  ],
  continue: ['Hay đó!', 'Đúng hướng rồi!', 'Nước đi đẹp đó!', 'Chuẩn rồi, mình đi tiếp nhé!'],
  solved: ['Giỏi quá!', 'Bạn làm được rồi!', 'Tuyệt vời!', 'Giải đẹp lắm!', 'Hay lắm, xong rồi!'],
};
const lessonMoveLineIndex = { illegal: 0, wrong: 0, continue: 0, solved: 0 };

function speakLessonFeedback({ title, text }) {
  if (current.route.kind !== 'lesson' || !lessonSpeech || !lessonVoiceEnabled) return;
  const utterance = new window.SpeechSynthesisUtterance(title ? `${title} ${text}` : text);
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
  const { feedback } = current.session;
  if (current.route.kind === 'lesson') {
    const lines = lessonMoveLines[status];
    const index = lessonMoveLineIndex[status];
    lessonMoveLineIndex[status] = (index + 1) % lines.length;
    if (feedback.kind === 'wrong') feedback.text = lines[index];
    else feedback.title = lines[index];
  }
  render(focusSquare);
  speakLessonFeedback(feedback);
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
    pendingPromotion = { from: session.selected, to: square };
    promotionOptions.innerHTML = attempts.map(({ promotion }) => `
      <button type="button" class="promotion-piece" data-promotion="${promotion}" aria-label="Phong ${Player.pieceNames[promotion]}">
        <span aria-hidden="true">${Player.symbols[promotion]}</span>${Player.pieceNames[promotion]}
      </button>`).join('');
    promotionDialog.showModal();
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
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
  if (offset === undefined) return;
  event.preventDefault();
  const squares = [...app.querySelectorAll('[data-square]')];
  const index = squares.indexOf(event.target);
  if ((offset === -1 && index % 8 === 0) || (offset === 1 && index % 8 === 7)) return;
  squares[index + offset]?.focus();
});

promotionOptions.addEventListener('click', (event) => {
  const promotion = event.target.closest('[data-promotion]')?.dataset.promotion;
  if (!promotion || !pendingPromotion || !current) return;
  const move = { ...pendingPromotion, promotion };
  promotionDialog.close();
  playMove(move, event.detail === 0 ? move.to : undefined);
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
    Store.clear(storage());
    progress = Store.load(null, knownIds, today);
    persist();
    settingsDialog.close();
    render();
  }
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

previousHash = render().hash;
