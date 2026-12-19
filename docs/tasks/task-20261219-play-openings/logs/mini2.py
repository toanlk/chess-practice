import json,time
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8765/index.html'
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-play-openings/screenshots/'
moves='d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7'.split()
seed={'color':'w','level':'hard','moves':moves,'log':[],'takebacks':0,'hints':0,'resigned':False}
out=[]
with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  pg=b.new_page(viewport={'width':1280,'height':900})
  pg.goto(B+'#hom-nay'); pg.evaluate('localStorage.clear()'); pg.evaluate('(v)=>localStorage.setItem("ky-tram-game-v1", v)', json.dumps(seed))
  pg.goto(B+'#choi/huan-luyen'); pg.reload(); pg.wait_for_selector('.coach-game')
  for frm,to in [('e1','g1'),('d1','c2'),('f1','d1'),('a2','a3'),('h2','h3')]:
    if pg.locator('.coach-result').count(): break
    legal=pg.evaluate('([f,t])=>{const d=JSON.parse(localStorage.getItem("ky-tram-game-v1"));const g=new ChessRules.Chess();d.moves.forEach(m=>g.move(m));return g.moves({verbose:true}).some(m=>m.from===f&&m.to===t)}',[frm,to])
    if not legal: out.append({'skip':frm+to}); continue
    pg.click(f'[data-square="{frm}"]'); t=time.time(); pg.click(f'[data-square="{to}"]')
    pg.wait_for_function("()=>{const t=document.querySelector('.coach-reply');return document.querySelector('.coach-result')||(t&&!t.textContent.includes('đang nghĩ'))}",timeout=10000)
    out.append({'move':frm+to,'ms':round((time.time()-t)*1000),'reply':pg.locator('.coach-reply').inner_text()})
  pg.screenshot(path=S+'tc-3-1280-hard-middlegame.png')
  b.close()
print(json.dumps(out,ensure_ascii=False))
