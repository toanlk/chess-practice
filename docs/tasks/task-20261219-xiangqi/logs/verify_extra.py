# Extra independent checks (verify round 1). Usage: uv run --with playwright python verify_extra.py  (server on :8765)
import json, time
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765/index.html'
F = 'file:///Users/toanlk/Downloads/Project/chess-practice/index.html'
S = '/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
out = {}
errors = []

SPEECH_STUB = """
window.__spoken = [];
if (window.speechSynthesis) {
  window.speechSynthesis.speak = (u) => window.__spoken.push(u.text);
}
"""

def page(b, w, h=900, url=B):
    pg = b.new_page(viewport={'width': w, 'height': h})
    pg.add_init_script(SPEECH_STUB)
    pg.on('pageerror', lambda e: errors.append(f'{w}: {e}'))
    return pg

def wait(pg, ms=200):
    pg.wait_for_timeout(ms)

def intersects(a, b):
    return not (a['x'] + a['width'] <= b['x'] or b['x'] + b['width'] <= a['x'] or a['y'] + a['height'] <= b['y'] or b['y'] + b['height'] <= a['y'])

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')

    # ---------- AC-1 ----------
    for w in (390, 1280):
        pg = page(b, w)
        pg.goto(B + '#hom-nay'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('.today-grid')
        sw = pg.locator('[data-variant-switch]')
        out[f'ac1_is_last_in_header_{w}'] = pg.evaluate("document.querySelector('.header-inner').lastElementChild.matches('[data-variant-switch]')")
        out[f'ac1_rightmost_{w}'] = pg.evaluate("(() => { const s = document.querySelector('[data-variant-switch]').getBoundingClientRect(); return [...document.querySelectorAll('.header-inner > *, .tabbar a')].filter(e => e.offsetParent && !e.matches('[data-variant-switch]')).every(e => e.getBoundingClientRect().right <= s.left + 1 || e.getBoundingClientRect().top >= s.bottom); })()")
        # Overlap with interactive / heading content on each root screen (390 only matters)
        overlaps = {}
        for name, hash_ in (('today', '#hom-nay'), ('learn', '#hoc'), ('puzzles', '#puzzles'), ('play', '#choi'), ('profile', '#ho-so')):
            pg.goto(B + hash_); wait(pg)
            box = sw.bounding_box()
            hits = pg.evaluate("""(s) => [...document.querySelectorAll('#app a, #app button, #app h1, #app h2, #app p, #app .chip')]
              .filter(e => e.offsetParent).map(e => [e.tagName + '.' + e.className, e.getBoundingClientRect().toJSON()])
              .filter(([, r]) => !(r.right <= s.x || s.x + s.width <= r.left || r.bottom <= s.y || s.y + s.height <= r.top))
              .map(([n]) => n)""", box)
            overlaps[name] = hits
        out[f'ac1_overlap_{w}'] = overlaps
        # Keyboard: Tab to switch, Enter toggles, focus stays, Space toggles back
        pg.goto(B + '#hoc'); wait(pg)
        sw.focus(); pg.keyboard.press('Enter'); wait(pg)
        out[f'ac1_kbd_enter_{w}'] = pg.evaluate("[document.body.dataset.variant, location.hash, document.activeElement.matches('[data-variant-switch]'), document.activeElement.getAttribute('aria-label')]")
        pg.keyboard.press('Space'); wait(pg)
        out[f'ac1_kbd_space_{w}'] = pg.evaluate("[document.body.dataset.variant, location.hash, document.activeElement.matches('[data-variant-switch]'), document.activeElement.getAttribute('aria-label')]")
        # Reachable by Tab from top of document
        pg.goto(B + '#hoc'); wait(pg)
        pg.evaluate("document.activeElement && document.activeElement.blur()")
        found = False
        for i in range(25):
            pg.keyboard.press('Tab')
            if pg.evaluate("document.activeElement.matches('[data-variant-switch]')"):
                found = i + 1; break
        out[f'ac1_tab_reach_{w}'] = found
        # From deep screens back to the tab root (1280 only: switch hidden on deep screens at 390)
        if w == 1280:
            res = {}
            for deep in ('#hoc/0/0', '#puzzles/mateIn1', '#choi/huan-luyen', '#choi/khai-cuoc', '#hom-nay/puzzle'):
                pg.goto(B + deep); wait(pg, 300)
                before = pg.evaluate('[location.hash, document.body.dataset.variant]')
                sw.click(); wait(pg, 300)
                res[deep] = before + pg.evaluate('[location.hash, document.body.dataset.variant, document.body.dataset.screen]')
                sw.click(); wait(pg, 300)
            out['ac1_deep_1280'] = res
            pg.goto(B + '#hoc/0/0'); wait(pg, 300)
            pg.screenshot(path=f'{S}tc-1-1280-lesson-switch-visible.png')
        else:
            vis = {}
            for deep in ('#hoc/0/0', '#choi/huan-luyen', '#choi/khai-cuoc', '#hom-nay/puzzle'):
                pg.goto(B + deep); wait(pg, 300)
                vis[deep] = sw.is_visible()
            out['ac1_deep_visible_390'] = vis
            pg.goto(B + '#hom-nay'); wait(pg)
            pg.screenshot(path=f'{S}tc-1-390-today-chess-switch.png')
        pg.close()

    # ---------- AC-4 ----------
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
    pg.goto(B + '#hoc'); wait(pg)
    out['ac4_chapters'] = pg.evaluate("Variants.get('xiangqi').chapters.map(c => c.title)")
    out['ac4_locked_cards'] = pg.evaluate("document.querySelectorAll('.chapter-locked, [class*=locked]').length")
    pg.goto(B + '#hoc/1/0'); wait(pg, 300)
    out['ac4_locked_redirect'] = pg.evaluate('location.hash')
    pg.goto(B + '#hoc/0/0'); pg.wait_for_selector('.xq-board')
    out['ac4_board'] = pg.evaluate("({points: document.querySelectorAll('.xq-board [data-square]').length, river: document.querySelector('.xq-lines').textContent.replace(/\\s+/g,' ').trim(), palaceDiagonals: (document.querySelector('.xq-lines path').getAttribute('d').match(/L/g)||[]).length})")
    # wrong legal move: rook a0 -> a1
    pg.click('[data-square="a0"]'); pg.click('[data-square="a1"]'); wait(pg)
    out['ac4_wrong_feedback'] = pg.locator('.feedback').inner_text()
    pg.screenshot(path=f'{S}tc-4-390-lesson-wrong.png', full_page=True)
    out['ac4_spoken_after_wrong'] = pg.evaluate('window.__spoken.slice()')
    pg.click('[data-action="retry"]') if pg.locator('[data-action="retry"]').count() else None
    wait(pg)
    pg.click('[data-action="hint"]'); wait(pg)
    out['ac4_hint1'] = [pg.locator('.feedback').inner_text(), pg.evaluate("[...document.querySelectorAll('.hinted')].length")]
    pg.click('[data-action="hint"]'); wait(pg)
    out['ac4_hint2'] = [pg.locator('.feedback').inner_text(), pg.evaluate("[...document.querySelectorAll('.hinted')].map(e=>e.dataset.square)")]
    pg.click('[data-square="a0"]'); pg.click('[data-square="a7"]'); wait(pg)
    out['ac4_solved_feedback'] = pg.locator('.feedback').inner_text()
    out['ac4_spoken_all'] = pg.evaluate('window.__spoken.slice()')
    pg.close()

    # ---------- AC-5: hint lowers rating, daily fixed, chess rating unchanged ----------
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi'); localStorage.setItem('ky-tram-progress-v2', JSON.stringify({solved:[],rated:[],rating:742,history:[],days:[],firstTry:{solved:0,total:0},daily:null,createdAt:'2026-12-01'}))")
    pg.reload(); pg.wait_for_selector('.today-grid')
    out['ac5_groups'] = pg.evaluate("Variants.get('xiangqi').puzzleGroups.map(g => [g.title, g.topics.map(t => t.title + ':' + t.exercises.length)])")
    d1 = pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).daily")
    pg.reload(); pg.wait_for_selector('.today-grid')
    d2 = pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).daily")
    out['ac5_daily_stable'] = [d1, d2, d1 == d2]
    pg.goto(B + '#puzzles/xqCapture'); pg.wait_for_selector('.xq-board')
    pg.click('[data-action="hint"]'); wait(pg)
    ex = pg.evaluate("xqPuzzleTopics.find(t => t.id==='xqCapture').exercises[0]")
    pg.click(f'[data-square="{ex["moves"][0]["from"]}"]'); pg.click(f'[data-square="{ex["moves"][0]["to"]}"]'); wait(pg)
    out['ac5_hint_then_solve'] = [pg.locator('.feedback').inner_text(), pg.locator('.chip').inner_text() if pg.locator('.chip').count() else None]
    out['ac5_ratings_xq_chess'] = pg.evaluate("[JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).rating, JSON.parse(localStorage.getItem('ky-tram-progress-v2')).rating]")
    pg.screenshot(path=f'{S}tc-5-390-puzzle-hint.png', full_page=True)
    pg.goto(B + '#puzzles'); wait(pg)
    pg.screenshot(path=f'{S}tc-5-390-topics.png', full_page=True)
    pg.close()

    # ---------- AC-6 + INV-1: sides, resign, chess game untouched ----------
    pg = page(b, 1280)
    pg.goto(B); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('.today-grid')
    # Make a chess game first (chess mode default)
    pg.goto(B + '#choi/huan-luyen'); pg.wait_for_selector('.coach-setup')
    pg.click('[data-play-action="start"]'); pg.wait_for_selector('.coach-game')
    pg.click('[data-square="e2"]'); pg.click('[data-square="e4"]'); wait(pg, 2500)
    chess_game_before = pg.evaluate("localStorage.getItem('ky-tram-game-v1')")
    out['ac6_chess_game_saved'] = bool(chess_game_before)
    pg.goto(B + '#choi'); wait(pg)
    pg.click('[data-variant-switch]'); wait(pg)
    pg.goto(B + '#choi/huan-luyen'); pg.wait_for_selector('.coach-setup')
    out['ac6_side_labels'] = pg.locator('[data-play-action="color"]').all_inner_texts()
    out['ac6_level_labels'] = pg.locator('[data-play-action="level"]').all_inner_texts()
    pg.click('[data-play-action="color"][data-value="b"]'); pg.click('[data-play-action="level"][data-value="hard"]')
    t0 = time.time(); pg.click('[data-play-action="start"]'); pg.wait_for_selector('.coach-game')
    pg.wait_for_function("JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')||'{}').moves?.length >= 1", timeout=10000)
    out['ac6_black_coach_first_seconds'] = round(time.time() - t0, 2)
    out['ac6_black_meta'] = pg.locator('.player-meta').inner_text()
    out['ac6_black_orientation_bottom_left'] = pg.evaluate("document.querySelectorAll('.xq-board [data-square]')[81].dataset.square")
    # Hard-level reply times over several player moves (Black): play the first legal move each time
    times = []
    for i in range(4):
        mv = pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')); const g = new XiangqiRules.Xiangqi(s.fen || undefined); return null; })()")
        legal = pg.evaluate("""(() => { const st = JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1'));
            const g = new XiangqiRules.Xiangqi(st.start || undefined); (st.moves||[]).forEach(u => g.move({from:u.slice(0,2), to:u.slice(2,4)}));
            const ms = g.moves({verbose:true}); return ms.length ? ms[Math.floor(ms.length/2)] : null; })()""")
        if not legal: break
        n = pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')).moves.length")
        pg.click(f'[data-square="{legal["from"]}"]'); pg.click(f'[data-square="{legal["to"]}"]')
        t0 = time.time()
        try:
            pg.wait_for_function(f"JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')).moves.length >= {n + 2}", timeout=10000)
            times.append(round(time.time() - t0, 2))
        except Exception as e:
            times.append(f'timeout/{e.__class__.__name__}')
            break
    out['ac6_hard_reply_seconds_incl_350ms_delay'] = times
    out['ac6_label_text'] = pg.locator('.coach-say').inner_text()
    pg.click('[data-play-action="hint"]'); wait(pg)
    out['ac6_hint'] = [pg.locator('.coach-say').inner_text(), pg.evaluate("document.querySelectorAll('.xq-board .hinted').length")]
    pg.click('[data-play-action="resign"]'); wait(pg)
    pg.click('[data-play-action="resign-yes"]'); wait(pg, 400)
    out['ac6_after_resign'] = pg.locator('.coach-say').inner_text() if pg.locator('.coach-say').count() else pg.locator('#app').inner_text()[:300]
    pg.screenshot(path=f'{S}tc-6-1280-resign.png')
    out['ac6_chess_game_unchanged'] = pg.evaluate("localStorage.getItem('ky-tram-game-v1')") == chess_game_before
    pg.goto(B + '#choi'); wait(pg); pg.click('[data-variant-switch]'); wait(pg)
    out['ac6_chess_card_after'] = pg.locator('.feature-card').first.inner_text()
    pg.goto(B + '#choi/huan-luyen'); pg.wait_for_selector('.board'); wait(pg)
    out['ac6_chess_board_restored'] = pg.evaluate("document.querySelector('[data-square=e4]')?.getAttribute('aria-label')")
    pg.close()

    # ---------- AC-7: listed (nước phụ) verdict ----------
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
    pg.goto(B + '#choi/khai-cuoc'); pg.wait_for_selector('.explorer')
    out['ac7_rows'] = pg.locator('.move-row').all_inner_texts()
    out['ac7_headers'] = pg.locator('.moves-head').inner_text()
    second = out['ac7_rows'][1].split('\n')[0].strip()
    mv = pg.evaluate(f"(() => {{ const g = new XiangqiRules.Xiangqi(); const m = g.move({json.dumps(second)}); return {{from: m.from, to: m.to}}; }})()")
    pg.click('[data-play-action="guess-toggle"]'); wait(pg)
    pg.click(f'[data-square="{mv["from"]}"]'); pg.click(f'[data-square="{mv["to"]}"]'); wait(pg)
    out['ac7_guess_listed'] = pg.locator('.guess-result').inner_text()
    pg.screenshot(path=f'{S}tc-7-390-explorer-listed.png', full_page=True)
    pg.click('[data-play-action="guess-next"]'); wait(pg)
    out['ac7_line_after'] = pg.locator('.explorer-line').inner_text()
    pg.click('[data-play-action="guess-toggle"]'); wait(pg)
    pg.screenshot(path=f'{S}tc-7-390-explorer-tree.png', full_page=True)
    out['ac7_heading_after'] = pg.locator('#exercise-title').inner_text()
    pg.close()

    # ---------- AC-8: profile/today per game, union streak ----------
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("""localStorage.clear();
      localStorage.setItem('ky-tram-progress-v2', JSON.stringify({solved:['learn-rook'],rated:[],rating:742,history:[],days:['2026-12-17'],firstTry:{solved:0,total:0},daily:null,createdAt:'2026-12-01'}));
      localStorage.setItem('ky-tram-xiangqi-progress-v1', JSON.stringify({solved:[],rated:[],rating:655,history:[],days:['2026-12-18','2026-12-19'],firstTry:{solved:0,total:0},daily:null,createdAt:'2026-12-01'}));""")
    pg.reload(); pg.wait_for_selector('.today-grid')
    out['ac8_chess_today'] = [pg.locator('.streak-value').inner_text(), pg.locator('.chip').first.inner_text()]
    pg.goto(B + '#ho-so'); wait(pg)
    out['ac8_chess_profile'] = [pg.locator('#rating-title').inner_text(), pg.locator('.rating-value').inner_text(), pg.locator('.milestones').inner_text().replace('\n', ' | ')]
    pg.click('[data-variant-switch]'); wait(pg)
    out['ac8_xq_profile'] = [pg.locator('#rating-title').inner_text(), pg.locator('.rating-value').inner_text(), pg.locator('.milestones').inner_text().replace('\n', ' | ')]
    pg.screenshot(path=f'{S}tc-8-390-profile-xiangqi.png', full_page=True)
    pg.goto(B + '#hom-nay'); wait(pg)
    out['ac8_xq_today'] = [pg.locator('.streak-value').inner_text(), pg.locator('.chip').first.inner_text(), pg.locator('.chip').first.get_attribute('aria-label')]
    pg.screenshot(path=f'{S}tc-8-390-today-xiangqi.png', full_page=True)
    pg.goto(B + '#ho-so'); pg.click('[data-action="settings"]'); pg.click('[data-settings="ask"]'); wait(pg)
    pg.screenshot(path=f'{S}tc-8-390-clear-confirm.png')
    pg.click('[data-settings="clear"]'); wait(pg)
    out['ac8_after_clear'] = pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k => [k, k.includes('progress') ? JSON.parse(localStorage.getItem(k)).rating + '/' + JSON.parse(localStorage.getItem(k)).solved.length + '/' + JSON.parse(localStorage.getItem(k)).days.length : localStorage.getItem(k)]))")
    pg.click('[data-variant-switch]'); wait(pg)
    out['ac8_chess_after_clear'] = pg.locator('.rating-value').inner_text()
    pg.close()

    # ---------- AC-9: 1280 board fits viewport ----------
    pg = page(b, 1280, 800)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
    for deep in ('#hoc/0/0', '#choi/khai-cuoc'):
        pg.goto(B + deep); pg.wait_for_selector('.xq-board'); wait(pg)
        out[f'ac9_1280_{deep}'] = pg.evaluate("(() => { const r = document.querySelector('.xq-board').getBoundingClientRect(); return {w: r.width, h: r.height, bottom: r.bottom, vh: innerHeight, overflowX: document.documentElement.scrollWidth - innerWidth}; })()")
    pg.screenshot(path=f'{S}tc-9-1280-explorer-board.png')
    pg.close()
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
    for deep in ('#choi/huan-luyen',):
        pg.goto(B + deep); wait(pg); pg.click('[data-play-action="start"]'); pg.wait_for_selector('.xq-board'); wait(pg, 600)
        out['ac9_390_coach'] = pg.evaluate("(() => { const r = document.querySelector('.xq-board').getBoundingClientRect(); const p = document.querySelector('[data-square=e5]').getBoundingClientRect(); return {board: r.width, point: p.width, overflowX: document.documentElement.scrollWidth - innerWidth}; })()")
        pg.focus('[data-square="i9"]'); pg.keyboard.press('ArrowRight'); r1 = pg.evaluate('document.activeElement.dataset.square')
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowLeft'); r2 = pg.evaluate('document.activeElement.dataset.square')
        out['ac9_390_kbd_edge'] = [r1, r2]
    pg.screenshot(path=f'{S}tc-9-390-coach-board.png')
    pg.close()

    # ---------- INV-1: legacy keys ----------
    pg = page(b, 390, 844)
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-progress-v1', JSON.stringify(['learn-rook','learn-bishop']))")
    pg.reload(); pg.wait_for_selector('.today-grid')
    out['inv1_v1_keys'] = pg.evaluate("[localStorage.getItem('ky-tram-progress-v1'), JSON.parse(localStorage.getItem('ky-tram-progress-v2')||'null')?.solved, localStorage.getItem('ky-tram-variant')]")
    out['inv1_variant_default'] = pg.evaluate('document.body.dataset.variant')
    pg.close()

    # ---------- INV-3: no Firebase config + offline (all non-local requests aborted), file:// ----------
    pg = page(b, 390, 844)
    pg.route('**/src/firebase-config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body="'use strict'; const firebaseWebConfig = {};"))
    pg.route(lambda u: not (u.startswith('http://127.0.0.1') or u.startswith('file:')), lambda r: r.abort())
    pg.goto(B + '#hom-nay'); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
    pg.goto(B + '#hoc/0/0'); pg.wait_for_selector('.xq-board')
    out['inv3_no_firebase_points'] = pg.locator('[data-square]').count()
    pg.goto(B + '#ho-so'); wait(pg); pg.click('[data-action="account"]'); wait(pg)
    out['inv3_account_dialog'] = pg.evaluate("document.querySelector('dialog[open]')?.innerText?.slice(0,160) || null")
    pg.close()
    pg = page(b, 1280)
    pg.goto(F + '#hom-nay'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('.today-grid')
    pg.click('[data-variant-switch]'); wait(pg)
    pg.goto(F + '#puzzles/xqMateIn1'); pg.wait_for_selector('.xq-board')
    out['inv3_file_xq_puzzle'] = pg.locator('[data-square]').count()
    pg.screenshot(path=f'{S}tc-9-1280-file-puzzle.png')
    pg.close()

    out['page_errors'] = errors
    b.close()
print(json.dumps(out, ensure_ascii=False, indent=1))
