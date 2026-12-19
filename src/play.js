'use strict';

// Controllers for the Play tab: the practice game with coach Mirai and the opening explorer.
// main.js owns routing; it calls Play.html(screen) to draw and Play.init(...) once at start.
const Play = (() => {
  const GAME_KEY = 'ky-tram-game-v1';
  const COACH_DELAY = 350;
  let env = null; // { app, storage, render, practiced }

  // The active game pack (see variants.js). Each pack keeps its own game, setup and explorer state.
  let V = null;
  let Chess = null;
  let Coach = null;
  let Openings = null;
  const stash = new Map();

  // ---- Practice game ----
  let setup = { color: 'w', level: 'medium' };
  let game = null; // Coach state
  let ui = { selected: null, hint: null, feedback: null, thinking: false, confirmResign: false };
  let timer = null;
  let loaded = false;

  function loadGame() {
    if (loaded) return;
    loaded = true;
    try {
      game = Coach.restore(JSON.parse(env.storage()?.getItem(V.gameKey)));
    } catch {
      game = null;
    }
    if (game) ui.feedback = Coach.status(game).over && !game.log.length ? null : lastFeedback();
  }

  function saveGame() {
    try {
      if (game) env.storage()?.setItem(V.gameKey, JSON.stringify(Coach.serialize(game)));
      else env.storage()?.removeItem(V.gameKey);
    } catch {
      // The game still works for this visit.
    }
  }

  function lastFeedback() {
    const entry = game.log[game.log.length - 1];
    if (!entry) {
      return { text: game.color === 'w' ? 'Bạn đi trước. Chúc ván cờ vui!' : `Cô ${Coach.NAME} đi trước, bạn cầm ${V.sides.b}.` };
    }
    return { label: entry.label, text: entry.text, reply: entry.reply?.text };
  }

  function onScreen(screen) {
    return document.body.dataset.screen === screen;
  }

  function checkOver() {
    if (Coach.status(game).over) env.practiced();
  }

  function scheduleCoach() {
    if (timer || !game || !Coach.coachToMove(game)) return;
    ui.thinking = true;
    timer = setTimeout(() => {
      timer = null;
      const state = game;
      if (!state || !Coach.coachToMove(state)) return;
      const reply = Coach.coachMove(state);
      ui.thinking = false;
      if (ui.feedback && state.log.length) ui.feedback.reply = reply.text;
      else ui.feedback = { text: reply.text };
      checkOver();
      saveGame();
      if (onScreen('coach')) env.render();
    }, COACH_DELAY);
  }

  function cancelCoach() {
    clearTimeout(timer);
    timer = null;
    ui.thinking = false;
  }

  function coachHtml() {
    loadGame();
    if (!game) return Views.coachSetup(setup);
    scheduleCoach();
    const board = V.renderBoard(
      { game: game.game, playerColor: game.color, selected: ui.selected, lastMove: game.lastMove },
      { marked: ui.hint },
    );
    return Views.coachGame({
      state: game, status: Coach.status(game), board, feedback: ui.feedback, thinking: ui.thinking, confirmResign: ui.confirmResign,
    });
  }

  function startGame() {
    const color = setup.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : setup.color;
    game = Coach.newGame({ color, level: setup.level });
    ui = { selected: null, hint: null, feedback: lastFeedback(), thinking: false, confirmResign: false };
    saveGame();
  }

  function playerMove(move) {
    const result = Coach.playerMove(game, move);
    ui.selected = null;
    if (result.status === 'illegal') {
      ui.feedback = { kind: 'wrong', text: 'Quân đã chọn không thể đi đến ô đó.' };
      return;
    }
    ui.hint = null;
    ui.feedback = { label: result.review.label, text: result.review.text };
    checkOver();
    saveGame();
  }

  function coachSquare(square) {
    if (!game || ui.thinking || !Coach.playerToMove(game)) return;
    const board = game.game;
    const piece = board.get(square);
    if (piece?.color === game.color) {
      ui.selected = ui.selected === square ? null : square;
      return 'render';
    }
    if (!ui.selected) return null;
    const targets = board.moves({ square: ui.selected, verbose: true }).filter((move) => move.to === square);
    if (!targets.length) {
      ui.selected = null;
      ui.feedback = { kind: 'wrong', text: 'Quân đã chọn không thể đi đến ô đó.' };
      return 'render';
    }
    if (targets[0].promotion) {
      const from = ui.selected;
      askPromotion(from, square, targets.map(({ promotion }) => promotion), (move, keyboard) => {
        if (!game) return;
        playerMove(move);
        env.render(keyboard ? move.to : undefined);
      });
      return null;
    }
    playerMove({ from: ui.selected, to: square });
    return 'render';
  }

  function coachAction(action, button) {
    switch (action) {
      case 'color':
        setup.color = button.dataset.value;
        return true;
      case 'level':
        setup.level = button.dataset.value;
        return true;
      case 'start':
        startGame();
        return true;
      case 'new':
        cancelCoach();
        game = null;
        saveGame();
        return true;
      case 'takeback': {
        cancelCoach();
        const wasResigned = game.resigned;
        if (Coach.takeback(game)) {
          const text = wasResigned ? 'Mình chơi tiếp nhé.' : 'Đã lùi lại. Bạn thử một nước khác nhé.';
          ui = { selected: null, hint: null, feedback: { text }, thinking: false, confirmResign: false };
          saveGame();
        }
        return true;
      }
      case 'hint': {
        const hint = Coach.hint(game);
        if (hint) {
          ui.hint = hint.square;
          ui.feedback = { kind: 'hint', text: hint.text };
        }
        return true;
      }
      case 'resign':
        ui.confirmResign = true;
        return true;
      case 'resign-no':
        ui.confirmResign = false;
        return true;
      case 'resign-yes':
        ui.confirmResign = false;
        Coach.resign(game);
        ui.feedback = { text: 'Không sao, thua để học. Bấm “Đi lại” để chơi tiếp ván này, hoặc bắt đầu ván mới.' };
        checkOver();
        saveGame();
        return true;
      default:
        return false;
    }
  }

  // ---- Opening explorer ----
  function freshExplore() {
    return { game: new Chess(), orientation: 'w', guessMode: false, guess: null, streak: 0, selected: null, guessed: false };
  }
  let explore = null;

  function fens() {
    const probe = new Chess();
    const list = [probe.fen()];
    explore.game.history().forEach((san) => {
      probe.move(san);
      list.push(probe.fen());
    });
    return list;
  }

  function explorerHtml() {
    const { game: board } = explore;
    const history = board.history({ verbose: true });
    const lastMove = history[history.length - 1] ?? null;
    const node = Openings.lookup(board.fen());
    return Views.explorer({
      available: Openings.available(),
      meta: Openings.meta(),
      sans: board.history(),
      node,
      opening: Openings.name(fens()),
      board: V.renderBoard(
        { game: board, playerColor: board.turn(), selected: explore.selected, lastMove },
        { orientation: explore.orientation },
      ),
      guessMode: explore.guessMode,
      guess: explore.guess,
      streak: explore.streak,
      turn: board.turn(),
    });
  }

  function explorePlay(move) {
    const { game: board } = explore;
    explore.selected = null;
    if (explore.guessMode && !explore.guess) {
      const fen = board.fen();
      const node = Openings.lookup(fen);
      if (!node || !node.moves.length) return;
      const probe = new Chess(fen);
      const san = probe.move(move).san;
      const grade = Openings.grade(fen, san);
      explore.streak = grade.verdict === 'best' ? explore.streak + 1 : 0;
      explore.guess = { san, grade, node };
      // The line goes on with the most played move so the main line is learned.
      board.move(grade.top.san);
      if (!explore.guessed) {
        explore.guessed = true;
        env.practiced();
      }
      return;
    }
    explore.guess = null;
    board.move(move);
  }

  function exploreSquare(square) {
    const { game: board } = explore;
    if (explore.guess) return null;
    const piece = board.get(square);
    if (piece?.color === board.turn()) {
      explore.selected = explore.selected === square ? null : square;
      return 'render';
    }
    if (!explore.selected) return null;
    const targets = board.moves({ square: explore.selected, verbose: true }).filter((move) => move.to === square);
    if (!targets.length) {
      explore.selected = null;
      return 'render';
    }
    if (targets[0].promotion) {
      askPromotion(explore.selected, square, targets.map(({ promotion }) => promotion), (move, keyboard) => {
        explorePlay(move);
        env.render(keyboard ? move.to : undefined);
      });
      return null;
    }
    explorePlay({ from: explore.selected, to: square });
    return 'render';
  }

  function explorerAction(action, button) {
    const { game: board } = explore;
    switch (action) {
      case 'explore-move':
        explore.guess = null;
        board.move(button.dataset.san);
        explore.selected = null;
        return true;
      case 'explore-back':
        explore.guess = null;
        explore.selected = null;
        board.undo();
        return true;
      case 'explore-start':
        explore.guess = null;
        explore.selected = null;
        board.reset();
        return true;
      case 'explore-flip':
        explore.orientation = explore.orientation === 'w' ? 'b' : 'w';
        return true;
      case 'guess-toggle':
        explore.guessMode = !explore.guessMode;
        explore.guess = null;
        explore.selected = null;
        return true;
      case 'guess-next':
        explore.guess = null;
        return true;
      default:
        return false;
    }
  }

  // ---- Wiring ----
  function html(screen) {
    if (screen === 'coach') return coachHtml();
    if (screen === 'explorer') return explorerHtml();
    return '';
  }

  // Data for the Today cards and the Play tab.
  function summary() {
    loadGame();
    const root = Openings.lookup(new Chess().fen());
    return {
      coach: game && !Coach.status(game).over ? { moveNumber: game.game.moveNumber(), level: game.level } : null,
      games: Openings.meta()?.games || root?.total || null,
      positions: Openings.meta()?.positions || null,
    };
  }

  // Switches to another game pack, keeping the state of the one that is left.
  function use(pack) {
    if (V?.id === pack.id) return;
    cancelCoach();
    if (V) stash.set(V.id, { setup, game, ui, loaded, explore });
    V = pack;
    ({ Rules: Chess, Coach, Openings } = pack);
    const kept = stash.get(pack.id);
    if (kept) {
      ({ setup, game, ui, loaded, explore } = kept);
    } else {
      setup = { color: 'w', level: 'medium' };
      game = null;
      ui = { selected: null, hint: null, feedback: null, thinking: false, confirmResign: false };
      loaded = false;
      explore = freshExplore();
    }
  }

  // Clears the saved games of every pack.
  function clear() {
    cancelCoach();
    game = null;
    loaded = true;
    stash.forEach((kept) => { kept.game = null; kept.loaded = true; });
    try {
      Variants.all().forEach(({ gameKey }) => env?.storage()?.removeItem(gameKey));
    } catch {
      // Nothing stored.
    }
  }

  function init(options) {
    env = options;
    env.app.addEventListener('click', (event) => {
      const screen = document.body.dataset.screen;
      if (screen !== 'coach' && screen !== 'explorer') return;
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const keyboard = event.detail === 0;
      if (button.dataset.square) {
        const square = button.dataset.square;
        const outcome = screen === 'coach' ? coachSquare(square) : exploreSquare(square);
        if (outcome === 'render') env.render(keyboard ? square : undefined);
        return;
      }
      const action = button.dataset.playAction;
      if (!action) return;
      const handled = screen === 'coach' ? coachAction(action, button) : explorerAction(action, button);
      if (!handled) return;
      env.render();
      if (keyboard) {
        const again = env.app.querySelector(`[data-play-action="${action}"]${button.dataset.value ? `[data-value="${button.dataset.value}"]` : ''}`);
        (again && !again.disabled ? again : env.app.querySelector('#exercise-title'))?.focus({ preventScroll: true });
      }
    });
  }

  return { GAME_KEY, use, init, html, summary, clear };
})();
