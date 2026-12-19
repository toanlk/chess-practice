import json, time, sys, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/index.html'
REPO = Path('/Users/toanlk/Downloads/Project/chess-practice')
SHOTS = REPO / 'docs/tasks/task-20261219-play-openings/screenshots'
OUT = Path('/private/tmp/claude-501/s/769033396458/scratchpad/e2e-results.json')
GAME_KEY = 'ky-tram-game-v1'
PROG = 'ky-tram-progress-v2'
VP = {'390': {'width': 390, 'height': 844}, '1280': {'width': 1280, 'height': 900}}
results = {}
console_errors = []


def rec(tc, key, value):
    results.setdefault(tc, {})[key] = value


def new_page(browser, vp, url_hash='#hom-nay', storage=None, base=BASE):
    ctx = browser.new_context(viewport=VP[vp], device_scale_factor=1)
    page = ctx.new_page()
    page.on('console', lambda m: console_errors.append(f'{vp} {m.type}: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: console_errors.append(f'{vp} pageerror: {e}'))
    page.goto(base + '#hom-nay')
    page.wait_for_selector('#app h1, #app .card')
    page.evaluate('localStorage.clear()')
    if storage:
        for k, v in storage.items():
            page.evaluate('([k, v]) => localStorage.setItem(k, v)', [k, json.dumps(v)])
    page.goto(base + url_hash)
    page.reload()
    page.wait_for_selector('#app h1, #app .card, #app .board')
    return ctx, page


def shot(page, name, full=False):
    page.screenshot(path=str(SHOTS / name), full_page=full)
    return f'screenshots/{name}'


def stored(page, key):
    return page.evaluate('(k) => JSON.parse(localStorage.getItem(k))', key)


def game_fen(page):
    return page.evaluate('''() => { const d = JSON.parse(localStorage.getItem('ky-tram-game-v1'));
      if (!d) return null; const g = new ChessRules.Chess(); d.moves.forEach(m => g.move(m)); return g.fen(); }''')


def click_sq(page, sq):
    page.click(f'[data-square="{sq}"]')


def wait_reply(page, timeout=8000):
    page.wait_for_function('''() => { const t = document.querySelector('.coach-reply'); const r = document.querySelector('.coach-result');
      return r || (t && !t.textContent.includes('đang nghĩ')); }''', timeout=timeout)


def feedback(page):
    return page.evaluate('''() => ({ label: document.querySelector('.coach-say .label-tag')?.textContent.trim() ?? null,
      text: document.querySelector('.coach-say p')?.textContent.trim() ?? null,
      reply: document.querySelector('.coach-reply')?.textContent.trim() ?? null })''')


def game_seed(moves, color='w', level='hard', **extra):
    d = {'color': color, 'level': level, 'moves': moves, 'log': [], 'takebacks': 0, 'hints': 0, 'resigned': False}
    d.update(extra)
    return d


def progress_seed(today=None):
    return {'solved': ['learn-rook'], 'rated': ['learn-rook-x'], 'rating': 735, 'history': [{'date': '2026-12-01', 'rating': 735}],
            'days': ['2026-12-01'], 'firstTry': {'solved': 3, 'total': 5}, 'daily': None, 'createdAt': '2026-12-01'}


def inv1_snapshot(p):
    return {k: p.get(k) for k in ['rating', 'rated', 'history', 'firstTry', 'solved']}


def tc1(browser):
    for vp in ['390', '1280']:
        ctx, page = new_page(browser, vp, '#hom-nay')
        r = {}
        tabs = page.evaluate('''() => [...document.querySelectorAll('[data-tab]')].map(a => { const b = a.getBoundingClientRect();
           return { tab: a.dataset.tab, text: a.innerText.trim(), x: Math.round(b.x), right: Math.round(b.right), y: Math.round(b.y), visible: b.width > 0 && b.height > 0, current: a.getAttribute('aria-current') }; })''')
        r['tabs'] = tabs
        r['scrollWidth'] = page.evaluate('document.documentElement.scrollWidth')
        r['cards_today'] = page.evaluate('''() => { const all = [...document.querySelectorAll('#app a')]; const daily = all.findIndex(a => a.getAttribute('href') === '#hom-nay/puzzle');
          return [...document.querySelectorAll('#app a.feature-card')].map(a => ({ href: a.getAttribute('href'), text: a.innerText.replace(/\\s+/g, ' ').trim(), afterDaily: all.indexOf(a) > daily && daily >= 0 })); }''')
        page.locator('a.feature-card').first.scroll_into_view_if_needed()
        r['shot_today'] = shot(page, f'tc-1-{vp}-today.png', full=True)
        page.click('a.feature-card[href="#choi/huan-luyen"]')
        page.wait_for_selector('.coach-setup, .coach-game')
        r['today_card1_hash'] = page.evaluate('location.hash')
        page.goto(BASE + '#hom-nay'); page.wait_for_selector('a.feature-card')
        page.click('a.feature-card[href="#choi/khai-cuoc"]')
        page.wait_for_selector('.explorer')
        r['today_card2_hash'] = page.evaluate('location.hash')
        page.click('[data-tab="choi"]')
        page.wait_for_selector('.play-grid')
        r['choi_current'] = page.evaluate('''() => document.querySelector('[data-tab][aria-current="page"]')?.dataset.tab''')
        r['choi_cards'] = page.evaluate('''() => [...document.querySelectorAll('.play-grid a.feature-card')].map(a => a.getAttribute('href'))''')
        r['choi_scrollWidth'] = page.evaluate('document.documentElement.scrollWidth')
        r['shot_choi'] = shot(page, f'tc-1-{vp}-choi.png')
        page.click('.play-grid a[href="#choi/khai-cuoc"]'); page.wait_for_selector('.explorer')
        r['choi_card2_hash'] = page.evaluate('location.hash')
        rec('TC-1', vp, r)
        ctx.close()


def tc2(browser):
    for vp in ['390', '1280']:
        ctx, page = new_page(browser, vp, '#choi/huan-luyen')
        r = {}
        page.wait_for_selector('.coach-setup')
        r['shot_setup'] = shot(page, f'tc-2-{vp}-setup.png')
        page.click('[data-play-action="color"][data-value="b"]')
        page.click('[data-play-action="level"][data-value="easy"]')
        r['pressed'] = page.evaluate('''() => [...document.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.value)''')
        page.click('[data-play-action="start"]')
        page.wait_for_selector('.coach-game')
        r['black_first_square'] = page.evaluate('''() => document.querySelector('[data-square]').dataset.square''')
        page.wait_for_function('() => JSON.parse(localStorage.getItem("ky-tram-game-v1"))?.moves.length === 1', timeout=8000)
        page.wait_for_timeout(100)
        r['black_moves_after_coach'] = stored(page, GAME_KEY)['moves']
        r['black_turn'] = game_fen(page).split(' ')[1]
        r['black_feedback'] = feedback(page)
        r['shot_black'] = shot(page, f'tc-2-{vp}-black-coach-first.png')
        # White game
        page.evaluate('localStorage.removeItem("ky-tram-game-v1")'); page.reload(); page.wait_for_selector('.coach-setup')
        page.click('[data-play-action="color"][data-value="w"]')
        page.click('[data-play-action="start"]')
        page.wait_for_selector('.coach-game')
        page.wait_for_timeout(1200)
        r['white_first_square'] = page.evaluate('''() => document.querySelector('[data-square]').dataset.square''')
        r['white_moves_after_wait'] = stored(page, GAME_KEY)['moves']
        r['white_feedback'] = feedback(page)
        r['shot_white'] = shot(page, f'tc-2-{vp}-white-start.png')
        rec('TC-2', vp, r)
        ctx.close()


def pick_move(page, prefs):
    return page.evaluate('''(prefs) => { const d = JSON.parse(localStorage.getItem('ky-tram-game-v1')); const g = new ChessRules.Chess(); d.moves.forEach(m => g.move(m));
       const ms = g.moves({ verbose: true }); for (const p of prefs) { const m = ms.find(x => x.san === p); if (m) return m; } return ms.find(x => !x.captured) || ms[0]; }''', prefs)


def tc3(browser):
    r = {}
    ctx, page = new_page(browser, '1280', '#choi/huan-luyen', {GAME_KEY: game_seed(['e4', 'd5'], 'w', 'hard')})
    page.wait_for_selector('.coach-game')
    fen0 = game_fen(page)
    click_sq(page, 'a2'); click_sq(page, 'a5')
    r['illegal_feedback'] = feedback(page)
    r['illegal_fen_unchanged'] = game_fen(page) == fen0
    r['illegal_tone'] = page.evaluate('document.querySelector(".coach-say").className')
    r['shot_illegal'] = shot(page, 'tc-3-1280-illegal.png')
    click_sq(page, 'd1')
    t = time.time(); click_sq(page, 'g4')
    page.wait_for_selector('.coach-say .label-tag')
    t_label = time.time() - t
    wait_reply(page)
    t_reply = time.time() - t
    r['blunder'] = {**feedback(page), 'label_ms': round(t_label * 1000), 'reply_ms': round(t_reply * 1000), 'moves': stored(page, GAME_KEY)['moves']}
    r['shot_blunder'] = shot(page, 'tc-3-1280-mistake-hard.png')
    # timing over several more hard moves
    page.click('[data-play-action="takeback"]')
    timings, fbs = [], []
    prefs = ['Nf3', 'Nc3', 'exd5', 'Bc4', 'd3', 'Be2', 'O-O', 'c3', 'h3', 'a3', 'Re1', 'd4']
    for i in range(6):
        if page.locator('.coach-result').count():
            break
        m = pick_move(page, prefs)
        click_sq(page, m['from'])
        t = time.time(); click_sq(page, m['to'])
        if m.get('promotion'):
            page.click('[data-promotion="q"]')
        wait_reply(page)
        timings.append(round((time.time() - t) * 1000))
        fbs.append({'san': m['san'], **feedback(page)})
    r['hard_timings_ms'] = timings
    r['hard_feedbacks'] = fbs
    r['shot_play'] = shot(page, 'tc-3-1280-playing-hard.png')
    ctx.close()
    # 390: one move with label
    ctx, page = new_page(browser, '390', '#choi/huan-luyen', {GAME_KEY: game_seed(['e4', 'd5'], 'w', 'medium')})
    page.wait_for_selector('.coach-game')
    click_sq(page, 'd1'); click_sq(page, 'g4'); wait_reply(page)
    r['blunder_390'] = feedback(page)
    r['scroll_390'] = page.evaluate('document.documentElement.scrollWidth')
    r['shot_390'] = shot(page, 'tc-3-390-mistake.png', full=True)
    ctx.close()
    rec('TC-3', 'all', r)


def tc4(browser):
    r = {}
    ctx, page = new_page(browser, '1280', '#choi/huan-luyen')
    page.wait_for_selector('.coach-setup')
    page.click('[data-play-action="level"][data-value="easy"]')
    page.click('[data-play-action="start"]'); page.wait_for_selector('.coach-game')
    r['takeback_disabled_at_start'] = page.is_disabled('[data-play-action="takeback"]')
    click_sq(page, 'e2'); click_sq(page, 'e4'); wait_reply(page)
    fen_before = game_fen(page)
    click_sq(page, 'd2'); click_sq(page, 'd4'); wait_reply(page)
    r['moves_before_takeback'] = stored(page, GAME_KEY)['moves']
    page.click('[data-play-action="takeback"]')
    page.wait_for_timeout(600)
    r['fen_match_after_takeback'] = game_fen(page) == fen_before
    r['moves_after_takeback'] = stored(page, GAME_KEY)['moves']
    r['dom_d2_has_pawn'] = page.evaluate('''() => document.querySelector('[data-square="d2"]').getAttribute('aria-label')''')
    r['shot_takeback'] = shot(page, 'tc-4-1280-after-takeback.png')
    ctx.close()
    # after the game ended (checkmate)
    ctx, page = new_page(browser, '390', '#choi/huan-luyen', {GAME_KEY: game_seed(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'], 'w', 'medium')})
    page.wait_for_selector('.coach-game')
    fen_pre = game_fen(page)
    click_sq(page, 'h5'); click_sq(page, 'f7')
    page.wait_for_selector('.coach-result')
    r['ended_takeback_enabled'] = not page.is_disabled('.coach-result ~ .player-actions [data-play-action="takeback"]')
    r['shot_ended'] = shot(page, 'tc-4-390-ended.png', full=True)
    page.click('[data-play-action="takeback"]'); page.wait_for_timeout(600)
    r['fen_match_after_end_takeback'] = game_fen(page) == fen_pre
    r['result_card_gone'] = page.locator('.coach-result').count() == 0
    r['shot_after_end_takeback'] = shot(page, 'tc-4-390-after-end-takeback.png')
    ctx.close()
    rec('TC-4', 'all', r)


def result_info(page):
    return page.evaluate('''() => { const c = document.querySelector('.coach-result'); if (!c) return null;
      return { caption: c.querySelector('.caption')?.textContent.trim(), title: c.querySelector('.result-title')?.textContent.trim(),
        summary: [...c.querySelectorAll('.label-summary div')].map(d => d.textContent.trim()),
        newGame: !!document.querySelector('[data-play-action="new"]') }; }''')


def tc5(browser):
    r = {}
    today = None
    for vp in ['390', '1280']:
        seed = progress_seed()
        ctx, page = new_page(browser, vp, '#choi/huan-luyen', {PROG: seed, GAME_KEY: game_seed(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'], 'w', 'medium')})
        page.wait_for_selector('.coach-game')
        today = page.evaluate('Store.dateKey()')
        before = stored(page, PROG)
        click_sq(page, 'h5'); click_sq(page, 'f7'); page.wait_for_selector('.coach-result')
        after = stored(page, PROG)
        r[f'mate_{vp}'] = result_info(page)
        r[f'mate_{vp}_days'] = after['days']
        r[f'mate_{vp}_inv1_unchanged'] = inv1_snapshot(before) == inv1_snapshot(after)
        r[f'shot_mate_{vp}'] = shot(page, f'tc-5-{vp}-win.png', full=(vp == '390'))
        # New game button
        page.click('[data-play-action="new"]'); page.wait_for_selector('.coach-setup')
        r[f'new_game_{vp}_setup'] = True
        ctx.close()
    r['today'] = today
    # resign
    ctx, page = new_page(browser, '1280', '#choi/huan-luyen', {PROG: progress_seed(), GAME_KEY: game_seed(['e4', 'e5'], 'w', 'easy')})
    page.wait_for_selector('.coach-game')
    page.click('[data-play-action="resign"]')
    r['resign_confirm_shown'] = page.locator('[data-play-action="resign-yes"]').count() == 1
    page.click('[data-play-action="resign-yes"]'); page.wait_for_selector('.coach-result')
    r['resign'] = result_info(page)
    p = stored(page, PROG); r['resign_days'] = p['days']; r['resign_inv1_unchanged'] = inv1_snapshot(p) == inv1_snapshot(progress_seed())
    r['shot_resign'] = shot(page, 'tc-5-1280-resign.png')
    ctx.close()
    # stalemate draw (Loyd), player white plays Qe6
    line = 'e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6'.split()
    ctx, page = new_page(browser, '1280', '#choi/huan-luyen', {PROG: progress_seed(), GAME_KEY: game_seed(line, 'w', 'easy')})
    page.wait_for_selector('.coach-game')
    click_sq(page, 'c8'); click_sq(page, 'e6'); page.wait_for_selector('.coach-result')
    r['stalemate'] = result_info(page)
    p = stored(page, PROG); r['stalemate_inv1_unchanged'] = inv1_snapshot(p) == inv1_snapshot(progress_seed())
    r['shot_draw'] = shot(page, 'tc-5-1280-draw.png')
    ctx.close()
    rec('TC-5', 'all', r)


def tc6(browser):
    r = {}
    ctx, page = new_page(browser, '390', '#choi/huan-luyen', {PROG: progress_seed()})
    page.wait_for_selector('.coach-setup')
    page.click('[data-play-action="color"][data-value="b"]'); page.click('[data-play-action="level"][data-value="medium"]')
    page.click('[data-play-action="start"]')
    page.wait_for_function('() => JSON.parse(localStorage.getItem("ky-tram-game-v1"))?.moves.length === 1', timeout=8000)
    page.wait_for_timeout(200)
    m = pick_move(page, ['e5', 'd5', 'Nf6', 'c5'])
    click_sq(page, m['from']); click_sq(page, m['to']); wait_reply(page)
    def snap():
        return page.evaluate('''() => ({ source: document.querySelector('.player-source')?.textContent.trim(), meta: document.querySelector('.player-meta')?.textContent.trim(),
          first: document.querySelector('[data-square]')?.dataset.square,
          pieces: [...document.querySelectorAll('[data-square]')].map(s => s.getAttribute('aria-label')).join('|') })''')
    b = {'fen': game_fen(page), **snap()}
    r['shot_before'] = shot(page, 'tc-6-390-before-reload.png')
    page.reload(); page.wait_for_selector('.coach-game'); page.wait_for_timeout(800)
    a = {'fen': game_fen(page), **snap()}
    r['before'] = {k: b[k] for k in ['fen', 'source', 'meta', 'first']}
    r['after'] = {k: a[k] for k in ['fen', 'source', 'meta', 'first']}
    r['board_dom_same'] = a['pieces'] == b['pieces']
    r['shot_after'] = shot(page, 'tc-6-390-after-reload.png')
    # today card shows the unfinished game
    page.goto(BASE + '#hom-nay'); page.wait_for_selector('a.feature-card')
    r['today_card_text'] = page.locator('a.feature-card').first.inner_text().replace('\n', ' ')
    # clear progress from settings
    page.goto(BASE + '#ho-so'); page.wait_for_selector('[data-action="settings"]')
    page.click('[data-action="settings"]'); page.click('[data-settings="ask"]')
    r['confirm_text'] = page.locator('.settings-confirm p').inner_text()
    page.click('[data-settings="clear"]'); page.wait_for_timeout(300)
    r['game_key_after_clear'] = page.evaluate('localStorage.getItem("ky-tram-game-v1")')
    r['progress_after_clear'] = stored(page, PROG)
    page.goto(BASE + '#choi/huan-luyen'); page.wait_for_timeout(300)
    r['setup_after_clear'] = page.locator('.coach-setup').count() == 1
    page.reload(); page.wait_for_timeout(500)
    r['setup_after_clear_reload'] = page.locator('.coach-setup').count() == 1
    r['shot_cleared'] = shot(page, 'tc-6-390-after-clear.png')
    ctx.close()
    rec('TC-6', 'all', r)


def explorer_state(page):
    return page.evaluate('''() => ({ heading: document.querySelector('.explorer-heading')?.textContent.trim(), meta: document.querySelector('.player-meta')?.textContent.trim(),
      line: document.querySelector('.explorer-line')?.textContent.trim(),
      rows: [...document.querySelectorAll('.move-row')].map(r => ({ san: r.querySelector('b')?.textContent, games: r.querySelectorAll('span')[0]?.textContent, wdb: r.querySelector('.wdb')?.getAttribute('aria-label') })),
      empty: document.querySelector('.explorer-empty')?.innerText.replace(/\\s+/g, ' ').trim() ?? null,
      note: document.querySelector('.player-note')?.textContent.trim() ?? null,
      guess: document.querySelector('.guess-result')?.innerText.replace(/\\s+/g, ' ').trim() ?? null,
      prompt: document.querySelector('.guess-prompt')?.innerText.replace(/\\s+/g, ' ').trim() ?? null,
      hidden: !!document.querySelector('.moves-hidden') })''')


def wdb_sums(state):
    import re
    out = []
    for row in state['rows']:
        nums = [int(x) for x in re.findall(r'(\d+)%', row['wdb'] or '')]
        out.append(sum(nums))
    return out


def tc7(browser):
    for vp in ['390', '1280']:
        r = {}
        ctx, page = new_page(browser, vp, '#choi/khai-cuoc')
        page.wait_for_selector('.explorer')
        s = explorer_state(page)
        r['start'] = s
        r['start_sums'] = wdb_sums(s)
        r['start_order_matches_data'] = page.evaluate('''() => Openings.lookup(new ChessRules.Chess().fen()).moves.map(m => m.san)''') == [x['san'] for x in s['rows']]
        r['start_sorted'] = page.evaluate('''() => { const m = Openings.lookup(new ChessRules.Chess().fen()).moves; return m.every((x, i) => !i || m[i-1].games >= x.games); }''')
        r['shot_start'] = shot(page, f'tc-7-{vp}-start.png', full=(vp == '390'))
        for san in ['e4', 'e5', 'Nf3', 'Nc6']:
            page.click(f'.move-row[data-san="{san}"]')
        click_sq(page, 'f1'); click_sq(page, 'b5')
        s = explorer_state(page)
        r['ruy'] = {k: s[k] for k in ['heading', 'meta', 'line']}
        r['ruy_sums'] = wdb_sums(s)
        r['ruy_rows'] = [x['san'] for x in s['rows']]
        r['shot_ruy'] = shot(page, f'tc-7-{vp}-ruy-lopez.png', full=(vp == '390'))
        page.click('[data-play-action="explore-back"]')
        s = explorer_state(page)
        r['after_back_line'] = s['line']
        page.click('[data-play-action="explore-start"]')
        click_sq(page, 'a2'); click_sq(page, 'a3')
        s = explorer_state(page)
        r['out_of_data'] = {k: s[k] for k in ['heading', 'line', 'empty']}
        r['shot_out'] = shot(page, f'tc-7-{vp}-out-of-data.png', full=(vp == '390'))
        page.click('[data-play-action="explore-back"]')
        s = explorer_state(page)
        r['out_back'] = {'line': s['line'], 'rows': len(s['rows'])}
        page.click('[data-play-action="explore-flip"]')
        r['flip_first_square'] = page.evaluate('document.querySelector("[data-square]").dataset.square')
        r['scrollWidth'] = page.evaluate('document.documentElement.scrollWidth')
        rec('TC-7', vp, r)
        ctx.close()


def tc8(browser):
    for vp in ['390', '1280']:
        r = {}
        ctx, page = new_page(browser, vp, '#choi/khai-cuoc', {PROG: progress_seed()})
        page.wait_for_selector('.explorer')
        page.click('[data-play-action="guess-toggle"]')
        s = explorer_state(page)
        r['guess_mode'] = {'rows': len(s['rows']), 'hidden': s['hidden'], 'line': s['line'], 'prompt': s['prompt']}
        r['shot_hidden'] = shot(page, f'tc-8-{vp}-hidden.png', full=(vp == '390'))
        click_sq(page, 'e2'); click_sq(page, 'e4')
        s = explorer_state(page)
        r['best'] = {'guess': s['guess'], 'rows': len(s['rows']), 'line': s['line']}
        r['shot_best'] = shot(page, f'tc-8-{vp}-best.png', full=(vp == '390'))
        page.click('[data-play-action="guess-next"]')
        click_sq(page, 'c7'); click_sq(page, 'c5')
        s = explorer_state(page)
        r['listed'] = {'guess': s['guess'], 'rows': len(s['rows']), 'line': s['line']}
        r['shot_listed'] = shot(page, f'tc-8-{vp}-listed.png', full=(vp == '390'))
        page.click('[data-play-action="guess-next"]')
        click_sq(page, 'a2'); click_sq(page, 'a3')
        s = explorer_state(page)
        r['rare'] = {'guess': s['guess'], 'rows': len(s['rows']), 'line': s['line']}
        r['shot_rare'] = shot(page, f'tc-8-{vp}-rare.png', full=(vp == '390'))
        page.click('[data-play-action="guess-next"]')
        # correct twice in a row -> streak 2
        s0 = page.evaluate('''() => { const g = new ChessRules.Chess(); return null; }''')
        p = stored(page, PROG)
        r['days'] = p['days']; r['inv1_unchanged'] = inv1_snapshot(p) == inv1_snapshot(progress_seed())
        rec('TC-8', vp, r)
        ctx.close()
    # streak counting: two best guesses in a row
    ctx, page = new_page(browser, '1280', '#choi/khai-cuoc')
    page.click('[data-play-action="guess-toggle"]')
    click_sq(page, 'e2'); click_sq(page, 'e4')
    g1 = explorer_state(page)['guess']
    page.click('[data-play-action="guess-next"]')
    click_sq(page, 'e7'); click_sq(page, 'e5')
    g2 = explorer_state(page)['guess']
    rec('TC-8', 'streak', {'first': g1, 'second': g2})
    ctx.close()


def tc9(browser):
    r = {}
    file_url = (REPO / 'index.html').as_uri()
    ctx = browser.new_context(viewport=VP['1280'], offline=True)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    blocked = []
    page.route('http*://**/*', lambda route: (blocked.append(route.request.url), route.abort()))
    page.goto(file_url + '#choi/khai-cuoc'); page.wait_for_selector('.explorer')
    s = explorer_state(page)
    r['explorer_rows'] = [x['san'] for x in s['rows']]
    r['explorer_note'] = s['note']
    r['explorer_line'] = s['line']
    r['shot_explorer'] = shot(page, 'tc-9-1280-file-offline-explorer.png')
    page.goto(file_url + '#choi/huan-luyen'); page.wait_for_selector('.coach-setup')
    page.click('[data-play-action="level"][data-value="easy"]'); page.click('[data-play-action="start"]')
    page.wait_for_selector('.coach-game')
    click_sq(page, 'e2'); click_sq(page, 'e4'); wait_reply(page)
    r['coach_feedback'] = feedback(page)
    r['shot_coach'] = shot(page, 'tc-9-1280-file-offline-coach.png')
    r['page_errors'] = errs
    r['blocked_network'] = sorted(set(blocked))
    ctx.close()
    rec('TC-9', 'all', r)


def tc10(browser):
    r = {}
    # lesson: select, legal targets, solve
    ctx, page = new_page(browser, '390', '#hoc/0/0')
    page.wait_for_selector('.board')
    click_sq(page, 'd4')
    r['lesson_targets'] = page.evaluate('''() => document.querySelectorAll('.board [data-square].target, .board [data-square].legal, .board .move-dot').length''')
    r['lesson_selected_class'] = page.evaluate('''() => document.querySelector('[data-square="d4"]').className''')
    click_sq(page, 'd7'); page.wait_for_timeout(300)
    r['lesson_feedback'] = page.evaluate('''() => document.querySelector('.feedback, .player-panel .card')?.innerText.replace(/\\s+/g, ' ').trim()''')
    r['lesson_solved'] = 'learn-rook' in stored(page, PROG)['solved']
    r['shot_lesson'] = shot(page, 'tc-10-390-lesson-solved.png')
    ctx.close()
    # promotion lesson
    ctx, page = new_page(browser, '390', '#hoc/0/6', {PROG: {'solved': ['learn-rook', 'learn-bishop', 'learn-queen', 'learn-knight', 'learn-king', 'learn-pawn', 'learn-pawn-capture', 'learn-castle', 'learn-en-passant'], 'rated': [], 'rating': 600, 'history': [], 'days': [], 'firstTry': {'solved': 0, 'total': 0}, 'daily': None, 'createdAt': '2026-12-01'}})
    page.wait_for_selector('.board')
    r['promo_heading'] = page.evaluate('document.querySelector("#exercise-title")?.textContent.trim()')
    click_sq(page, 'a7'); click_sq(page, 'a8')
    page.wait_for_selector('#promotion[open]', timeout=3000)
    r['promo_dialog_options'] = page.evaluate('[...document.querySelectorAll("[data-promotion]")].map(b => b.dataset.promotion)')
    r['shot_promo'] = shot(page, 'tc-10-390-lesson-promotion-dialog.png')
    page.click('[data-promotion="q"]'); page.wait_for_timeout(300)
    r['promo_a8'] = page.evaluate('document.querySelector("[data-square=a8]").getAttribute("aria-label")')
    r['promo_solved'] = 'promote-queen' in stored(page, PROG)['solved']
    ctx.close()
    # topic puzzle: hint lowers rating on first try (existing rule)
    ctx, page = new_page(browser, '1280', '#puzzles/fork')
    page.wait_for_selector('.board')
    r['topic_rating_before'] = stored(page, PROG) and stored(page, PROG)['rating']
    page.click('[data-action="hint"]'); page.wait_for_timeout(200)
    page.click('[data-action="hint"]'); page.wait_for_timeout(200)
    r['topic_hint_marked'] = page.evaluate('''() => document.querySelectorAll('[data-square].hint, [data-square].marked').length''')
    r['topic_chip'] = page.evaluate('document.querySelector(".chip")?.textContent.replace(/\\s+/g, " ").trim()')
    r['topic_rating_after'] = stored(page, PROG)['rating']
    r['shot_topic'] = shot(page, 'tc-10-1280-topic-hint.png')
    ctx.close()
    # daily puzzle + profile
    ctx, page = new_page(browser, '390', '#hom-nay')
    page.click('a[href="#hom-nay/puzzle"]'); page.wait_for_selector('.board')
    r['daily_title'] = page.evaluate('document.querySelector(".player-source")?.textContent.trim()')
    r['shot_daily'] = shot(page, 'tc-10-390-daily.png')
    ctx.close()
    # INV-2: v1 legacy and v2 stored progress
    ctx, page = new_page(browser, '390', '#hoc', {'ky-tram-progress-v1': ['learn-rook', 'learn-bishop']})
    page.wait_for_selector('#app h1')
    r['v1_learn_heading'] = page.evaluate('document.querySelector("#app")?.innerText.split("\\n").slice(0, 3).join(" | ")')
    r['v1_key_kept'] = page.evaluate('localStorage.getItem("ky-tram-progress-v1")')
    ctx.close()
    ctx, page = new_page(browser, '390', '#ho-so', {PROG: progress_seed()})
    page.wait_for_selector('.rating-value')
    r['v2_profile_rating'] = page.locator('.rating-value').inner_text()
    r['shot_profile'] = shot(page, 'tc-10-390-profile-v2.png')
    ctx.close()
    rec('TC-10', 'all', r)


def coach_promotion(browser):
    # Shared promotion dialog inside the practice game
    r = {}
    ctx, page = new_page(browser, '1280', '#choi/huan-luyen', {GAME_KEY: game_seed(['a4', 'b5', 'axb5', 'a6', 'bxa6', 'Bb7', 'axb7', 'Nc6'], 'w', 'easy')})
    page.wait_for_selector('.coach-game')
    click_sq(page, 'b7'); click_sq(page, 'a8')
    page.wait_for_selector('#promotion[open]', timeout=3000)
    r['options'] = page.evaluate('[...document.querySelectorAll("[data-promotion]")].map(b => b.dataset.promotion)')
    page.click('[data-promotion="n"]'); wait_reply(page)
    r['moves'] = stored(page, GAME_KEY)['moves'][:10]
    r['feedback'] = feedback(page)
    r['shot'] = shot(page, 'tc-3-1280-promotion.png')
    ctx.close()
    rec('TC-3', 'promotion', r)


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    only = sys.argv[1:] or ['tc1', 'tc2', 'tc3', 'tc4', 'tc5', 'tc6', 'tc7', 'tc8', 'tc9', 'tc10', 'coach_promotion']
    for name in only:
        try:
            globals()[name](browser)
        except Exception as e:
            rec(name.upper(), 'error', traceback.format_exc()[-1500:])
    browser.close()
results['console_errors'] = console_errors
OUT.write_text(json.dumps(results, ensure_ascii=False, indent=1))
print(json.dumps(results, ensure_ascii=False, indent=1))
