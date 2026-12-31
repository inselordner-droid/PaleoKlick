# Erzeugt alle Pflanzen aus einem gemeinsamen Blatt-Atlas. Farbe = Schatten/Tönung, zweite Textur-Koordinate = Wind (Stärke, Phase)
# Aufruf: python3 pflanzen.py <texturordner> <ziel>
import sys,json,struct,math,random,numpy as np
T,Z=sys.argv[1:]; pi=math.pi; V=lambda *a:np.array(a,'f8'); norm=lambda v:v/max(np.linalg.norm(v),1e-9); O=V(0,1,0)
ZE=dict(farnA=(0,0),farnB=(0,1),farnC=(0,2),palme=(0,3),thA=(1,0),thB=(1,1),thC=(1,2),tanne=(1,3),laub=(2,1),laub2=(2,2),banane=(2,3),gras=(3,0),segge=(3,1),welk=(3,2),moos=(3,3))
def zelle(n):
    if n=='schmalA': return (0,.5,.125,.25-.003)
    if n=='schmalB': return (.125,.5,.25,.75-.0)
    r,s=ZE[n]; return (s/4+.003,r/4+.003,s/4+.247,r/4+.247)
def zellen(n):
    if n in('schmalA','schmalB'): x=0 if n=='schmalA' else .125; return (x+.003,.503,x+.122,.747)
    return zelle(n)
class Pflanze:
    def __init__(s,seed): s.t={'rinde':[[],[],[],[],[],[]],'blatt':[[],[],[],[],[],[]]}; s.r=random.Random(seed); s.kern=None
    def u(s,a,b): return s.r.uniform(a,b)
    def add(s,m,P,N,U,C,W,I):
        t=s.t[m]; k=sum(len(x) for x in t[0]); 
        for l,x in zip(t[:5],(P,N,U,C,W)): l.append(np.asarray(x,'f8'))
        t[5].append(np.asarray(I)+k)
    def rohr(s,pts,rad,seg=9,farbe=(1,1,1),wind=(0,0),phase=0,uvl=1.2,rippe=0,wurzel=0):
        pts=[np.asarray(p,'f8') for p in pts]; n=len(pts); P=[];N=[];U=[];C=[];W=[];I=[]; L=0; a=norm(np.cross(norm(pts[1]-pts[0]),V(.31,.2,.93)))
        um=max(1,round(2*pi*max(rad)/uvl))
        for i in range(n):
            t=norm(pts[min(i+1,n-1)]-pts[max(i-1,0)]); a=norm(a-t*a.dot(t)); b=np.cross(t,a)
            if i: L+=np.linalg.norm(pts[i]-pts[i-1])
            q=i/(n-1)
            for j in range(seg+1):
                w=j/seg*2*pi; d=a*math.cos(w)+b*math.sin(w); r=rad[i]*(1+rippe*math.sin(w*5+1.3)*max(0,1-q*4 if wurzel else 1)+(.5*max(0,1-q*9)**2*(1+.6*math.sin(w*5+1.3)) if wurzel else 0))
                P.append(pts[i]+d*r); N.append(d); U.append((j/seg*um,L/uvl)); k=.62+.38*min(1,L/ (rad[0]*5+.01)) if wurzel else 1; C.append([c*k for c in farbe]); W.append((wind[0]+(wind[1]-wind[0])*q*q,phase))
                if i<n-1 and j<seg: x=i*(seg+1)+j; I+= [x,x+1,x+seg+1,x+1,x+seg+2,x+seg+1]
        s.add('rinde',P,N,U,C,W,I)
    def wedel(s,o,az,el,l,b,zelle,sinken=.9,falte=.25,rolle=0,seg=6,farbe=(1,1,1),wind0=0,wind=1,dunkel=.55,hoch=.55,stiel=0,m='blatt'):
        u0,v0,u1,v1=zellen(zelle); P=[];N=[];U=[];C=[];W=[];I=[]; p=np.asarray(o,'f8').copy(); ph=s.r.random(); se=V(math.cos(az+pi/2),0,math.sin(az+pi/2))
        for i in range(seg+1):
            q=i/seg; e=el-sinken*q**1.35; d=V(math.cos(az)*math.cos(e),math.sin(e),math.sin(az)*math.cos(e)); 
            if i: p=p+d*l/seg
            nn=norm(np.cross(d,se)); nn=nn if nn[1]>-.2 else -nn; si=se*math.cos(rolle)+nn*math.sin(rolle); no=norm(np.cross(si,d)); no=no if no.dot(nn)>0 else -no
            for j,x in enumerate((-1,0,1)):
                P.append(p+si*x*b/2-no*abs(x)*falte*b/2*(1 if falte>0 else -1)*(1)); base=norm(no+si*x*.35)
                if s.kern is not None: base=norm(norm(P[-1]-s.kern)*.8+base*.35+O*.25)
                N.append(norm(base*(1-hoch)+O*hoch)); U.append((u0+(u1-u0)*(x+1)/2,v1-(v1-v0)*q)); k=dunkel+(1-dunkel)*min(1,q*1.25); C.append([c*k for c in farbe]); W.append((min(1,wind0+wind*q*q),ph))
            if i<seg:
                for j in(0,1): x=i*3+j; I+=[x,x+1,x+3,x+1,x+4,x+3]
        s.add(m,P,N,U,C,W,I)
    def speichern(s,name):
        buf=bytearray(); bv=[]; acc=[]; pr=[]; mats=[]
        def ac(a,ct,ty,mm=False):
            while len(buf)%4: buf.append(0)
            bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes)); buf.extend(a.tobytes()); d=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
            if mm: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
            acc.append(d); return len(acc)-1
        tri=0; lo=1e9; hi=-1e9
        for m,t in s.t.items():
            if not t[0]: continue
            P,N,U,C,W=[np.concatenate(x).astype('<f4') for x in t[:5]]; I=np.concatenate(t[5]).astype('<u4'); tri+=len(I)//3; lo=min(lo,P[:,1].min()); hi=max(hi,P[:,1].max())
            C4=np.concatenate([np.clip(C,0,1),np.ones((len(C),1),'<f4')],1).astype('<f4')
            mats.append(dict(name=m,doubleSided=m=='blatt',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.85)))
            pr.append(dict(attributes=dict(POSITION=ac(P,5126,'VEC3',True),NORMAL=ac(N,5126,'VEC3'),TEXCOORD_0=ac(U,5126,'VEC2'),TEXCOORD_1=ac(np.clip(W,0,1).astype('<f4'),5126,'VEC2'),COLOR_0=ac(C4,5126,'VEC4')),indices=ac(I,5125,'SCALAR'),material=len(mats)-1))
        g=dict(asset=dict(version='2.0',generator='PaleoKlick Pflanzen'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name=name,mesh=0)],meshes=[dict(primitives=pr)],materials=mats,accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(buf))])
        while len(buf)%4: buf.append(0)
        g['buffers'][0]['byteLength']=len(buf); js=json.dumps(g).encode(); js+=b' '*(-len(js)%4)
        open(f'{Z}/{name}.glb','wb').write(struct.pack('<III',0x46546C67,2,20+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x4E4942)+bytes(buf)); print(name,tri,'Dreiecke',round(lo,2),round(hi,2))
GO=2.39996
def krumm(p,h,n,sch): # leicht krummer Stamm
    a,b=p.u(0,6.28),p.u(0,6.28); return [V(math.cos(a)*sch*h*(i/(n-1))**2+math.cos(b+i*.9)*h*.004*i,h*i/(n-1),math.sin(a)*sch*h*(i/(n-1))**2+math.sin(b+i*.9)*h*.004*i) for i in range(n)]
def ton(p,a=.1): k=1-p.u(0,a); return (k*(1-p.u(0,.08)),k,k*(1-p.u(0,.1)))
def farn(name,seed,n,l,b,z,el=(.5,1.25),sink=1.35):
    p=Pflanze(seed)
    for i in range(n): q=i/n; e=el[1]+(el[0]-el[1])*q+p.u(-.1,.1); L=l*p.u(.75,1.1)*(.72+.28*q); p.wedel(V(0,0,0)+V(math.cos(i*GO),0,math.sin(i*GO))*.02*l,i*GO+p.u(-.2,.2),e,L,b*L,z,sinken=sink*p.u(.8,1.2),falte=.22,rolle=p.u(-.18,.18),farbe=ton(p),wind=.9,dunkel=.42)
    for i in range(max(2,n//5)): p.wedel(V(0,.01,0),p.u(0,6.28),.25,l*.75,b*l*.7,'welk',sinken=.45,farbe=ton(p,.3),wind=.2)
    p.speichern(name)
def baumfarn(name,seed,h,n,l):
    p=Pflanze(seed); S=krumm(p,h,9,.05); r=.05+.022*h; p.rohr(S,[r*(1.5-.6*i/8+(.18 if i%2 else 0)) for i in range(9)],9,(.62,.52,.45),(0,.12),uvl=.5,wurzel=1); K=S[-1]
    for i in range(n): q=i/n; L=l*p.u(.85,1.1); p.wedel(K+V(math.cos(i*GO),0,math.sin(i*GO))*r*.6-O*q*.12,i*GO,1.2-1.0*q+p.u(-.1,.1),L,L*.44,'farnB' if i%3 else 'farnA',sinken=1.15*p.u(.85,1.2),falte=.2,rolle=p.u(-.15,.15),seg=7,farbe=ton(p),wind0=.12,wind=.75,dunkel=.45)
    for i in range(n//2): L=l*p.u(.6,.85); p.wedel(K-O*.12,i*GO+1,-.55+p.u(-.2,.2),L,L*.34,'welk',sinken=.95,falte=.3,farbe=ton(p,.35),wind0=.1,wind=.4,seg=5)
    p.speichern(name)
def palmfarn(name,seed,h,n,l):
    p=Pflanze(seed); p.rohr([V(0,-.05,0),V(0,h*.5,0),V(.02,h,0),V(.02,h+.06,0)],[.15,.14,.13,.05],12,(1,.88,.72),(0,0),uvl=.35,rippe=.08)
    for i in range(n): q=i/n; L=l*p.u(.85,1.1); p.wedel(V(math.cos(i*GO)*.07,h,math.sin(i*GO)*.07),i*GO,1.3-1.25*q,L,L*.27,'palme' if i%2 else 'schmalA',sinken=.75,falte=-.35,rolle=p.u(-.1,.1),farbe=ton(p),wind=.4,dunkel=.5)
    p.speichern(name)
def palme(name,seed,h,n,l):
    p=Pflanze(seed); S=krumm(p,h,11,.09); p.rohr(S,[.17*(1-.35*i/10)*(1.05 if i%2 else 1) for i in range(11)],9,(.95,.9,.82),(0,.2),uvl=.55,wurzel=1); K=S[-1]
    for i in range(n): q=i/n; L=l*p.u(.85,1.1); p.wedel(K,i*GO,1.25-1.55*q,L,L*.42,'palme',sinken=1.25,falte=.45,rolle=p.u(-.3,.3),seg=7,farbe=ton(p),wind0=.2,wind=.8,dunkel=.5)
    for i in range(6): p.wedel(K,i*GO*1.7,-.7,l*.7,l*.25,'welk',sinken=.8,falte=.4,wind0=.2,wind=.4,farbe=(.9,.85,.7))
    p.speichern(name)
def zweigast(p,o,az,el,l,r,zl,g,n,sink,farbe=(1,1,1),w0=.2,rf=(.8,.75,.7),haeng=.35,cb=.9):
    pts=[np.asarray(o,'f8')]; m=5
    for i in range(1,m): q=i/(m-1); e=el-sink*q; pts.append(pts[-1]+V(math.cos(az)*math.cos(e),math.sin(e),math.sin(az)*math.cos(e))*l/(m-1))
    p.rohr(pts,[r*(1-.8*i/(m-1)) for i in range(m)],5,rf,(w0,w0+.25),p.r.random(),uvl=.8)
    for k in range(n):
        q=.28+.72*(k+1)/n; f=q*(m-1); i=min(int(f),m-2); q0=pts[i]+(pts[i+1]-pts[i])*(f-i); s=1 if k%2 else -1; sp=(1-(k+1)/n); a=az+s*(.25+.75*sp)*p.u(.7,1.2); G=g*p.u(.8,1.2)*(.75+.35*sp)
        p.wedel(q0,a,el-sink*q+p.u(-.15,.25),G,G*cb,zl if not isinstance(zl,tuple) else p.r.choice(zl),sinken=haeng*p.u(.6,1.5),falte=.12,rolle=p.u(-.5,.5),seg=3,farbe=[c*x for c,x in zip(farbe,ton(p,.2))],wind0=w0+.1*q,wind=.35,dunkel=.62,hoch=.15)
def nadelbaum(name,seed,h,frei,zl,breit,lagen,g,kar=1,farbe=(1,1,1),el0=.35,sink=.5,r=.028,schirm=False,cb=.9,haeng=.35):
    p=Pflanze(seed); S=krumm(p,h,12,.015); R=[h*r*(1-(i/11)**1.1*.93) for i in range(12)]; p.rohr(S,R,12,(.95,.85,.78),(0,.16),uvl=1.3,wurzel=1); p.kern=V(S[8][0],h*(.62 if not schirm else .7),S[8][2]); pos=lambda y:np.array([np.interp(y,[s[1] for s in S],[s[a] for s in S]) for a in range(3)])
    n=0
    for k in range(lagen):
        q=(k+.5)/lagen; y=h*(frei+(1-frei)*q*.97); 
        if schirm: L=breit*h*(.55+.45*math.sin(pi*min(1,q*.8+.25)))*p.u(.85,1.1); e=el0+.5*q; sk=-.45
        else: L=breit*h*(1-q)**.8*(.5+.5*min(1,q*5+.35))*p.u(.75,1.15)+.25*g; e=el0+.6*q; sk=sink
        for j in range(3 if not schirm else 4): n+=1; zweigast(p,pos(y+p.u(-.3,.3)*h/lagen),n*GO+p.u(-.3,.3),e+p.u(-.12,.12),L,max(.02,h*r*.2*(1-q*.7)),zl,g*(1-.45*q),kar,sk,farbe,.1+.15*q,cb=cb,haeng=haeng)
    for i in range(5): p.wedel(S[-1]-O*g*.35,i*1.26,1.25,g*.7,g*.5,zl if not isinstance(zl,tuple) else zl[0],sinken=.3,seg=3,wind0=.3,wind=.3,hoch=.2)
    p.speichern(name)
def laubbaum(name,seed,h,zl,breit,g,schirm,farbe=(1,1,1),r=.03,frei=.3,rf=(.95,.88,.8)):
    p=Pflanze(seed); k=h*frei; S=krumm(p,k,5,.06); p.rohr(S,[h*r*(1-.3*i/4) for i in range(5)],11,rf,(0,.05),uvl=1.1,wurzel=1); p.kern=V(S[-1][0],h*.6,S[-1][2]); n=6
    for i in range(n+1):
        az=i*2*pi/n+p.u(-.3,.3); el=1.35 if i==n else (p.u(.55,.8) if schirm else p.u(.75,1.05)); l=h*(1-frei)*(.72 if i<n else .8)*p.u(.85,1.1); a=S[-1]-O*k*.12*p.r.random(); pts=[a]
        for q in range(1,5): e=el-(.35 if schirm else .05)*q/4; pts.append(pts[-1]+V(math.cos(az)*math.cos(e),math.sin(e),math.sin(az)*math.cos(e))*l/4+V(p.u(-1,1),p.u(-.5,.5),p.u(-1,1))*l*.03)
        p.rohr(pts,[h*r*.55*(1-.75*q/4) for q in range(5)],7,rf,(.05,.22),p.r.random(),uvl=.9)
        for j in range(7): f=1.3+2.7*j/6; q=min(int(f),3); o=pts[q]+(pts[q+1]-pts[q])*(f-q); zweigast(p,o,az+j*GO,p.u(.1,.75) if not schirm else p.u(-.05,.35),breit*h*p.u(.16,.26),h*r*.12,zl,g,4,.35,farbe,.18,rf,cb=1,haeng=.5)
    p.speichern(name)
def strauch(name,seed,h,zl,n,farbe=(1,1,1)):
    p=Pflanze(seed); p.kern=V(0,h*.25,0)
    for i in range(n): az=i*GO; e=p.u(.45,1.35); zweigast(p,V(math.cos(az)*.05,0,math.sin(az)*.05),az,e,h*p.u(.65,.95),.014*h,zl,h*.5,4,.4,farbe,.05,cb=.95)
    p.speichern(name)
def schachtelhalm(name,seed,h,n,baum=False):
    p=Pflanze(seed)
    for q in range(n):
        H=h*p.u(.65,1.1); x,z=(0,0) if n==1 else (p.u(-1,1)*h*.28,p.u(-1,1)*h*.28); a=p.u(0,6.28); m=9 if baum else 7; S=[V(x+math.cos(a)*H*.08*(i/m)**2,H*i/m,z+math.sin(a)*H*.08*(i/m)**2) for i in range(m+1)]; r=H*(.017 if baum else .009); gr=(.55,.72,.38) if not baum else (.72,.78,.5)
        pts=[];rad=[]
        for i,s in enumerate(S): 
            k=1-.75*i/m; 
            if i: pts.append(s-O*H*.006); rad.append(r*k); pts.append(s); rad.append(r*k*1.35)
            pts.append(s+O*H*.006); rad.append(r*k)
        p.rohr(pts,rad,8 if baum else 5,gr,(0,.5),p.r.random(),uvl=.4 if baum else .1,rippe=.05)
        for i in range(2 if baum else 1,m+1):
            k=1-(i-1)/m; c=11 if baum else 9
            for j in range(c): L=H*(.24 if baum else .3)*(.35+.75*k); p.wedel(S[i],j*2*pi/c+i*.4,.8 if not baum else .55,L,L*(.3 if baum else .42),'schmalB' if baum else 'segge',sinken=.55,falte=.1,seg=3,farbe=(.8,1,.8),wind0=.15+.3*i/m,wind=.3,dunkel=.7)
    p.speichern(name)
def schuppenbaum(name,seed,h):
    p=Pflanze(seed); S=krumm(p,h*.72,9,.02); r=h*.026; p.rohr(S,[r*(1-.45*i/8) for i in range(9)],12,(.72,.74,.62),(0,.1),uvl=.6,rippe=.04,wurzel=1); p.kern=V(0,h*.8,0)
    def gabel(o,az,el,l,rr,t):
        d=V(math.cos(az)*math.cos(el),math.sin(el),math.sin(az)*math.cos(el)); e=o+d*l; p.rohr([o,o+d*l*.5+O*.02*l,e],[rr,rr*.85,rr*.7],7,(.62,.7,.5),(.1,.25),p.r.random(),uvl=.5)
        for i in range(8 if t else 26): q=p.u(.3,1) if t else p.u(.05,1); L=h*.055*p.u(.8,1.3); p.wedel(o+d*l*q,i*GO,el*.3+p.u(-.2,.5),L*2.6,L*1.5,'segge',sinken=.9,falte=.1,seg=3,farbe=ton(p,.25),wind0=.25,wind=.4,hoch=.2)
        if t: gabel(e,az+p.u(.5,.9),el-p.u(.0,.25),l*.72,rr*.68,t-1); gabel(e,az-p.u(.5,.9),el-p.u(-.1,.2),l*.72,rr*.68,t-1)
    for i in range(3): gabel(S[-1],i*2.1+p.u(-.3,.3),p.u(.8,1.1),h*.11,r*.5,3)
    p.speichern(name)
def banane(name,seed,h,n):
    p=Pflanze(seed); p.rohr([V(0,0,0),V(.03,h*.25,0),V(.02,h*.5,.02)],[.13,.1,.06],9,(.8,.9,.5),(0,.1),uvl=.8)
    for i in range(n): L=h*p.u(.55,.75); p.wedel(V(.02,h*(.42+.08*i/n),.02),i*GO,1.35-.8*i/n,L,L*.36,'banane',sinken=1.3,falte=.3,rolle=p.u(-.3,.3),seg=7,farbe=ton(p),wind0=.1,wind=.8,dunkel=.6)
    p.speichern(name)
def bueschel(name,seed,n,h,b,z,el,streu,farbe=(1,1,1),sink=.4,wind=.9):
    p=Pflanze(seed)
    for i in range(n): L=h*p.u(.7,1.15); a=i*GO; p.wedel(V(math.cos(a),0,math.sin(a))*streu*math.sqrt(i/n),a+p.u(-.5,.5),p.u(*el),L,L*b,z,sinken=sink*p.u(.6,1.4),falte=.15,rolle=p.u(-.3,.3),seg=3,farbe=[c*x for c,x in zip(farbe,ton(p,.25))],wind=wind,dunkel=.4,hoch=.75)
    p.speichern(name)
farn('farn1',3,13,.85,.5,'farnA'); farn('farn2',5,15,.65,.46,'farnB'); farn('farn3',8,12,.75,.55,'farnC',(.35,1.1)); farn('farnklein',11,9,.3,.5,'farnB')
baumfarn('baumfarn',21,4.6,18,2.5); baumfarn('baumfarn2',22,2.3,15,1.9); palmfarn('palmfarn',31,.55,26,1.15); palmfarn('palmfarn2',32,1.7,30,1.35); palme('palme',41,8.5,20,2.9)
nadelbaum('mammutbaum',51,27,.3,('thA','thC'),.2,23,4.1,4,el0=.05,sink=.55,r=.03); nadelbaum('araukarie',52,21,.55,'tanne',.27,10,3.3,5,el0=.1,r=.022,schirm=True,cb=.75,haeng=-.2); nadelbaum('jungbaum',53,6,.04,('thA','thB'),.26,16,1.6,3,el0=.35,sink=.4,r=.02); nadelbaum('tanne',54,15,.08,'tanne',.22,24,2.7,4,(1,1,1),el0=.05,sink=.35,r=.018,cb=.7)
laubbaum('laubbaum',61,11,'laub',1.05,2.5,False); laubbaum('schirmbaum',62,8,'laub2',1.15,1.9,True,(1,.95,.8),r=.026,frei=.42)
strauch('strauch',71,1.5,'laub',16); strauch('strauch2',72,1.1,('laub2','thB'),15); schachtelhalm('schachtelhalm',81,.8,7); schachtelhalm('kalamit',82,8,1,True); schuppenbaum('schuppenbaum',91,24); banane('banane',95,3,9)
bueschel('gras1',101,12,.42,.9,'gras',(.9,1.5),.12); bueschel('gras2',102,16,.7,.55,'segge',(1.0,1.5),.1); bueschel('moos',103,16,.09,1.8,'moos',(.7,1.5),.16,wind=.15); bueschel('streu',104,9,.45,.45,'welk',(-.02,.12),.5,sink=.12,wind=.05)
def buendel(name,seed): # Futter: abgerissene Wedel und Zweige, unten zusammengefasst, liegt am Boden
    p=Pflanze(seed); n=11
    for i in range(n):
        z=['farnB','thB','farnA','laub','thA','farnC'][i%6]; a=(i/(n-1)-.5)*1.9+p.u(-.1,.1); e=.12+.5*(1-abs(i/(n-1)-.5)*2)*p.u(.6,1.2); L=p.u(.85,1.15); o=V(-.42+p.u(-.03,.03),.05+.035*(i%4),p.u(-.05,.05))
        d=V(math.cos(a)*math.cos(e),math.sin(e),math.sin(a)*math.cos(e)); p.rohr([o-d*.16,o,o+d*.22],[.013,.011,.007],5,(.75,.95,.55),(0,.1),uvl=.2); p.wedel(o+d*.12,a,e,L,L*(.5 if z!='farnB' else .42),z,sinken=.75*p.u(.7,1.3),falte=.14,rolle=p.u(-.5,.5),seg=6,farbe=ton(p),wind=.35,dunkel=.6)
    p.speichern(name)
buendel('futterbund',120)
# --- Landschaften nach Vorbildern (31.12.2026): dichte Kronen, Kiefer, Birke, Buche, Riesenbaum, Blüten, Röhricht, Seerosen ---
def krone(p,mitte,rx,ry,n,g,zl,farbe=(1,1,1),w0=.18): # Laubballen: Blattkarten auf und in einer Hülle, Normalen nach außen
    p.kern=mitte-O*ry*.35
    for i in range(n):
        y=1-2*(i+.5)/n; q=math.sqrt(max(0,1-y*y)); a=i*GO+p.u(-.3,.3); f=p.u(.62,1.02); d=V(math.cos(a)*q,y,math.sin(a)*q); o=mitte+V(d[0]*rx,d[1]*ry,d[2]*rx)*f; G=g*p.u(.75,1.25)
        p.wedel(o-d*G*.45,a+p.u(-.5,.5),math.asin(max(-1,min(1,y)))*.7+p.u(-.1,.5),G,G,zl if not isinstance(zl,tuple) else p.r.choice(zl),sinken=.55*p.u(.6,1.4),falte=.16,rolle=p.u(-.7,.7),seg=2,farbe=[c*x*(.62+.38*max(0,f*.5+y*.5)) for c,x in zip(farbe,ton(p,.18))],wind0=w0,wind=.35,dunkel=.72,hoch=.15)
def ballenbaum(name,seed,h,frei,breit,ballen,n,g,zl,r=.028,rf=(.95,.88,.8),farbe=(1,1,1),krummheit=.05,mat='rinde',hochform=1):
    p=Pflanze(seed); k=h*frei; S=krumm(p,h*.86,9,krummheit); p.rohr(S,[h*r*(1-.8*i/8) for i in range(9)],10,rf,(0,.12),uvl=1.1,wurzel=1); pos=lambda y:np.array([np.interp(y,[s[1] for s in S],[s[a] for s in S]) for a in range(3)])
    B=[]
    for i in range(ballen):
        q=(i+.5)/ballen; a=i*GO+p.u(-.4,.4); y=k+(h-k)*(.12+.8*q); R=breit*h*(math.sin(pi*min(1,.22+q*.74))**.8)*p.u(.5,.85); rx=breit*h*p.u(.42,.6)*(1-.25*q); o=pos(min(y,h*.85))+V(math.cos(a)*R,y-min(y,h*.85),math.sin(a)*R); B.append((o,rx,rx*.72*hochform))
        u=pos(max(k*.8,y-R*.75)); p.rohr([u,(u+o)/2+O*R*.06,o],[h*r*.34*(1-q*.6),h*r*.22*(1-q*.6),h*r*.08],5,rf,(.05,.22),p.r.random(),uvl=.9)
    for o,rx,ry in B: krone(p,o,rx,ry,n,g,zl,farbe)
    if mat!='rinde': p.t[mat]=p.t.pop('rinde')
    p.speichern(name)
ballenbaum('kronbaum',201,9,.16,.36,8,30,1.75,'laub')
ballenbaum('kugelbusch',202,2.6,.02,.5,5,22,.85,('laub','laub2'),r=.02,farbe=(1,1,.86))
ballenbaum('buche',203,21,.36,.33,11,34,3.0,'laub',r=.032,rf=(.86,.9,.84),farbe=(1,1,.82))
ballenbaum('birke',204,16,.34,.17,9,24,1.7,'laub2',r=.012,rf=(1,1,1),farbe=(1,1,.8),krummheit=.03,mat='birke',hochform=1.25)
ballenbaum('regenbaum',205,16,.5,.42,9,30,2.7,('laub','laub2'),r=.03,krummheit=.12,farbe=(.92,1,.9),hochform=.6)
nadelbaum('kiefer',206,25,.32,'tanne',.15,21,2.9,4,el0=.12,sink=.4,r=.016,cb=.85); nadelbaum('fichte',207,13,.05,'tanne',.2,20,2.0,4,(.86,.95,1),el0=-.02,sink=.3,r=.016,cb=.9)
nadelbaum('araukarie2',208,30,.62,'tanne',.2,9,4.2,6,el0=.02,r=.02,schirm=True,cb=.85,haeng=-.15)
def bluete(name,seed,h,n):
    p=Pflanze(seed); p.kern=V(0,h*.2,0)
    for i in range(n): az=i*GO; e=p.u(.6,1.35); zweigast(p,V(0,0,0),az,e,h*p.u(.6,.9),.012*h,'laub',h*.42,4,.35,(1,1,.9),.05,cb=.95)
    p.speichern(name)
bluete('bluetenbusch',209,1.3,13)
def roehricht(name,seed,h,n):
    p=Pflanze(seed)
    for i in range(n): a=i*GO; q=math.sqrt(i/n); L=h*p.u(.6,1.12); p.wedel(V(math.cos(a),0,math.sin(a))*.45*q,a+p.u(-.6,.6),1.52-.3*q+p.u(-.1,.08),L,L*.2,'gras' if i%3 else 'segge',sinken=.3*p.u(.4,1.8),falte=.1,rolle=p.u(-.4,.4),seg=4,farbe=ton(p,.3),wind=.9,dunkel=.35,hoch=.6)
    p.speichern(name)
roehricht('roehricht',210,1.7,22)
bueschel('kraut',211,14,.5,.42,'banane',(.75,1.45),.1,(.9,1,.7),sink=.7)
