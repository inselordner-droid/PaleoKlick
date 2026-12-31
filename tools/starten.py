#!/usr/bin/env python3
"""Startet PaleoKlick auf diesem Computer und fürs Tablet im selben WLAN.
AR braucht https. Dafür wird einmalig ein eigenes Zertifikat erzeugt (liegt in tools/.zertifikat).
Aufruf: python3 tools/starten.py"""
import http.server, io, os, socket, ssl, subprocess, threading, webbrowser, functools
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); Z = os.path.join(W, 'tools', '.zertifikat')
FERN = ''
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.woff2': 'font/woff2'}
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def send_head(self):
        if self.path.split('?')[0] == '/__adresse':  # damit der AR-Knopf am Rechner einen QR-Code fürs Tablet zeigen kann
            t = FERN.encode(); self.send_response(200); self.send_header('Content-Type', 'text/plain'); self.send_header('Content-Length', str(len(t))); self.end_headers(); return io.BytesIO(t)
        if any(t.startswith('.') or t in ('node_modules', 'tools') for t in self.path.split('?')[0].split('/')): self.send_error(404); return None
        return super().send_head()
    def log_message(self, *a): pass
def ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('10.255.255.255', 1)); return s.getsockname()[0]
    except OSError: return '127.0.0.1'
    finally: s.close()
def server(adr, ports, kontext=None):
    for p in ports:
        try: s = http.server.ThreadingHTTPServer((adr, p), functools.partial(H, directory=W)); break
        except OSError: continue
    else: raise SystemExit('Kein freier Anschluss gefunden.')
    if kontext: s.socket = kontext.wrap_socket(s.socket, server_side=True, do_handshake_on_connect=False)
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s.server_address[1]
a = server('127.0.0.1', range(8090, 8110)); print(f'\nAuf diesem Computer:  http://localhost:{a}/')
adresse = ip(); os.makedirs(Z, exist_ok=True); k, c = os.path.join(Z, f'{adresse}.key'), os.path.join(Z, f'{adresse}.pem')
try:
    if not os.path.exists(c): subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '800', '-subj', '/CN=PaleoKlick', '-addext', f'subjectAltName=IP:{adresse}'], check=True, capture_output=True)
    x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain(c, k); b = server('0.0.0.0', range(8443, 8463), x); FERN = f'https://{adresse}:{b}'
    print(f'Auf Tablet oder Handy (gleiches WLAN):  https://{adresse}:{b}/\n  Beim ersten Mal warnt der Browser. Dort „Details“ und „Website öffnen“ wählen, danach die Kamera erlauben.')
except (OSError, subprocess.CalledProcessError) as e: print('https ging nicht:', e)
print('\nBeenden mit Strg + C.\n'); 
if not os.environ.get('OHNE_BROWSER'): webbrowser.open(f'http://localhost:{a}/')
try: threading.Event().wait()
except KeyboardInterrupt: pass
