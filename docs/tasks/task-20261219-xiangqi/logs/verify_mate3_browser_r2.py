# Verify round 2: solve the first mate-in-3 puzzle (new data) in the browser by clicks; check rating up, chess rating kept.
import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
out={}
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome'); errs=[]
  pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi'); localStorage.setItem('ky-tram-progress-v2', JSON.stringify({solved:[],rated:[],rating:742,history:[],days:[],firstTry:{solved:0,total:0},daily:null,createdAt:'2026-12-01'}))")
  pg.reload(); pg.wait_for_selector('.today-grid')
  pg.goto(B+'#puzzles/xqMateIn3'); pg.wait_for_selector('.xq-board'); pg.wait_for_timeout(300)
  ex=pg.evaluate("xqPuzzleTopics.find(t=>t.id==='xqMateIn3').exercises[0]")
  out['id']=ex['id']; out['line']=[m['from']+m['to'] for m in ex['moves']]
  for m in ex['moves']:
    pg.click(f'[data-square="{m["from"]}"]'); pg.click(f'[data-square="{m["to"]}"]'); pg.wait_for_timeout(1200)
  out['feedback']=pg.locator('.feedback').inner_text()
  out['ratings_xq_chess']=pg.evaluate("[JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).rating, JSON.parse(localStorage.getItem('ky-tram-progress-v2')).rating]")
  pg.screenshot(path=f'{S}tc-5-390-mate3-solved-r2.png', full_page=True)
  out['page_errors']=errs; b.close()
print(json.dumps(out,ensure_ascii=False,indent=1))
