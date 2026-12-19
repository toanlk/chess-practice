# Capture chess screens before/after the xiangqi change. Usage: python baseline.py <prefix>
import sys
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
pre=sys.argv[1]
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h in ((390,844),(1280,900)):
    pg=b.new_page(viewport={'width':w,'height':h})
    pg.goto(B); pg.evaluate("localStorage.clear(); localStorage.setItem('ky-tram-progress-v2', JSON.stringify({solved:['learn-rook'],rated:[],rating:742,history:[],days:['2026-12-18'],firstTry:{solved:0,total:0},daily:{date:'2026-12-19',id:'%s'},createdAt:'2026-12-01'}))" % 'x')
    for name,hash_ in (('today','#hom-nay'),('learn','#hoc'),('lesson','#hoc/0/1'),('puzzles','#puzzles'),('play','#choi'),('profile','#ho-so')):
      pg.goto(B+hash_); pg.reload(); pg.wait_for_timeout(250)
      pg.evaluate("document.querySelector('.today-grid .card .muted') ; 0")
      pg.screenshot(path=f'{S}{pre}-{name}-{w}.png', full_page=True)
    pg.close()
  b.close()
