import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
f=TTFont('font/package/files/sora-latin-wght-normal.woff2');f=instantiateVariableFont(f,{'wght':650});gs=f.getGlyphSet();cm=f.getBestCmap()
print(f['head'].unitsPerEm,f['OS/2'].sCapHeight,'ff' in str(f.keys()))
cap=f['OS/2'].sCapHeight;sc=77/cap;x=228;grund=134;o={}
for w in ('Paleo','Klick'):
  p=SVGPathPen(gs,ntos=lambda v:'%g'%round(v,1))
  for c in w:
    g=cm[ord(c)];gs[g].draw(TransformPen(p,(sc,0,0,-sc,x,grund)))
    if w=='Paleo' and c=='o':
      b=BoundsPen(gs);gs[g].draw(b);o['punkt']=[round(x+sc*(b.bounds[0]+b.bounds[2])/2,1),round(grund-sc*(b.bounds[1]+b.bounds[3])/2,1)]
    x+=gs[g].width*sc-1.2
  o[w]=p.getCommands();o[w+'_x']=round(x,1)
json.dump(o,open('wort.json','w'));print({k:(v if not isinstance(v,str) else len(v)) for k,v in o.items()})
