'use strict';

// Progress, puzzle rating, practice days and the daily puzzle. No DOM access, so tests can load it in Node.
const Store = (() => {
  const LEGACY_KEY = 'ky-tram-progress-v1';
  const KEY = 'ky-tram-progress-v2';
  const START_RATING = 600;
  const K_FACTOR = 32;
  const HISTORY_LIMIT = 90;

  function dateKey(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDate(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function shiftDate(key, days) {
    const date = parseDate(key);
    date.setDate(date.getDate() + days);
    return dateKey(date);
  }

  function blank(today) {
    return {
      solved: new Set(),
      rated: new Set(),
      rating: START_RATING,
      history: [],
      days: [],
      firstTry: { solved: 0, total: 0 },
      daily: null,
      createdAt: today,
    };
  }

  function read(storage, key) {
    try {
      return JSON.parse(storage?.getItem(key));
    } catch {
      return null;
    }
  }

  // knownIds filters out ids of exercises that no longer exist.
  // key/legacyKey default to the chess keys; the xiangqi pack passes its own key and no legacy key.
  function load(storage, knownIds, today = dateKey(), key = KEY, legacyKey = LEGACY_KEY) {
    const state = blank(today);
    const known = new Set(knownIds);
    const keep = (ids) => new Set((Array.isArray(ids) ? ids : []).filter((id) => known.has(id)));
    const stored = read(storage, key);
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      state.solved = keep(stored.solved);
      state.rated = new Set(Array.isArray(stored.rated) ? stored.rated : []);
      state.rating = Number.isFinite(stored.rating) ? stored.rating : START_RATING;
      state.history = Array.isArray(stored.history) ? stored.history.slice(-HISTORY_LIMIT) : [];
      state.days = Array.isArray(stored.days) ? [...new Set(stored.days)].sort() : [];
      state.firstTry = {
        solved: Number(stored.firstTry?.solved) || 0,
        total: Number(stored.firstTry?.total) || 0,
      };
      state.daily = stored.daily?.date && stored.daily?.id ? stored.daily : null;
      state.createdAt = typeof stored.createdAt === 'string' ? stored.createdAt : today;
      return state;
    }
    // Version 1 stored only an array of solved ids. Keep it untouched so an older copy still works.
    state.solved = legacyKey ? keep(read(storage, legacyKey)) : new Set();
    return state;
  }

  function serialize(state) {
    return {
      solved: [...state.solved],
      rated: [...state.rated],
      rating: state.rating,
      history: state.history,
      days: state.days,
      firstTry: state.firstTry,
      daily: state.daily,
      createdAt: state.createdAt,
    };
  }

  function save(storage, state, key = KEY) {
    try {
      storage?.setItem(key, JSON.stringify(serialize(state)));
      return true;
    } catch {
      return false;
    }
  }

  function clear(storage, key = KEY, legacyKey = LEGACY_KEY) {
    try {
      storage?.removeItem(key);
      if (legacyKey) storage?.removeItem(legacyKey);
    } catch {
      // Nothing else to clear when storage is unavailable.
    }
  }

  function recordDay(state, today) {
    if (!state.days.includes(today)) state.days = [...state.days, today].sort();
  }

  // A finished practice game or opening drill counts as practice for the streak, without touching rating.
  function recordPractice(state, today = dateKey()) {
    recordDay(state, today);
  }

  function markSolved(state, id, today = dateKey()) {
    state.solved.add(id);
    recordDay(state, today);
  }

  function expectedScore(rating, puzzleRating) {
    return 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  }

  // A puzzle counts once: the first attempt on a puzzle that was never solved or rated before.
  function canRate(state, exercise) {
    return Number.isFinite(exercise?.rating) && !state.rated.has(exercise.id) && !state.solved.has(exercise.id);
  }

  function ratePuzzle(state, exercise, won, today = dateKey()) {
    if (!canRate(state, exercise)) return 0;
    const delta = Math.round(K_FACTOR * ((won ? 1 : 0) - expectedScore(state.rating, exercise.rating)));
    state.rating = Math.max(100, state.rating + delta);
    state.rated.add(exercise.id);
    state.firstTry.total += 1;
    if (won) state.firstTry.solved += 1;
    if (!state.history.length) state.history.push([today, state.rating - delta]);
    state.history.push([today, state.rating]);
    state.history = state.history.slice(-HISTORY_LIMIT);
    recordDay(state, today);
    return delta;
  }

  function currentStreak(days, today = dateKey()) {
    const set = new Set(days);
    let cursor = set.has(today) ? today : shiftDate(today, -1);
    let count = 0;
    while (set.has(cursor)) {
      count += 1;
      cursor = shiftDate(cursor, -1);
    }
    return count;
  }

  function bestStreak(days) {
    let best = 0;
    let run = 0;
    let previous;
    [...new Set(days)].sort().forEach((day) => {
      run = previous && shiftDate(previous, 1) === day ? run + 1 : 1;
      best = Math.max(best, run);
      previous = day;
    });
    return best;
  }

  // Monday to Sunday of the week that contains today.
  function weekDays(today = dateKey()) {
    const offset = (parseDate(today).getDay() + 6) % 7;
    return Array.from({ length: 7 }, (_, index) => shiftDate(today, index - offset));
  }

  function hash(text) {
    let value = 2166136261;
    for (const char of text) {
      value ^= char.codePointAt(0);
      value = Math.imul(value, 16777619);
    }
    return value >>> 0;
  }

  // The daily puzzle is chosen once per day near the player's rating and stays fixed for that day.
  function dailyPuzzle(state, exercises, today = dateKey()) {
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    if (state.daily?.date === today && byId.has(state.daily.id)) return byId.get(state.daily.id);
    const open = exercises.filter(({ id }) => !state.solved.has(id));
    const pool = (open.length ? open : exercises)
      .map((exercise) => ({ exercise, distance: Math.abs(exercise.rating - state.rating) }))
      .sort((a, b) => a.distance - b.distance || a.exercise.id.localeCompare(b.exercise.id));
    const near = pool.filter(({ distance }) => distance <= 150);
    const candidates = (near.length >= 10 ? near : pool.slice(0, 30)).map(({ exercise }) => exercise);
    const choice = candidates[hash(today) % candidates.length];
    state.daily = { date: today, id: choice.id };
    return choice;
  }

  return {
    LEGACY_KEY, KEY, START_RATING,
    dateKey, shiftDate, load, save, clear, markSolved, recordPractice, canRate, ratePuzzle,
    expectedScore, currentStreak, bestStreak, weekDays, dailyPuzzle,
  };
})();
