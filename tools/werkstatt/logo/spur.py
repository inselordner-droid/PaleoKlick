import cv2,numpy as np,json
from scipy.ndimage import gaussian_filter1d
I='/private/tmp/claude-501/-Users-shinchan-Desktop-Mandalor-Lernen-VibeCoding-Projekte-Dino-Holo/4943f4d4-7c73-4b53-9f6f-3044e8e24468/images/'
def bez(P,t): 
  t=t[:,None];return (1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]
def fit(p,t1,t2,err,out,tief=0):
  n=len(p)
  if n<3 or np.linalg.norm(p[-1]-p[0])<1e-6 and n<4:
    d=np.linalg.norm(p[-1]-p[0])/3; out.append([p[0],p[0]+t1*d,p[-1]+t2*d,p[-1]]);return
  s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];L=s[-1];u=s/L
  for it in range(5):
    b0,b1,b2,b3=(1-u)**3,3*(1-u)**2*u,3*(1-u)*u*u,u**3
    A1,A2=t1*b1[:,None],t2*b2[:,None]
    C=np.array([[np.sum(A1*A1),np.sum(A1*A2)],[np.sum(A1*A2),np.sum(A2*A2)]])
    r=p-(p[0]*(b0+b1)[:,None]+p[-1]*(b2+b3)[:,None])
    X=np.array([np.sum(A1*r),np.sum(A2*r)])
    try:a=np.linalg.solve(C,X)
    except Exception:a=[0,0]
    if a[0]<L*.02 or a[1]<L*.02 or a[0]>L*1.5 or a[1]>L*1.5:a=[L/3,L/3]
    P=np.array([p[0],p[0]+t1*a[0],p[-1]+t2*a[1],p[-1]])
    q=bez(P,u);e=np.linalg.norm(q-p,axis=1);k=int(e.argmax())
    if e[k]<err: out.append(P);return
    if e[k]>err*5:break
    d1=3*((1-u)**2)[:,None]*(P[1]-P[0])+6*((1-u)*u)[:,None]*(P[2]-P[1])+3*(u*u)[:,None]*(P[3]-P[2])
    d2=6*(1-u)[:,None]*(P[2]-2*P[1]+P[0])+6*u[:,None]*(P[3]-2*P[2]+P[1])
    f=q-p;nn=np.sum(d1*d1,1)+np.sum(f*d2,1);u=np.clip(u-np.sum(f*d1,1)/np.where(abs(nn)<1e-9,1,nn),0,1);u=np.maximum.accumulate(u)
  k=min(max(k,1),n-2);w=max(1,min(6,k,n-1-k));m=p[k-w]-p[k+w];m/=np.linalg.norm(m)+1e-9
  fit(p[:k+1],t1,m,err,out,tief+1);fit(p[k:],-m,t2,err,out,tief+1)
def pfad(c,M,S,err,sig,minp):
  # c: dichte Kontur in Quellpixeln*F
  c=c[:,0].astype(float)
  d=np.linalg.norm(np.diff(np.r_[c,c[:1]],axis=0),axis=1);s=np.r_[0,np.cumsum(d)];n=max(12,int(s[-1]/S))
  t=np.linspace(0,s[-1],n,endpoint=False);cc=np.r_[c,c[:1]];q=np.c_[np.interp(t,s,cc[:,0]),np.interp(t,s,cc[:,1])]
  g=gaussian_filter1d(q,sig,axis=0,mode='wrap')
  k=int(sig*2.2)+1;a=np.roll(g,k,0)-g;b=np.roll(g,-k,0)-g
  w=np.degrees(np.arccos(np.clip(np.sum(a*b,1)/(np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1)+1e-9),-1,1)))
  E=[i for i in range(n) if w[i]<118 and w[i]==min(w[(i+j)%n] for j in range(-k,k+1))]
  # Spitzen: Glättung hat sie abgerundet, darum den am weitesten außen liegenden Rohpunkt nehmen
  for i in E: g[i]=q[i]+(q[i]-g[i])*.5
  if not E:E=[0]
  out=[]
  for x,y in zip(E,E[1:]+[E[0]+n]):
    p=g[[j%n for j in range(x,y+1)]]
    if len(p)<2:continue
    h=min(3,len(p)-1);t1=p[h]-p[0];t2=p[-1-h]-p[-1]
    fit(p,t1/(np.linalg.norm(t1)+1e-9),t2/(np.linalg.norm(t2)+1e-9),err,out)
  f=lambda v:'%g %g'%tuple(np.round(M(v),1))
  return 'M'+f(out[0][0])+''.join('C'+' '.join(f(v) for v in P[1:]) for P in out)+'z'
def tier(g,F,M,innen,err,sig,schw=128,minfl=6):
  G=cv2.resize(g,None,fx=F,fy=F,interpolation=cv2.INTER_CUBIC);G=cv2.GaussianBlur(G,(0,0),F*.33)
  m=(G>schw).astype(np.uint8);h,w=m.shape;yy,xx=np.mgrid[:h,:w]
  m&=innen((xx+.5)/F,(yy+.5)/F).astype(np.uint8)
  C,H=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
  return ''.join(pfad(c,lambda v:M(v/F),1,err*F,sig*F,0) for c in C if cv2.contourArea(c)>minfl*F*F and any(np.hypot(*(np.array(M(v/F))-100))<78 for v in c[::4,0].astype(float)))
T={}
a=cv2.imread(I+'27.webp');gr=a[:,:,2] # Rot: Ring (türkis) fällt weg, Beige bleibt
Y=[119,320,518,715,910];X=[184.5,928.5]
N=[['mammut','smilodon'],['megalodon','pteranodon'],['trex','triceratops'],['stegosaurus','brachiosaurus'],['plesiosaurus','spinosaurus']]
for y in range(5):
  for x in range(2):
    cx,cy=X[x],Y[y];g=gr[int(cy)-95:int(cy)+95,int(cx)-100:int(cx)+100]
    ox,oy=int(cx)-100,int(cy)-95
    # Ring außen: 93 breit, 85.5 hoch → Kreis mit Radius 100
    M=lambda v,ox=ox,oy=oy,cx=cx,cy=cy:((v[0]+ox-cx)/93*100+100,(v[1]+oy-cy)/85.5*100+100)
    innen=lambda u,v:np.hypot((u+ox-cx)/93,(v+oy-cy)/85.5)<.885
    if (y,x)==(1,0):
      g=g.copy();U,Vv=np.meshgrid(np.arange(200),np.arange(190));X2,Y2=M((U,Vv));g[(X2>40.5)&(X2<46.5)&(Y2>130.5)&(Y2<143)]=0
    T[N[y][x]]=tier(g,8,M,innen,.16,.42)
b=cv2.imread(I+'24.webp')[:,:,2]
# Ring: Mitte 627/572, außen 494/478
M=lambda v:((v[0]-627)/494*100+100,(v[1]-572)/478*100+100)
T['dino']=tier(b,2,M,lambda u,v:np.hypot((u-627)/494,(v-572)/478)<.88,.7,2.2,120,60)
k=lambda x,y,r:f'M{x-r} {y}a{r} {r} 0 1 0 {2*r} 0a{r} {r} 0 1 0 {-2*r} 0z'
T['brachiosaurus']+=k(140,45,1.9);T['plesiosaurus']+=k(143,51.3,1.9)
json.dump(T,open('tiere.json','w'));print({k:len(v) for k,v in T.items()})
h='<body style="margin:0;background:#10142e;display:grid;grid-template-columns:repeat(4,330px)">'+''.join(f'<svg viewBox="0 0 200 200" width="330"><circle cx="100" cy="100" r="95" fill="none" stroke="#2db49b" stroke-width="3"/><path fill="#FFF8EC" fill-rule="evenodd" d="{p}"/></svg>' for p in T.values())
open('t.html','w').write(h)
