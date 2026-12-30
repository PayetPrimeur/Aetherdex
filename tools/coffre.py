# Découpe la peinture du coffre de Romain (tools/sources/coffre-romain.png) : un décor sans interface et douze images du couvercle qui se lève.
# Usage, depuis la racine : python3 tools/coffre.py (Pillow, OpenCV)
import cv2, numpy as np
src=cv2.imread('tools/sources/coffre-romain.png').astype(np.float32); H,W=src.shape[:2]
def poly(p,blur=1.2):
    m=np.zeros((H*4,W*4),np.uint8); cv2.fillPoly(m,[np.round(np.array(p,np.float64)*4).astype(np.int32)],255); m=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255; return cv2.GaussianBlur(m,(0,0),blur) if blur else m
# 1. fond sans interface : titre, croix, bandeau du haut
clean=src.copy(); hole=np.zeros((H,W),np.uint8)
for a in [(0,0,1024,120),(285,110,740,420),(868,150,975,262)]: hole[a[1]:a[3],a[0]:a[2]]=255
lid=[(262,712),(250,682),(240,645),(236,600),(239,555),(247,515),(258,492),(272,475),(292,466),(303,456),(350,452),(434,452),(446,448),(500,445),(570,447),(585,441),(625,440),(650,447),(672,460),(676,456),(692,478),(692,488),(708,540),(700,552),(612,662),(640,700),(700,725),(380,745)]
m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(lid,np.int32)],255); m=cv2.dilate(m,np.ones((9,9),np.uint8)); m[735:]=0
def fill(im,mask):
    k=4; s=cv2.resize(im,(W//k,H//k),interpolation=cv2.INTER_AREA); q=cv2.resize(mask,(W//k,H//k),interpolation=cv2.INTER_NEAREST); q=cv2.dilate(q,np.ones((3,3),np.uint8))>0; f=s.copy(); f[q]=s[~q].mean(0)
    for it in range(2500): b=cv2.blur(f,(3,3)) if it>1200 else cv2.blur(f,(9,9)); f[q]=b[q]
    f=cv2.resize(f,(W,H),interpolation=cv2.INTER_CUBIC); a=cv2.GaussianBlur((cv2.dilate(mask,np.ones((5,5),np.uint8))>0).astype(np.float32),(0,0),3)[...,None]; rng=np.random.default_rng(3); g=cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),1.2)[...,None]*5; return im*(1-a)+(f+g)*a
# les masques éloignés du coffre d'abord ; sous le coffre, on ne prend que le ciel : le doré ne doit pas baver
bg=fill(clean,hole)
glow=np.zeros((H,W),np.uint8); cv2.fillPoly(glow,[np.array(lid,np.int32)],255); glow=cv2.dilate(glow,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(61,61))); glow[770:]=0
chestAll=[(262,700),(375,738),(545,725),(572,676),(605,712),(765,708),(768,905),(705,912),(600,895),(573,915),(550,900),(428,920),(425,945),(370,953),(340,935),(345,900),(300,880),(262,760)]
hm=glow.copy(); cm=np.zeros((H,W),np.uint8); cv2.fillPoly(cm,[np.array(chestAll,np.int32)],255); hm|=cv2.dilate(cm,np.ones((7,7),np.uint8)); hm[800:]=0
cv2.fillPoly(hm,[np.array([(600,585),(870,585),(870,690),(790,712),(600,720)],np.int32)],255); sky=fill(bg,hm)
# 2. la base : tout ce qui est devant le couvercle
front=[(258,704),(300,716),(375,741),(430,741),(540,727),(533,722),(541,712),(572,679),(603,707),(612,722),(700,714),(764,709),(764,800),(1024,800),(1024,1536),(0,1536),(0,800),(258,800)]
fr=poly(front); plants=np.zeros((H,W),np.float32); plants[:, :300]=1; plants[:700]=0; 
base=sky.copy(); keep=np.maximum(fr,0)
side=np.zeros((H,W),np.float32); side[700:,:]=1; side=cv2.GaussianBlur(side,(0,0),12); x=np.arange(W); off=np.clip((np.abs(x-512)-285)/60,0,1); off=np.where(x<512,off,np.clip((x-770)/40,0,1)); side[:716]=0; side*=off[None,:]   # végétation et pierres de chaque côté : d'origine
keep=np.maximum(keep,side); keep=keep[...,None]; scene=sky*(1-keep)+bg*keep
# 3. textures du couvercle
Lc=np.array([(338,574),(333,545),(327,518),(316,491),(303,470),(292,461)],float); Rc=np.array([(705,538),(700,515),(692,489),(680,468),(662,453),(640,446)],float)
def cur(P,v): v=np.clip(v,0,1)*(len(P)-1); i=np.minimum(v.astype(int),len(P)-2); f=(v-i)[...,None]; return P[i]*(1-f)+P[i+1]*f
TS,TV=760,240; s,v=np.meshgrid(np.linspace(0,1,TS),np.linspace(0,1,TV)); A=cur(Lc,v); B=cur(Rc,v); M=(A+(B-A)*s[...,None]).astype(np.float32); face=cv2.remap(src,M[...,0],M[...,1],cv2.INTER_CUBIC)
capP=[(263,706),(251,676),(241,640),(238,600),(240,556),(248,518),(262,492),(280,476),(296,474),(312,492),(322,520),(330,555),(334,574),(322,600)]
hinge=np.array([262.,706.]); U=np.array([112.,32.]); UP=np.array([0.,-206.]); X=np.array([388.,-28.]); OPEN=0.838
def pose(th): c,q=np.cos(th),np.sin(th); return c*U+q*UP, -q*U+c*UP
def frame(k):                       # k : 0 fermé, 1 ouvert
    th=OPEN*k; D,N=pose(th); out=scene.copy(); wide=1-0.055*k; Xk=X*wide+np.array([0,-8*k])
    rimL=hinge+D; rimR=rimL+Xk
    # intérieur et trésor : seulement sous le bord du couvercle
    if k>0.02:
        a=poly([tuple(rimL),tuple(rimR),(764,706),(764,760),(262,760),(258,706)],1.0)*poly([(334,574),(705,538),(612,662),(680,645),(765,640),(766,760),(262,760),(262,706)],1.0); a=a[...,None]; out=out*(1-a)+src*a*(0.55+0.45*k)
    # dos : le bout arrondi
    d=np.array(capP,float); T0=np.array([[263,706],[334,574],[243,558]],np.float32); top=0.62+0.16*k*k; T1=np.array([hinge,rimL,hinge+0.5*D+top*N],np.float32); Mx=cv2.getAffineTransform(T0,T1); cm=poly(capP,0.6); w=cv2.warpAffine(src*cm[...,None],Mx,(W,H),flags=cv2.INTER_AREA if 0 else cv2.INTER_LINEAR); wa=cv2.warpAffine(cm,Mx,(W,H))[...,None]; 
    # dessus arrondi : bandes projetées
    n=60; ph=np.linspace(0,np.pi*0.98,n); P=[hinge+(0.5+0.5*np.cos(p))*D+(top*np.sin(p)**0.8)*N for p in ph]; lay=np.zeros((H,W,3),np.float32); la=np.zeros((H,W),np.float32); vis=0.60-0.02*k
    for i in range(n-2,-1,-1):
        p0,p1=P[i],P[i+1]; e=p1-p0
        if Xk[0]*e[1]-Xk[1]*e[0]>0: continue
        q0,q1=np.clip(ph[i]/np.pi/vis,0,1)*(TV-6),np.clip(ph[i+1]/np.pi/vis,0,1)*(TV-6)+1.5; Q=np.array([[0,q0],[TS-1,q0],[TS-1,q1],[0,q1]],np.float32); R=np.array([p0,p0+Xk,p1+Xk,p1],np.float32); R[2:]+=np.sign(e[1])*np.array([0,1.0],np.float32); hm=cv2.getPerspectiveTransform(Q,R); tex=cv2.warpPerspective(face,hm,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); mk=poly(R,0); up=(e/ (np.linalg.norm(e)+1e-6)); lum=0.62+0.38*k+ (1-k)*0.38*np.sin(ph[i])**0.7; lay=lay*(1-mk[...,None])+tex*lum*mk[...,None]; la=np.maximum(la,mk)
    out=out*(1-wa)+w*(0.8+0.2*k); la=cv2.GaussianBlur(la,(0,0),0.7)[...,None]; lay=np.where(la>1e-3,lay,0); out=out*(1-la)+cv2.GaussianBlur(lay,(0,0),0.35)*la
    # la base revient devant
    f=fr[...,None]; out=out*(1-f)+bg*f
    # lueur qui grandit
    return out

N=12; x0,x1,y0,y1=225,865,430,770
ks=[0]+[1-(1-i/(N-2))**1.7 for i in range(1,N-1)]; F=[]
for i,k in enumerate(ks): 
    f=frame(k); 
    rays=np.zeros((H,W),np.float32); cv2.fillPoly(rays,[np.array([(600,585),(870,585),(870,690),(790,712),(600,720)],np.int32)],1); rays=cv2.GaussianBlur(rays,(0,0),8)
    # les rayons du trésor n'apparaissent qu'avec l'ouverture ; la fin rejoint la peinture d'origine
    t=np.clip((k-0.75)/0.25,0,1); t=t*t*(3-2*t); f=f*(1-t)+bg*t; F.append(f)
F.append(bg)
u=lambda f: np.clip(f,0,255).astype(np.uint8)
import os; from PIL import Image
D='art/ui/'
strip=np.vstack([u(f[y0:y1,x0:x1]) for f in F]); Image.fromarray(strip[...,::-1]).save(D+'coffre-ouverture.webp',quality=86,method=6)
sc=scene.copy(); Image.fromarray(u(sc[0:985])[...,::-1]).save(D+'coffre-scene.webp',quality=86,method=6)
print(strip.shape, os.path.getsize(D+'coffre-ouverture.webp')//1024, os.path.getsize(D+'coffre-scene.webp')//1024)

