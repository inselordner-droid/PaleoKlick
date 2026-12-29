# Baut den gemeinsamen Blatt-Atlas und die Rinde. Aufruf: python3 blattatlas.py <ordner mit entpackten Quellen> <ziel>
import sys,glob,numpy as np; from PIL import Image,ImageFilter
Q,Z=sys.argv[1:]; g=lambda p:glob.glob(Q+'/'+p)[0]; C=512
A=np.zeros((2048,2048,4),'f')
def lade(p,box=None,dreh=0,kipp=False,maske=None):
    m=Image.open(g(p)).convert('RGBA')
    if maske: m.putalpha(Image.open(g(maske)).convert('L').resize(m.size))
    if box: w,h=m.size; m=m.crop((int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h)))
    if dreh: m=m.rotate(dreh,expand=True)
    if kipp: m=m.transpose(Image.FLIP_TOP_BOTTOM)
    b=m.split()[3].point(lambda v:255 if v>90 else 0).getbbox(); return m.crop(b) if b else m
def setz(z,s,m,ziel=None,w=C,xo=0,satt=1.0):
    q=np.asarray(m.convert('RGBA').resize((w-8,C-8),Image.LANCZOS),'f')/255; r=q[...,:3]; a=q[...,3]
    mit=(r*a[...,None]).sum((0,1))/max(a.sum(),1); 
    if ziel is not None: # Helligkeit und Farbstich angleichen, Zeichnung behalten
        f=np.array(ziel)/np.maximum(mit,.02); r=np.clip(r*(.25+.75*f),0,1); mit=np.array(ziel)
    k=np.clip(a*2.2,0,1)[...,None]; r=r*k+mit*(1-k); y,x=z*C+4,s*C+xo+4
    A[y-4:y+C-4,x-4:x+w-4,:3]=mit; A[y:y+C-8,x:x+w-8,:3]=r; A[y:y+C-8,x:x+w-8,3]=a
G=(.36,.45,.19); D=(.31,.41,.19); H=(.41,.48,.21)
setz(0,0,lade('tex/farn1_0.png',kipp=True),G); setz(0,1,lade('tex/farn2_0.png',kipp=True),G); setz(0,2,lade('tex/farn3_0.png',kipp=True),D); setz(0,3,lade('tex/palme1_0.png',kipp=True),D)
setz(1,0,lade('tex/thuja0004.png'),D); setz(1,1,lade('tex/thuja0005.png'),G); setz(1,2,lade('tex/thuja0007.png'),D)
setz(1,3,lade('tex/tanne1_1.png',(.2,.42,1,1),dreh=90),(.29,.39,.20))
setz(2,0,lade('tex/fern02.png',(.31,0,.49,.76)),G,w=256); setz(2,0,lade('tex/fern02.png',(.72,.07,.86,.82)),H,w=256,xo=256)
setz(2,1,lade('wald/textures/Branch_COLOR0000_25.png',kipp=True),D); setz(2,2,lade('wald/textures/Branch_COLOR0000_34.png',kipp=True),H)
setz(2,3,lade('tex/banane_0.png',kipp=True),(.28,.42,.12))
setz(3,0,lade('ground_cover*/textures/Foliage_DeadGrass_baseColor.png',kipp=True),(.62,.53,.30)); setz(3,1,lade('ground_cover*/textures/Material_3_Mat_baseColor.png',(.5,0,1,1),kipp=True),(.36,.42,.17))
setz(3,2,lade('tex/farn2_0.png',kipp=True),(.36,.25,.13)); setz(3,3,lade('moss_01*/textures/moss_01_diff_1k.jpg',(.0,.6,1,.98),maske='moss_01*/textures/moss_01_alpha_1k.png'),(.30,.38,.12))
Image.fromarray((A*255).astype('u1')).save(Z+'/blatt.png')
r=Image.open(g('wald/textures/Bark012_1K-JPG_ColorV2_1.jpeg')).convert('RGB').resize((512,512),Image.LANCZOS); q=np.asarray(r,'f')/255; q=q/q.mean((0,1))*np.array([.47,.39,.31]); Image.fromarray((np.clip(q,0,1)*255).astype('u1')).save(Z+'/rinde.png')
Image.open(g('wald/textures/Bark012_1K-JPG_NormalGL_0.jpeg')).convert('RGB').resize((512,512),Image.LANCZOS).save(Z+'/rinde_n.png')
v=Image.new('RGB',(2048,2048),(120,140,170)); m=Image.open(Z+'/blatt.png'); v.paste(m,(0,0),m); v.resize((1024,1024)).save(Z+'/vorschau.jpg')
