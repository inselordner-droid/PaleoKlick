# Schneidet das PaleoKlick-Zeichen (Steinring, Mammut, Farn) frei: python3 emblem.py <logo.png> <ziel.webp>
import sys; from PIL import Image; import numpy as np; from scipy import ndimage as N
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)[0:1450,1030:2560].copy(); rgb,al=a[...,:3],a[...,3]
H,W=al.shape; yy,xx=np.mgrid[:H,:W]; sat=rgb.max(-1)-rgb.min(-1); hell=rgb.min(-1)
gruen=(rgb[...,1]>rgb[...,0]+12)&(rgb[...,1]>rgb[...,2]+20)
leer=al<128; rand=N.distance_transform_edt(~leer)
hellw=(hell>(np.where(yy>1180,205,188)))&(sat<30)&((yy>1180)|(rand<20))
l,n=N.label(hellw|leer); mitleer=np.unique(l[leer]); weiss=(hellw&(np.isin(l,mitleer)|(yy>1180)))|((xx>1000)&(yy>870)&(hell>150)&(sat<38)&~gruen)
kern=(~leer)&~weiss; l,n=N.label(kern); gr=N.sum(kern,l,range(1,n+1)); m=np.zeros_like(kern)
for i,g in enumerate(gr):
    if g<400: continue
    k=l==i+1; f=rgb[k].mean(0)
    if g>400 and (k&(yy<1180)).any() or gruen[k].mean()>.5: m|=k
farn=(xx>1000)&(yy>870)
loch=N.binary_fill_holes(m)&~m; ll,nn=N.label(loch)
for i in range(1,nn+1):
    if (ll==i).sum()<900 and not (farn&(ll==i)).any(): m|=ll==i
m=np.where(farn,N.binary_erosion(m,iterations=1),N.binary_erosion(m,iterations=2)); A=N.gaussian_filter(m.astype(float),1.1)*255
i=N.distance_transform_edt(~N.binary_erosion(m,iterations=2),return_distances=False,return_indices=True); rgb=rgb[i[0],i[1]]
im=Image.fromarray(np.dstack([rgb,A]).clip(0,255).astype('u1')).resize((765,725),Image.LANCZOS); im.save(sys.argv[2],quality=88,method=6)
