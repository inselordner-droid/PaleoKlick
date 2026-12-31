"""Macht aus den großen Weltraumkarten (Solar System Scope, CC BY 4.0) kleine Bilder für die App.
/opt/anaconda3/bin/python3 tools/werkstatt/weltall/bau.py <ordner mit den Karten>
assets/weltall/koerper.webp  2048×1024: Mond, Sonne | Merkur, Venus, Mars, Jupiter | Saturn, Uranus, Neptun, Saturnring
assets/weltall/milch.webp    Milchstraße ohne Einzelsterne, aufgehellt
assets/weltall/wolken.webp   Wolken der Erde
src/daten/sterne.js          die hellsten Sterne als Punkte, damit sie auf jedem Bildschirm scharf sind"""
import sys, base64, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
Q = sys.argv[1] + '/'
auf = lambda n, m='RGB': Image.open(Q + n).convert(m)
A = Image.new('RGB', (2048, 1024))
def setze(n, x, y, w, h): A.paste(auf(n).resize((w, h), Image.LANCZOS), (x, y))
setze('8k_moon.jpg', 0, 0, 1024, 512)
setze('8k_sun.jpg', 1024, 0, 1024, 512)
for i, n in enumerate(['8k_mercury', '2k_venus_atmosphere', '2k_mars', '2k_jupiter', '2k_saturn', '2k_uranus', '2k_neptune']):
    setze(n + '.jpg', i % 4 * 512, 512 + i // 4 * 256, 512, 256)
# Ring: oben die Farbe, unten die Deckkraft
r = Image.open(Q + '2k_saturn_ring_alpha.png').convert('RGBA').resize((512, 8), Image.LANCZOS)
rgb = r.convert('RGB').resize((512, 128)); a = r.getchannel('A').resize((512, 128))
A.paste(rgb, (1536, 768)); A.paste(Image.merge('RGB', (a, a, a)), (1536, 896))
A.save('assets/weltall/koerper.webp', quality=88, method=6)

auf('8k_earth_clouds.jpg', 'L').resize((2048, 1024), Image.LANCZOS).save('assets/weltall/wolken.webp', quality=80, method=6)

m = np.asarray(auf('8k_stars_milky_way.jpg')).astype(np.float32)
klein = np.asarray(auf('8k_stars_milky_way.jpg').resize((4096, 2048), Image.BOX)).astype(np.float32)
ohne = np.stack([nd.median_filter(klein[..., k], 9, mode='wrap') for k in range(3)], -1)
ohne = np.stack([nd.gaussian_filter(ohne[..., k], 7, mode='wrap') for k in range(3)], -1)[::4, ::4]
ohne = np.clip(ohne - 1.2, 0, None)
print('Milchstraße höchster Wert', ohne.max())
Image.fromarray(np.uint8(np.clip((ohne / ohne.max()) ** 0.6 * 255, 0, 255))).save('assets/weltall/milch.webp', quality=90, method=6)

s = np.asarray(auf('8k_stars.jpg')).astype(np.float32)
l = nd.gaussian_filter(s.max(-1), .8)
gipfel = (l == nd.maximum_filter(l, 7)) & (l > 12)
y, x = np.nonzero(gipfel)
H, W = l.shape
br = np.abs(y / H - .5) * np.pi
# Zu den Polen hin ist die Karte gedehnt: dort nur entsprechend weniger Punkte behalten
rnd = np.random.default_rng(4)
halt = rnd.random(len(x)) < np.clip(np.cos(br) * 1.15, 0, 1)
x, y = x[halt], y[halt]
hell = np.array([s[max(0, b-2):b+3, max(0, a-2):a+3].sum() / 3 for a, b in zip(x, y)])
o = np.argsort(-hell)[:8000]
print('Sterne', len(x), '->', len(o), 'Helligkeit', hell[o[0]], hell[o[-1]])
d = bytearray()
for i in o:
    f = s[max(0, y[i]-2):y[i]+3, max(0, x[i]-2):x[i]+3].reshape(-1, 3).sum(0); f = f / f.max()
    d += np.array([x[i] / W * 65535, y[i] / H * 65535], '<u2').tobytes() + bytes([int(255 * min(1, (hell[i] / hell[o[20]]) ** .5)), *(int(255 * q) for q in f)])
open('src/daten/sterne.js', 'w').write('// Erzeugt von tools/werkstatt/weltall/bau.py: je Stern Länge, Breite (u16), Helligkeit und Farbe (u8), hellste zuerst\nexport const STERNE = \'' + base64.b64encode(bytes(d)).decode() + "';\n")
