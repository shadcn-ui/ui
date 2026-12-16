import sys,json
import numpy as np
from PIL import Image, ImageDraw
d,out=sys.argv[1],sys.argv[2]
def load(i): return np.asarray(Image.open(f'{d}/f_{i:04d}.png').convert('RGB')).astype(float)
base=load(90); Y0,Y1=67,120
BOLT=np.array([249,222,97])
# strike: (first,last, crop x0, band allowed)
S={'A':(5,57,100,True),'B':(193,227,140,False),'C':(369,415,150,True)}
CW,CH=240,170
cells=[];meta=[]
for k,(s,e,x0,band) in S.items():
    for i in range(s,e+1,2):
        a=load(i)[:, x0:x0+CW]; bb=base[:, x0:x0+CW]
        b=a[...,2]; q=bb[...,2]
        al=np.zeros(b.shape)
        o=np.clip((q-b)/(q-97+1e-6),0,1); al[:Y0]=o[:Y0]; al[Y1:]=o[Y1:]
        if band:
            m=np.clip((b-q)/(97-q+1e-6),0,1)
            hard=np.abs(a-BOLT).sum(2)<40  # only near-exact bolt colour inside the bar
            soft=ndil=hard
            from scipy import ndimage as ndi
            keep=ndi.binary_dilation(hard,iterations=2)
            al[Y0:Y1]=(m*keep)[Y0:Y1]
        rgba=np.zeros((CH,CW,4),np.uint8); rgba[...,:3]=BOLT; rgba[...,3]=(al*255).astype(np.uint8)
        cells.append((k,i,Image.fromarray(rgba),Image.fromarray(a.astype(np.uint8))))
        meta.append({'strike':k,'frame':i,'t':round((i-1)/60,3),'cropX':x0})
cols=9; rows=-(-len(cells)//cols)
sp=Image.new('RGBA',(cols*CW,rows*CH),(0,0,0,0)); ref=Image.new('RGB',(cols*CW,rows*CH),(255,255,255))
dr=ImageDraw.Draw(ref)
for n,(k,i,c,f) in enumerate(cells):
    x,y=(n%cols)*CW,(n//cols)*CH; sp.paste(c,(x,y)); ref.paste(f,(x,y))
    dr.text((x+3,y+2),f'{k} t={(i-1)/60:.2f}s',fill=(200,0,0))
    dr.rectangle([x,y,x+CW-1,y+CH-1],outline=(230,230,230))
# keep each strike starting on new row? simple: report
sp.save(f'{out}/lightning-bolt-sprite.png',optimize=True); ref.save(f'{out}/lightning-reference-frames.png',optimize=True)
# preview of bolt sprite on dark checker for verification
pv=Image.new('RGBA',sp.size,(40,40,40,255)); pv.alpha_composite(sp); pv.convert('RGB').save(f'{out}/_preview_sprite_on_dark.png')
json.dump({'cell':[CW,CH],'cols':cols,'fps':30,'frames':meta},open(f'{out}/lightning-bolt-sprite.json','w'),indent=1)
print(len(cells),sp.size)
