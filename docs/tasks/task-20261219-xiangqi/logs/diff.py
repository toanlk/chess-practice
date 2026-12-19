# Pixel diff of chess baseline vs after screenshots. Usage: python diff.py
from PIL import Image, ImageChops
import glob, os
S='/Users/toanlk/Downloads/Project/chess-practice/docs/tasks/task-20261219-xiangqi/screenshots/'
for base in sorted(glob.glob(S+'baseline-*.png')):
    name=os.path.basename(base)[len('baseline-'):]
    a=Image.open(base).convert('RGB'); b=Image.open(S+'after-'+name).convert('RGB')
    if a.size!=b.size:
        print(name, 'size', a.size, b.size); continue
    d=ImageChops.difference(a,b); box=d.getbbox()
    changed=sum(1 for p in d.getdata() if max(p)>24)
    print(f'{name:22} changed {changed:7d} px  bbox {box}')
    if box: d.point(lambda v: 255 if v>24 else 0).save(S+'diff-'+name)
