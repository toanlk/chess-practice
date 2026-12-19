import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-play-openings/screenshots/'
out={}
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  pg=b.new_page(viewport={'width':390,'height':844})
  pg.goto(B+'#hom-nay'); pg.evaluate('localStorage.clear()'); pg.goto(B+'#hoc/0/0'); pg.reload(); pg.wait_for_selector('.board')
  pg.click('[data-square="d4"]'); out['lesson_markers']=pg.locator('.move-marker').count()
  pg.goto(B+'#puzzles/fork'); pg.wait_for_selector('.board')
  pg.click('[data-action="hint"]'); pg.click('[data-action="hint"]'); out['topic_hinted']=pg.evaluate('[...document.querySelectorAll(".hinted")].map(e=>e.dataset.square)')
  pg.screenshot(path=S+'tc-10-390-topic-hint-square.png')
  pg.goto(B+'#choi/huan-luyen'); pg.wait_for_selector('.coach-setup'); pg.click('[data-play-action="start"]'); pg.wait_for_selector('.coach-game')
  pg.click('[data-play-action="hint"]'); out['coach_hint']=pg.evaluate('({sq:[...document.querySelectorAll(".hinted")].map(e=>e.dataset.square), text:document.querySelector(".coach-say p").textContent})')
  pg.click('[data-square="e2"]'); out['coach_markers']=pg.locator('.move-marker').count()
  b.close()
print(json.dumps(out,ensure_ascii=False))
