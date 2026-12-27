"""Laver terrænbilledet ud fra åbne højdedata (AWS Terrain Tiles, zoom 4) og Natural Earths naturområder.
Brug: python3 tools/byg-terraen.py <mappe med fliser x-y.png> <mappe med natural earth geojson>"""
import sys,json,math
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
Image.MAX_IMAGE_PIXELS=None
T,NE=sys.argv[1],sys.argv[2]
big=np.zeros((4096,4096),np.float32)
for x in range(16):
    for y in range(16):
        a=np.asarray(Image.open(f'{T}/{x}-{y}.png').convert('RGB')).astype(np.float32)
        big[y*256:y*256+256,x*256:x*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
# Omregn fra Mercator til Miller (samme projektion som kortet)
W=4096;rad=math.pi/180
mil=lambda lat:1.25*math.log(math.tan(math.pi/4+.4*lat*rad))/rad
YT,YB=-mil(83.6),-mil(-58)          # kort-y (grader)
H=round(W*(YB-YT)/360)
ys=YT+(np.arange(H)+.5)/H*(YB-YT)
lat=(np.arctan(np.exp(-ys*rad*.8))-math.pi/4)/.4/rad
my=(1-np.log(np.tan(np.pi/4+lat*rad/2))/np.pi)/2*4096-.5
y0=np.clip(np.floor(my).astype(int),0,4094);f=(my-y0)[:,None]
E=big[y0]*(1-f)+big[y0+1]*f
print('størrelse',W,H)
LAT=np.repeat(lat[:,None],W,1);LON=np.repeat(((np.arange(W)+.5)/W*360-180)[None],H,0)
rng=np.random.default_rng(3)
def noise(s,o=4):
    out=np.zeros((H,W),np.float32);amp=1;tot=0
    for k in range(o):
        n=max(2,int(s*2**k));im=Image.fromarray(rng.random((max(2,int(n*H/W)),n)).astype(np.float32)).resize((W,H),Image.BICUBIC)
        out+=amp*np.asarray(im);tot+=amp;amp*=.55
    return out/tot
N=noise(24,6)-.5
px=lambda lo,la:((lo+180)/360*W,(-mil(max(-58,min(83.6,la)))-YT)/(YB-YT)*H)
def mask(test,blur):
    im=Image.new('L',(W,H));d=ImageDraw.Draw(im)
    for g in json.load(open(NE+'/ne_10m_geography_regions_polys.geojson'))['features']:
        if not test(g['properties']): continue
        geo=g['geometry'];ps=[geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']
        for p in ps: d.polygon([px(*q[:2]) for q in p[0]],fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32)/255
des=mask(lambda p:p['FEATURECLA']=='Desert',14)
# Tørhed: ørkenområder + subtropisk bælte i Afrika/Arabien
sah=np.exp(-((LAT-23)/7.5)**4)*((LON>-18)&(LON<62))
sah=np.asarray(Image.fromarray((sah*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(20))).astype(np.float32)/255
dry=np.clip(np.maximum(des,sah)+N*.35,0,1)
aus=np.exp(-(((LAT+24)/9)**2+((LON-130)/14)**2));dry=np.clip(np.maximum(dry,aus*.95+N*.3),0,1)
c=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)],np.float32)
al=np.abs(LAT+N*14)
stops=[(0,'2f5a33'),(10,'3a6636'),(18,'6b7a42'),(28,'7f8148'),(38,'76804a'),(47,'66784a'),(54,'566b45'),(61,'45593f'),(67,'5d6552'),(72,'8d9186'),(78,'d4d8d8'),(90,'eef2f4')]
xs=[s[0] for s in stops];base=np.stack([np.interp(al,xs,[c(s[1])[k] for s in stops]) for k in range(3)],-1)
sand=c('b99a66')+(N[...,None]*40);red=c('a8683f')
rw=np.clip(aus*1.6-.2+N*.8,0,1)[...,None];s=sand*(1-rw)+red*rw
base=base*(1-dry[...,None])+s*dry[...,None]
e=np.clip(E,0,7000)
def mixin(col,w):
    global base;w=np.clip(w,0,1)[...,None];base=base*(1-w)+c(col)*w
mixin('8a7a5a',(e-500)/1600*.75*(1-dry*.4));mixin('7a6c5c',(e-1800)/1800*.7);snow=6300-al*82
mixin('eceff1',(e-snow)/900)
grl=((LON>-73)&(LON<-12)&(LAT>60)&(e>300));mixin('e6ecef',np.asarray(Image.fromarray((grl*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(np.float32)/255)
# Skygge
gy,gx=np.gradient(np.asarray(Image.fromarray(np.maximum(E,-50)).filter(ImageFilter.GaussianBlur(.7))) if False else np.maximum(E,-50))
k=.0042;nz=1/np.sqrt((gx*k)**2+(gy*k)**2+1);sh=(-gx*k*-.62*-1+-gy*k*-.62*-1+.62)*nz if False else ((-gx*k)*(-.55)+(-gy*k)*(-.6)+.62)*nz
base=base*np.clip(.42+sh*.95,.3,1.55)[...,None]*(1+N*.18)[...,None]
g=base.mean(-1,keepdims=True);base=(g+(base-g)*.72)*.86
# Hav: dybde + brede strøg
d=np.clip(-E,0,7000);deep=np.stack([np.interp(d,[0,60,200,1500,4500,7000],[c(h)[i] for h in('3f7391','356684','2c5876','1f4262','173350','10253d')]) for i in range(3)],-1)
sky=noise(5,5)-.5;deep*=(1+sky*.55)[...,None];osh=np.clip(1+((gx+gy)*.0009),.8,1.25);deep*=osh[...,None]
sea=np.clip(-E/12+.5,0,1)[...,None]
out=np.clip(base*(1-sea)+deep*sea,0,255).astype(np.uint8)
im=Image.fromarray(out)
# Søer/lavland under havniveau ordnes af kortets egne søflader
im.save('public/terraen.webp',quality=80,method=6);im.resize((2048,round(H/2)),Image.LANCZOS).save('public/terraen-lav.webp',quality=76,method=6)
im.resize((1800,round(1800*H/W))).save(T+'/../terr.png')
print('YT',YT,'YB',YB)
