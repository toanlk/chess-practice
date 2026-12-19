# Regression probe: switch game while the coach is thinking, then come back (verify round 1)
import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
out={}
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
  pg.goto(B+'#choi/huan-luyen'); pg.wait_for_selector('.coach-setup'); pg.click('[data-play-action="start"]'); pg.wait_for_selector('.coach-game')
  pg.click('[data-square=h2]'); pg.click('[data-square=e2]')
  pg.click('[data-variant-switch]'); pg.wait_for_timeout(800)
  out['saved_moves_after_switch']=pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')).moves")
  out['chess_hash']=pg.evaluate('[location.hash, document.body.dataset.variant]')
  pg.click('[data-variant-switch]'); pg.wait_for_timeout(200)
  pg.goto(B+'#choi/huan-luyen'); pg.wait_for_selector('.coach-game'); pg.wait_for_timeout(2000)
  out['moves_after_return']=pg.evaluate("JSON.parse(localStorage.getItem('ky-tram-xiangqi-game-v1')).moves")
  out['thinking_buttons_disabled']=pg.evaluate("document.querySelector('[data-play-action=hint]')?.disabled")
  out['errors']=errs
  b.close()
print(json.dumps(out,ensure_ascii=False,indent=1))
