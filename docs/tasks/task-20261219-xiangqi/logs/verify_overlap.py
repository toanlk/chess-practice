# Text-level collision of the 390px switch with page text on the 5 root screens, both games (verify round 1)
import json
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
JS="""() => { const s = document.querySelector('[data-variant-switch]').getBoundingClientRect(); const hits = [];
 const w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
 while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n);
   for (const q of r.getClientRects()) if (!(q.right <= s.left || q.left >= s.right || q.bottom <= s.top || q.top >= s.bottom)) hits.push(n.textContent.trim().slice(0,40)); }
 document.querySelectorAll('#app button, #app a, #app svg, #app img').forEach(e => { if (!e.offsetParent && e.tagName!=='svg') return; const q = e.getBoundingClientRect(); if (q.width && !(q.right <= s.left || q.left >= s.right || q.bottom <= s.top || q.top >= s.bottom)) hits.push(e.tagName+':'+(e.getAttribute('aria-label')||e.textContent.trim().slice(0,30))); });
 return hits; }"""
out={}
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for variant in ('chess','xiangqi'):
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto(B); pg.evaluate(f"localStorage.clear(); localStorage.setItem('ky-tram-variant','{variant}')"); pg.reload(); pg.wait_for_selector('.today-grid')
    for name,h in (('today','#hom-nay'),('learn','#hoc'),('puzzles','#puzzles'),('play','#choi'),('profile','#ho-so')):
      pg.goto(B+h); pg.wait_for_timeout(250); out[f'{variant}_{name}']=pg.evaluate(JS)
      if name in ('learn','puzzles','play'): pg.screenshot(path=f'{S}tc-1-390-{name}-{variant}-top.png', clip={'x':0,'y':0,'width':390,'height':200})
    pg.close()
  b.close()
print(json.dumps(out,ensure_ascii=False,indent=1))
