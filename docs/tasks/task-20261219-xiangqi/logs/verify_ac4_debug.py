# Debug: lesson flow wrong move -> hints -> solve (verify round 1)
import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':390,'height':844})
  pg.add_init_script("window.__spoken=[]; if (window.speechSynthesis) window.speechSynthesis.speak = u => window.__spoken.push(u.text);")
  pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-variant','xiangqi')"); pg.reload(); pg.wait_for_selector('.today-grid')
  pg.goto(B+'#hoc/0/0'); pg.wait_for_selector('.xq-board')
  st=lambda: pg.evaluate("({a0: document.querySelector('[data-square=a0]').getAttribute('aria-label'), a1: document.querySelector('[data-square=a1]').getAttribute('aria-label'), a7: document.querySelector('[data-square=a7]').getAttribute('aria-label'), sel: document.querySelector('.selected')?.dataset.square||null, fb: document.querySelector('.feedback').innerText.replace(/\\n+/g,' | ')})")
  print('start', st())
  pg.click('[data-square="a0"]'); print('sel a0', st()); pg.click('[data-square="a1"]'); pg.wait_for_timeout(300); print('after wrong', st())
  pg.wait_for_timeout(1000); print('1s later', st())
  pg.click('[data-action="hint"]'); pg.click('[data-action="hint"]'); pg.wait_for_timeout(200); print('hints', st())
  print('selection kept after wrong move (a0 still selected):', st()['sel'])
  pg.click('[data-square="a7"]'); pg.wait_for_timeout(300); print('click a7', st())
  print(pg.evaluate('window.__spoken'))
  b.close()
