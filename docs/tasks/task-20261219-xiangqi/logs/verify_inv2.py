# INV-2: first-try-only rating per game; lessons never change rating (verify round 1)
import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
out={}
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':1280,'height':900})
  errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
  R=lambda: pg.evaluate("[JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')||'{}').rating, JSON.parse(localStorage.getItem('ky-tram-progress-v2')||'{}').rating ?? null]")
  out['start']=R()
  pg.goto(B+'#hoc/0/0'); pg.wait_for_selector('.xq-board'); pg.click('[data-square=a0]'); pg.click('[data-square=a7]'); pg.wait_for_timeout(200)
  out['after_lesson']=R()
  ex=pg.evaluate("xqPuzzleTopics.find(t => t.id==='xqMateIn1').exercises[0]")
  def solve():
    pg.goto(B+'#puzzles'); pg.wait_for_timeout(100); pg.goto(B+'#puzzles/xqMateIn1'); pg.wait_for_selector('.xq-board')
    pg.click(f'[data-square="{ex["moves"][0]["from"]}"]'); pg.click(f'[data-square="{ex["moves"][0]["to"]}"]'); pg.wait_for_timeout(200)
  solve(); out['after_first_solve']=R()
  # Reset button replays the same puzzle: solving again must not rate
  pg.click('[data-action="reset"]'); pg.wait_for_timeout(100)
  pg.click(f'[data-square="{ex["moves"][0]["from"]}"]'); pg.click(f'[data-square="{ex["moves"][0]["to"]}"]'); pg.wait_for_timeout(200)
  out['after_resolve_same']=R()
  out['rated_ids']=pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-progress-v1')).rated")
  out['errors']=errs
  b.close()
print(json.dumps(out,ensure_ascii=False,indent=1))
