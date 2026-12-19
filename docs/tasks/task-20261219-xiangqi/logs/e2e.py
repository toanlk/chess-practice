# End-to-end checks for the xiangqi mode. Usage: python e2e.py  (needs the static server on :8765)
import json, time
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
F='file:///Users/toanlk/Downloads/Project/chess-practice/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
out={}
def overflow(pg): return pg.evaluate('document.documentElement.scrollWidth - innerWidth')
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  errors=[]
  for w,h in ((390,844),(1280,900)):
    pg=b.new_page(viewport={'width':w,'height':h}); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(B+'#hom-nay'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('.today-grid')
    sw=pg.locator('[data-variant-switch]')
    box=sw.bounding_box(); out[f'switch_box_{w}']=box
    out[f'switch_label_before_{w}']=sw.get_attribute('aria-label')
    pg.goto(B+'#puzzles'); pg.wait_for_selector('.topic-grid')
    sw.click(); pg.wait_for_timeout(200)
    out[f'after_switch_{w}']={'hash':pg.evaluate('location.hash'),'variant':pg.evaluate('document.body.dataset.variant'),'label':sw.get_attribute('aria-label'),'topics':pg.locator('.topic-card').count()}
    pg.screenshot(path=f'{S}tc-1-{w}-puzzles-xiangqi.png', full_page=True)
    pg.reload(); pg.wait_for_selector('.topic-grid'); out[f'reload_keeps_{w}']=pg.evaluate('document.body.dataset.variant')
    for name,hash_ in (('today','#hom-nay'),('learn','#hoc'),('play','#choi'),('profile','#ho-so')):
      pg.goto(B+hash_); pg.wait_for_timeout(200); out[f'overflow_{name}_{w}']=overflow(pg)
      out[f'switch_visible_{name}_{w}']=sw.is_visible()
      pg.screenshot(path=f'{S}tc-1-{w}-{name}-xiangqi.png', full_page=True)
    # Lesson: board, keyboard, hint, solve
    pg.goto(B+'#hoc/0/0'); pg.wait_for_selector('.xq-board')
    out[f'switch_visible_lesson_{w}']=sw.is_visible()
    out[f'points_{w}']=pg.locator('.xq-board [data-square]').count()
    out[f'point_size_{w}']=pg.locator('[data-square="e5"]').bounding_box()
    pg.focus('[data-square="a0"]'); pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowRight')
    out[f'keyboard_{w}']=pg.evaluate('document.activeElement.dataset.square')
    pg.click('[data-action="hint"]'); pg.click('[data-action="hint"]')
    out[f'hinted_{w}']=pg.evaluate('[...document.querySelectorAll(".hinted")].map(e=>e.dataset.square)')
    pg.screenshot(path=f'{S}tc-4-{w}-lesson-hint.png', full_page=True)
    pg.click('[data-square="a0"]'); out[f'markers_{w}']=pg.locator('.move-marker').count()
    pg.click('[data-square="a7"]'); out[f'lesson_feedback_{w}']=pg.locator('.feedback').inner_text()
    pg.screenshot(path=f'{S}tc-4-{w}-lesson-solved.png', full_page=True)
    out[f'overflow_lesson_{w}']=overflow(pg)
    pg.close()
  # 390: puzzle rating, daily, wrong move, chess rating unchanged
  pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror', lambda e: errors.append(str(e)))
  pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi'); localStorage.setItem('ky-tram-progress-v2', JSON.stringify({solved:[],rated:[],rating:742,history:[],days:['2026-12-18'],firstTry:{solved:0,total:0},daily:null,createdAt:'2026-12-01'}))")
  pg.reload(); pg.wait_for_selector('.today-grid'); pg.goto(B+'#puzzles/xqMateIn1'); pg.wait_for_selector('.xq-board')
  ex=pg.evaluate("(() => { const t = xqPuzzleTopics.find(t => t.id==='xqMateIn1'); return t.exercises[0]; })()")
  pg.click(f'[data-square="{ex["moves"][0]["from"]}"]'); pg.click(f'[data-square="{ex["moves"][0]["to"]}"]')
  out['puzzle_feedback']=pg.locator('.feedback').inner_text(); out['puzzle_chip']=pg.locator('.chip').inner_text()
  pg.screenshot(path=f'{S}tc-5-390-puzzle-solved.png', full_page=True)
  stored=pg.evaluate("[JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).rating, JSON.parse(localStorage.getItem('ky-tram-progress-v2')).rating]")
  out['ratings_xq_chess']=stored
  # wrong first move on another puzzle lowers rating
  pg.click('[data-action="next"]'); pg.wait_for_timeout(100)
  sess=pg.evaluate("(() => { const s = document.querySelector('#exercise-title').textContent; return s; })()")
  ex2=pg.evaluate("(() => { const t = xqPuzzleTopics.find(t => t.id==='xqMateIn1'); return t.exercises[1]; })()")
  legal=pg.evaluate(f"new XiangqiRules.Xiangqi({json.dumps(ex2['fen'])}).moves({{verbose:true}}).find(m => !(m.from==={json.dumps(ex2['moves'][0]['from'])} && m.to==={json.dumps(ex2['moves'][0]['to'])}))")
  pg.click(f'[data-square="{legal["from"]}"]'); pg.click(f'[data-square="{legal["to"]}"]')
  out['wrong_feedback']=pg.locator('.feedback').inner_text(); out['wrong_chip']=pg.locator('.chip').inner_text()
  pg.screenshot(path=f'{S}tc-5-390-puzzle-wrong.png', full_page=True)
  pg.goto(B+'#hom-nay'); pg.wait_for_selector('.today-grid'); out['daily']=pg.locator('.daily-row').inner_text()
  out['streak_today']=pg.locator('.streak-value').inner_text()
  pg.goto(B+'#hom-nay/puzzle'); pg.wait_for_selector('.xq-board'); out['daily_title']=pg.locator('.player-source').inner_text()
  pg.screenshot(path=f'{S}tc-5-390-daily.png', full_page=True)
  # Coach game: start, move, reply time, takeback, reload, switch away and back
  pg.goto(B+'#choi/huan-luyen'); pg.wait_for_selector('.coach-setup')
  pg.click('[data-play-action="level"][data-value="hard"]'); pg.click('[data-play-action="start"]'); pg.wait_for_selector('.coach-game')
  t0=time.time(); pg.click('[data-square="h2"]'); pg.click('[data-square="e2"]')
  pg.wait_for_function("document.querySelector('.coach-reply') && !/đang nghĩ/.test(document.querySelector('.coach-reply').textContent)", timeout=10000)
  out['coach_reply_seconds']=round(time.time()-t0,2); out['coach_say']=pg.locator('.coach-say').inner_text()
  pg.screenshot(path=f'{S}tc-6-390-coach.png', full_page=True)
  pg.click('[data-square="h0"]'); pg.click('[data-square="g2"]'); pg.wait_for_timeout(2500)
  out['coach_second']=pg.locator('.coach-say').inner_text()
  pg.click('[data-play-action="takeback"]'); out['after_takeback_moves']=pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')).moves")
  pg.reload(); pg.wait_for_selector('.coach-game'); out['restored_chip']=pg.locator('.chip').inner_text()
  pg.goto(B+'#choi'); pg.click('[data-variant-switch]'); pg.wait_for_timeout(100); out['chess_play_card']=pg.locator('.feature-card').first.inner_text()
  pg.click('[data-variant-switch]'); pg.wait_for_timeout(100); out['xq_play_card']=pg.locator('.feature-card').first.inner_text()
  pg.click('[data-play-action="resign"]') if pg.locator('[data-play-action="resign"]').count() else None
  # Explorer: guess mode
  pg.goto(B+'#choi/khai-cuoc'); pg.wait_for_selector('.explorer')
  out['explorer_heading']=pg.locator('#exercise-title').inner_text(); out['explorer_rows']=pg.locator('.move-row').count()
  pg.click('[data-play-action="guess-toggle"]'); pg.click('[data-square="h2"]'); pg.click('[data-square="e2"]')
  out['guess_best']=pg.locator('.guess-result').inner_text()
  pg.click('[data-play-action="guess-next"]'); pg.click('[data-square="a6"]'); pg.click('[data-square="a5"]')
  out['guess_rare']=pg.locator('.guess-result').inner_text()
  pg.screenshot(path=f'{S}tc-7-390-explorer-guess.png', full_page=True)
  out['overflow_explorer']=overflow(pg)
  # Settings: clear both
  pg.goto(B+'#ho-so'); pg.click('[data-action="settings"]'); pg.click('[data-settings="ask"]')
  out['clear_text']=pg.locator('.settings-confirm p').inner_text()
  pg.click('[data-settings="clear"]')
  out['after_clear_keys']=pg.evaluate("Object.keys(localStorage).sort()")
  out['after_clear_xq']=pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')); return {solved: s.solved.length, rating: s.rating}; })()")
  pg.close()
  # file:// offline
  pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror', lambda e: errors.append(str(e)))
  pg.goto(F+'#hoc'); pg.evaluate("localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.course')
  pg.goto(F+'#hoc/0/0'); pg.wait_for_selector('.xq-board'); out['file_points']=pg.locator('[data-square]').count()
  pg.close()
  out['page_errors']=errors
  b.close()
print(json.dumps(out,ensure_ascii=False,indent=1))
