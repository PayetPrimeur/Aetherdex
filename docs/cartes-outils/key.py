import sys,cv2,numpy as np
src,out=sys.argv[1:3]
a=cv2.imread(src).astype(np.float32); b,g,r=a[...,0],a[...,1],a[...,2]
c=np.median(np.r_[a[:6].reshape(-1,3),a[:,:6].reshape(-1,3)],0); mag=c[1]<100
k=(np.minimum(r,b)-g) if mag else (g-np.maximum(r,b)); K=np.median(k[:6])
bg=(k>K*.62).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(bg); 
for i in range(1,n):
    if s[i,4]<6: bg[l==i]=0
near=cv2.dilate(bg,cv2.getStructuringElement(2,(7,7)))>0; near2=cv2.dilate(bg,cv2.getStructuringElement(2,(15,15)))>0
al=np.where(near,1-np.clip((k-K*.12)/(K*.5),0,1),1.); al[bg>0]=0
fg=(al>.5).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(fg)
for i in range(1,n):
    if s[i,4]<40: al[l==i]=0
# couleur : retire le fond melange, puis la dominante qui reste au bord
A=np.maximum(al,.25)[...,None]; o=np.where((al<1)[...,None],np.clip((a-c*(1-A))/A,0,255),a)
if mag: ex=np.maximum(0,np.minimum(o[...,0],o[...,2])-o[...,1]-14); ex=np.where(near2,ex,0); o[...,0]-=ex; o[...,2]-=ex*.85
else: ex=np.maximum(0,o[...,1]-np.maximum(o[...,0],o[...,2])); ex=np.where(near2,ex,0); o[...,1]-=ex
if len(sys.argv)>3:   # aucun vert / rose voulu sur ce personnage : dominante retiree partout
    P=np.ones(al.shape,bool)
    for q in filter(None,sys.argv[3].strip('g').split(';')): x0,y0,x1,y1=map(int,q.split(',')); P[y0:y1,x0:x1]=False
    if mag: ex=np.maximum(0,np.minimum(o[...,0],o[...,2])-o[...,1]-10)*P; o[...,0]-=ex; o[...,2]-=ex
    else: ex=np.maximum(0,o[...,1]-(o[...,0]+o[...,2])/2-2)*P; o[...,1]-=ex
cv2.imwrite(out,np.dstack([np.clip(o,0,255),al*255]).astype(np.uint8)); print(src[-14:],c,'reste',int(((k>K*.3)&(al>.9)).sum()))
