import sys,glob
from PIL import Image
import numpy as np
d=sys.argv[1]
fs=sorted(glob.glob(d+'/f_*.png'))
base=np.asarray(Image.open(fs[90]).convert('RGB')).astype(int)  # t=1.5 quiet
H,W,_=base.shape
# bar geometry
row=base[H//2]
print('size',W,H)
col=base[:,200]; 
ys=[y for y in range(H) if abs(col[y]-[255,255,255]).sum()>30]; print('bar y range at x=200',ys[0],ys[-1])
xs=[x for x in range(W) if abs(row[x]-[255,255,255]).sum()>30]; print('track x',xs[0],xs[-1])
fill=[x for x in range(W) if row[x][2]<100]; print('fill x',fill[0],fill[-1])
print('fill color mid',row[200],'track',row[650],'bg',base[5,5])
for y in range(ys[0],ys[-1]+1,2): print(' y',y,base[y,200])
# per-frame: pixels outside the bar band that differ from bg => lightning bbox; shimmer: brightest column in fill
y0,y1=ys[0],ys[-1]
for i,f in enumerate(fs):
    a=np.asarray(Image.open(f).convert('RGB')).astype(int)
    diff=np.abs(a-base).sum(2)
    out=diff.copy(); out[y0-2:y1+3,:]=0
    m=out>60
    lb=''
    if m.any():
        yy,xx=np.where(m); lb=f'bolt x{xx.min()}-{xx.max()} y{yy.min()}-{yy.max()} n{m.sum()}'
    band=a[(y0+y1)//2, fill[0]:fill[-1]]
    g=band[:,2]  # blue channel rises with shimmer
    sh=''
    if g.max()-base[(y0+y1)//2, fill[0]:fill[-1]][:,2].max()>15: sh=f'shimmer peak x{fill[0]+g.argmax()} b{g.max()}'
    if lb or sh: print(f'{i:3d} t={i/60:.3f} {lb} {sh}')
