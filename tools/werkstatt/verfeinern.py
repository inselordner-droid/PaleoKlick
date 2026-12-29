# Verfeinert die Skelette der Rohmodelle: mehr Wirbel in Rumpf, Hals, Schwanz und Rüssel, dazu Zehen, Atem- und Muskelknochen.
# Gewichte werden entlang der gekrümmten Wirbelsäule weich neu verteilt, vorhandene Bewegungen übertragen.
# Aufruf: python3 verfeinern.py <roh> <ziel> [namen…]
import sys,json,struct,glob,os,re,numpy as np
Q,Z,*NAMEN=sys.argv[1:]
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; TY=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
LANG={'mamenchisaurus','apatosaurus','dreadnoughtus'}
def ziel(n,c,alt): # wie viele Knochen je Kette
    if c=='b': return {2:3,3:6}.get(alt,alt) if n not in('tiefseeassel','opabinia') else 6
    if c=='h': return {1:3,2:5,3:7,4:9,5:11}.get(alt,alt) if n not in LANG else 12
    if c=='s': return 16 if n in LANG else {1:3,2:5,3:8,4:10,5:12,6:14}.get(alt,alt)
    if c=='t': return {3:6,4:8}.get(alt,alt)
# Quaternionen xyzw, Felder (...,4)
def qm(a,b): ax,ay,az,aw=np.moveaxis(a,-1,0); bx,by,bz,bw=np.moveaxis(b,-1,0); return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
qi=lambda a:a*np.array([-1,-1,-1,1.])
def sl(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); d=np.abs(d).clip(0,1); o=np.arccos(d); s=np.sin(o); r=np.where(s<1e-4,a*(1-t)+b*t,(np.sin((1-t)*o)*a+np.sin(t*o)*b)/np.where(s<1e-4,1,s)); return r/np.linalg.norm(r,axis=-1,keepdims=True)
def kurve(P,n=400): # Catmull-Rom durch die alten Gelenke; liefert Punkte, Bogenlänge, altes u
    P=np.asarray(P); E=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); X=[];U=[]
    for i in range(len(P)-1):
        t=np.linspace(0,1,n//(len(P)-1),endpoint=False)[:,None]; a,b,c,d=E[i:i+4]; X.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)); U.append(i+t[:,0])
    X=np.vstack(X+[P[-1:]]); U=np.concatenate(U+[[len(P)-1.]]); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]); return X,L/L[-1],U
weich=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lauf(f):
    name=os.path.basename(f)[:-4]; b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=bytearray(b[28+n:]); N=j['nodes']
    def les(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); k=TY[a['type']]; d=np.dtype(CT[a['componentType']]); st=v.get('byteStride',0) or d.itemsize*k
        return np.ndarray((a['count'],k),d,bytes(B[o:o+st*(a['count']-1)+d.itemsize*k]),0,(st,d.itemsize)).copy()
    def neu(x,ct,ty,mm=0):
        while len(B)%4: B.append(0)
        x=np.ascontiguousarray(x.astype(CT[ct])); j['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=x.nbytes)); B.extend(x.tobytes()); a=dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(x),type=ty)
        if mm: a['min']=[float(x.min())]; a['max']=[float(x.max())]
        j['accessors'].append(a); return len(j['accessors'])-1
    # altes Skelett
    pa={}; [pa.__setitem__(c,i) for i,x in enumerate(N) for c in x.get('children',[])]
    alt=[i for i,x in enumerate(N) if x.get('name') and 'mesh' not in x and x['name'] not in(name,'netz')]; nm=lambda i:N[i]['name']; ix={nm(i):i for i in alt}
    def rest(i): t=np.array(N[i].get('translation',[0,0,0.])); return t+(rest(pa[i]) if i in pa and pa[i] in alt else 0)
    R={nm(i):rest(i) for i in alt}; EL={nm(i):(nm(pa[i]) if i in pa and pa[i] in alt else None) for i in alt}; J=[nm(i) for i in j['skins'][0]['joints']]
    ketten={}; 
    for c in 'bhst':
        k=[]; 
        while c+str(len(k)) in R: k.append(c+str(len(k)))
        if k: ketten[c]=k
    alt_n={c:len(k) for c,k in ketten.items()}; neuR={}; neuE={}; par={}; W_={}; H=[] # neue Knochen, Eltern, Kettendaten
    for c,k in ketten.items():
        nxt={'b':'h0' if 'h0' in R else 'kopf','h':'kopf'}.get(c) or k[-1]+'_t'
        if nxt not in R: nxt=k[-1]+'_t'
        P=[R[x] for x in k]+[R[nxt]]; X,L,U=kurve(P); m=ziel(name,c,len(k)); g=np.linspace(0,1,m+1); G=np.stack([np.interp(g,L,X[:,a]) for a in range(3)],1); W_[c]=dict(k=k,X=X,L=L,U=U,m=m,G=G,P=np.array(P))
        for i in range(m): neuR[c+str(i)]=G[i]; neuE[c+str(i)]=c+str(i-1) if i else EL[k[0]]
        neuR[f'{c}{m-1}_t']=P[-1]; neuE[f'{c}{m-1}_t']=f'{c}{m-1}'
    weg=set(sum(ketten.values(),[]))|{k[-1]+'_t' for k in ketten.values()}
    def neuer_elter(e,p): # sitzt an der alten Kette → nächstliegender neuer Knochen
        for c,d in W_.items():
            if e in d['k']:
                if e==d['k'][-1] and (p in('h0','kopf') or p.startswith('t0')): return f"{c}{d['m']-1}"
                if e==d['k'][0]: return e
                q=d['X'][np.argmin(((d['X']-R[p])**2).sum(1)+ (d['U']<d['k'].index(e)-.6)*1e6)]; l=d['L'][np.argmin(((d['X']-q)**2).sum(1))]; return f"{c}{min(d['m']-1,int(l*d['m']))}"
        return e
    for i in alt:
        x=nm(i)
        if x in weg: continue
        neuR[x]=R[x]; neuE[x]=neuer_elter(EL[x],x) if EL[x] else None
    for c in ketten:
        x=ketten[c][0]; neuE[x]=neuer_elter(EL[x],x) if EL[x] else None
    # Zusatzknochen
    extra=[]
    for v,kz in(('hinten','zehH'),('vorn','zehV')):
        for s in 'LR':
            f3=f'{v}{s}3'
            if f3 in R and f3+'_t' in R: neuR[kz+s]=R[f3]*.45+R[f3+'_t']*.55; neuE[kz+s]=f3; neuE[f3+'_t']=kz+s; extra.append((kz+s,f3))
            if f'{v}{s}0' in R: neuR[f'mus{kz[3]}{s}']=R[f'{v}{s}0']; neuE[f'mus{kz[3]}{s}']=neuE[f'{v}{s}0']
    d=W_['b']
    if any(x.startswith('hinten') for x in R): neuR['atem']=d['G'][d['m']//2]; neuE['atem']=f"b{d['m']//2}"
    # Netz: Gewichte neu
    for mesh in j['meshes']:
        if 'primitives' in mesh: # alle Teilnetze gemeinsam, damit an den Nähten nichts aufreißt
            TN=mesh['primitives']; V=np.vstack([les(p['attributes']['POSITION']) for p in TN]).astype('f8'); Jn=np.vstack([les(p['attributes']['JOINTS_0']) for p in TN]).astype(int); Wt=np.vstack([les(p['attributes']['WEIGHTS_0']) for p in TN]).astype('f8'); of=np.cumsum([0]+[j['accessors'][p['attributes']['POSITION']]['count'] for p in TN]); Wt/=Wt.sum(1,keepdims=True).clip(1e-9)
            D={x:np.zeros(len(V)) for x in J}; 
            for a in range(4):
                for q,x in enumerate(J): D[x]+=np.where(Jn[:,a]==q,Wt[:,a],0)
            # Verwachsene Beinpaare trennen: jede Seite gehört nur zu ihrem Bein, verbindende Flächen fallen weg
            for v in('hinten','vorn'):
                if f'{v}L1' not in D: continue
                hx=abs(R[f'{v}L0'][0])
                for q in(1,2,3):
                    l,r_=f'{v}L{q}',f'{v}R{q}'; a=(V[:,0]<-.12*hx)*D[l]; b_=(V[:,0]>.12*hx)*D[r_]; D[l]=D[l]-a+b_; D[r_]=D[r_]+a-b_
                zl=sum(D[f'{v}L{q}'] for q in(1,2,3)); zr=sum(D[f'{v}R{q}'] for q in(1,2,3))
                for i,p in enumerate(TN):
                    t=les(p['indices'])[:,0].astype(int).reshape(-1,3); g=t+of[i]; weg_t=(zl[g].max(1)>.35)&(zr[g].max(1)>.35)
                    if weg_t.any(): print('  getrennt',name,v,int(weg_t.sum())); p['indices']=neu(t[~weg_t].reshape(-1,1),5125,'SCALAR')
            I=np.vstack([les(p['indices'])[:,0].astype(int).reshape(-1,3)+of[i] for i,p in enumerate(TN)]); _,gl=np.unique(np.round(V,5),axis=0,return_inverse=True); gl=gl.ravel(); ng=gl.max()+1; e=np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]); e=gl[e]; e=np.vstack([e,e[:,::-1]]); gr=np.bincount(e[:,0],minlength=ng).clip(1)
            N_={}
            for c,d in W_.items():
                w=sum(D[x] for x in d['k']); 
                if w.max()<=0: continue
                u0=sum(D[x]*(i+.5) for i,x in enumerate(d['k']))/w.clip(1e-6); sel=w>1e-4; u=np.zeros(len(V)); idx=np.where(sel)[0]
                for s in range(0,len(idx),4000):
                    q=idx[s:s+4000]; di=((V[q][:,None]-d['X'][None])**2).sum(2); l2=((d['P'][-1]-d['P'][0])**2).sum(); di=di+l2*.6*np.maximum(0,np.abs(d['U'][None]-u0[q][:,None])-.85)**2; u[q]=d['L'][di.argmin(1)]
                # glätten über Nachbarn, damit keine Falten entstehen
                su=np.bincount(gl,u*sel,ng); sw=np.bincount(gl,sel*1.,ng); U_=su/sw.clip(1e-9); ok=(sw>0)*1.
                for _ in range(10): z=np.bincount(e[:,0],U_[e[:,1]]*ok[e[:,1]],ng); zw=np.bincount(e[:,0],ok[e[:,1]],ng); U_=np.where(zw>0,.45*U_+.55*z/zw.clip(1e-9),U_)
                x=U_[gl]*d['m']-.5; i0=np.round(x); t=x-i0 # quadratischer B-Spline
                for o,g in((-1,.5*(.5-t)**2),(0,.75-t*t),(1,.5*(.5+t)**2)):
                    ii=np.clip(i0+o,0,d['m']-1).astype(int)
                    for q in range(d['m']): N_.setdefault(f'{c}{q}',np.zeros(len(V))); N_[f'{c}{q}']+=np.where(ii==q,g*w,0)
            for x in J:
                if x not in weg: N_[x]=D[x].copy()
            for z,f3 in extra: ax=neuR[z]-R[f3]; l=np.linalg.norm(ax); t=weich(-.28*l,.28*l,((V-neuR[z])@ax)/l); N_[z]=N_[f3]*t; N_[f3]=N_[f3]*(1-t)
            rumpf=sum(N_.setdefault(f'b{q}',np.zeros(len(V))) for q in range(W_['b']['m']))
            for kz,v in(('H','hinten'),('V','vorn')): # Muskelknochen: fängt die Hälfte der Oberschenkel-/Schulterdrehung ab
                for s in 'LR':
                    mu,o=f'mus{kz}{s}',f'{v}{s}0'
                    if mu in neuR: q=np.minimum(rumpf,N_[o])*.9; q=q*1.; N_[mu]=2*q*.55; N_[o]=N_[o]-q*.55; f_=np.where(rumpf>1e-6,1-q*.55/rumpf.clip(1e-6),1); 
                    else: continue
                    for y in range(W_['b']['m']): N_[f'b{y}']=N_[f'b{y}']*f_
                    rumpf=rumpf*f_
            if 'atem' in neuR:
                d=W_['b']; c0=neuR['atem']; l=np.linalg.norm(d['P'][-1]-d['P'][0]); q=np.exp(-(((V[:,2]-c0[2])/(l*.42))**2))*weich(.10*l,-.12*l,V[:,1]-c0[1])*.5 if l>0 else 0; q=q*rumpf
                f_=np.where(rumpf>1e-6,1-q/rumpf.clip(1e-6),1)
                for y in range(d['m']): N_[f'b{y}']=N_[f'b{y}']*f_
                N_['atem']=q
            for i,p in enumerate(TN): p['_N']={x:v[of[i]:of[i+1]] for x,v in N_.items()}
    # neue Knotenliste
    namen=[]; 
    def tief(x): namen.append(x); [tief(y) for y in sorted((y for y in neuE if neuE[y]==x),key=lambda y:(not re.match(r'^[bhst]\d+$|^kopf$',y),y.endswith('_t'),y))]
    tief('b0'); assert len(namen)==len(neuR),(name,set(neuR)-set(namen)); NJ=[x for x in namen if not x.endswith('_t')]; q0=len(NJ); mesh_n=[x for x in N if 'mesh' in x][0]
    NN=[]; id_={x:i for i,x in enumerate(namen)}
    for x in namen: e=neuE[x]; k=dict(name=x,translation=(neuR[x]-(neuR[e] if e else 0)).tolist()); ch=[id_[y] for y in namen if neuE[y]==x]; NN.append({**k,**({'children':ch} if ch else {})})
    NN[0]['extras']=dict(alt=alt_n); NN.append(dict(name='netz',mesh=mesh_n['mesh'],skin=0)); NN.append(dict(name=name,children=[0,len(NN)-1])); 
    M=np.tile(np.eye(4),(q0,1,1)); 
    for i,x in enumerate(NJ): M[i,3,:3]=-neuR[x]
    j['skins']=[dict(joints=[id_[x] for x in NJ],skeleton=0,inverseBindMatrices=neu(M.reshape(q0,16),5126,'MAT4'))]
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            N_=p.pop('_N'); T=np.stack([N_.get(x,0*next(iter(N_.values()))) for x in NJ],1); o=np.argsort(-T,1)[:,:4]; w=np.take_along_axis(T,o,1); w[w<.004]=0; w/=w.sum(1,keepdims=True).clip(1e-9); o[w==0]=0
            p['attributes']['JOINTS_0']=neu(o,5123,'VEC4'); p['attributes']['WEIGHTS_0']=neu(w,5126,'VEC4')
    # Bewegungen: globale Drehungen berechnen, entlang der Ketten weich verteilen, wieder lokal machen
    for an in j.get('animations',[]):
        S_=an['samplers']; ro={}; po=None
        for c in an['channels']:
            s=S_[c['sampler']]; x=N[c['target']['node']]['name']
            if c['target']['path']=='rotation': ro[x]=(les(s['input'])[:,0],les(s['output']).astype('f8'))
            elif c['target']['path']=='translation': po=(s['input'],s['output'],x)
        T=max((v[0] for v in ro.values()),key=len); nT=len(T); Id=np.tile([0,0,0,1.],(nT,1)); G={}
        def hol(x):
            if x not in ro: return Id
            t,v=ro[x]; 
            if len(t)==nT: return v
            i=np.clip(np.searchsorted(t,T)-1,0,max(0,len(t)-2)); i2=np.minimum(i+1,len(t)-1); return sl(v[i],v[i2],((T-t[i])/np.where(t[i2]>t[i],t[i2]-t[i],1)).clip(0,1)[:,None])
        for i in alt: x=nm(i); 
        def glo(x): 
            if x not in G: G[x]=hol(x) if not EL[x] else qm(glo(EL[x]),hol(x))
            return G[x]
        [glo(x) for x in R]; K={}
        for x in namen:
            m=re.match(r'^([bhst])(\d+)$',x)
            if m and m[1] in W_: d=W_[m[1]]; u=np.interp((int(m[2])+.5)/d['m'],d['L'],d['U'])-.5; a=int(np.clip(np.floor(u),0,len(d['k'])-1)); b_=min(a+1,len(d['k'])-1); K[x]=sl(G[d['k'][a]],G[d['k'][b_]],float(np.clip(u-a,0,1)))
            elif x in G: K[x]=G[x]
            elif x.startswith('zeh'): K[x]=K[neuE[x]]
            elif neuE[x]: K[x]=K[neuE[x]]
        if po and po[2]=='b0': pass
        an['samplers']=[]; an['channels']=[]; ti=neu(T,5126,'SCALAR',1)
        for x in NJ:
            if x=='atem' or x.startswith(('mus','zeh')): continue
            v=K[x] if not neuE[x] else qm(qi(K[neuE[x]]),K[x]); 
            if np.abs(v[:,:3]).max()<1e-4: continue
            s=np.sign((v[1:]*v[:-1]).sum(1)); s[s==0]=1; v=v.copy(); v[1:]*=np.cumprod(s)[:,None]; an['samplers'].append(dict(input=ti,output=neu(v,5126,'VEC4'))); an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=id_[x],path='rotation')))
        if po: an['samplers'].append(dict(input=po[0],output=po[1])); an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=0,path='translation')))
    j['nodes']=NN; j['scenes']=[dict(nodes=[len(NN)-1])]; j['scene']=0
    while len(B)%4: B.append(0)
    j['buffers'][0]['byteLength']=len(B); js=json.dumps(j).encode(); js+=b' '*(-len(js)%4); open(f'{Z}/{name}.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(B))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(B),0x4E4942)+bytes(B)); print(name,len(J),'→',len(NJ),'Knochen')
if __name__=='__main__':
    from multiprocessing import Pool
    F=[f for f in sorted(glob.glob(Q+'/*.glb')) if not NAMEN or os.path.basename(f)[:-4] in NAMEN]
    with Pool(5) as p: p.map(lauf,F,1)
