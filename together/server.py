"""Serves islands to phones and passes moves along. Answers only on this Mac (127.0.0.1); a tunnel gives it a link.
Each couple has its own secret key and its own folder in data/. Nothing is shared between keys.
  python3 server.py add Aarav Meera   make an island and print its path
  python3 server.py list              show all islands
  python3 server.py                   run"""
import json, os, re, secrets, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(HERE); DATA = os.path.join(HERE, 'data')
os.makedirs(DATA, mode=0o700, exist_ok=True)
def islands(): return [k for k in os.listdir(DATA) if re.fullmatch(r'[0-9a-f]{24}', k) and os.path.isfile(os.path.join(DATA, k, 'config.json'))]
if sys.argv[1:2] == ['add']:
    if len(sys.argv) != 4: sys.exit('usage: python3 together/server.py add NAME1 NAME2')
    key = secrets.token_hex(12); os.mkdir(os.path.join(DATA, key), 0o700)
    with open(os.path.join(DATA, key, 'config.json'), 'w') as f: json.dump({'a': {'name': sys.argv[2]}, 'b': {'name': sys.argv[3]}}, f)
    print(f'/{key}/'); sys.exit()
if sys.argv[1:2] == ['list']:
    for k in islands(): c = json.load(open(os.path.join(DATA, k, 'config.json'))); print(f"/{k}/  {c['a']['name']} and {c['b']['name']}")
    sys.exit()
PORT = int(os.environ.get('PORT', 8770))
FILES = {'': (APP, 'index.html', 'text/html; charset=utf-8'), 'link.js': (HERE, 'link.js', 'text/javascript'), **{n: (APP, n, 'text/javascript') for n in ('world.js', 'music.js', 'app.js')}}
lock, people, version = threading.Lock(), {}, {}   # people and version are kept per island key

class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'; timeout = 40
    def log_message(self, *a): pass
    def out(self, body, kind='application/json', code=200, cache='no-store'):
        if not isinstance(body, bytes): body = json.dumps(body).encode()
        self.send_response(code)
        for k, v in (('Content-Type', kind), ('Content-Length', str(len(body))), ('Cache-Control', cache), ('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'no-referrer'), ('X-Robots-Tag', 'noindex')): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)
    def no(self, code=404): self.close_connection = True; self.out({'error': code}, code=code)
    def split(self):  # -> (key, rest) for an island that exists, else (None, None)
        m = re.fullmatch(r'/([0-9a-f]{24})/([A-Za-z0-9_./-]*)', self.path.split('?')[0])
        return (m[1], m[2]) if m and os.path.isfile(os.path.join(DATA, m[1], 'config.json')) else (None, None)
    def do_GET(self):
        key, name = self.split()
        if key is None: return self.no()
        m = re.fullmatch(r'api/photo/([0-9a-f]{32})', name)
        if m:
            p = os.path.join(DATA, key, m[1] + '.jpg')
            return self.out(open(p, 'rb').read(), 'image/jpeg', cache='private, max-age=86400') if os.path.isfile(p) else self.no()
        if name == 'api/config':
            with lock: return self.out({'v': version.get(key, 1), 'cfg': json.load(open(os.path.join(DATA, key, 'config.json')))})
        if name not in FILES: return self.no()
        d, f, kind = FILES[name]; body = open(os.path.join(d, f), 'rb').read()
        if not name:
            body = body.replace(b'<script src="world.js">', b'<script src="link.js"></script><script src="world.js">')
            for n in ('link.js', 'world.js', 'music.js', 'app.js'):  # one request instead of five
                body = body.replace(f'<script src="{n}"></script>'.encode(), b'<script>' + open(os.path.join(FILES[n][0], n), 'rb').read() + b'</script>')
        self.out(body, kind)
    def do_POST(self):
        key, path = self.split(); length = self.headers.get('Content-Length') or ''; n = int(length) if re.fullmatch(r'[0-9]{1,9}', length) else 0
        cap = {'api/sync': 8000, 'api/config': 200000, 'api/photo': 4000000}.get(path) if key else None
        if cap is None: return self.no()
        if not 0 < n <= cap: return self.no(413)
        raw = self.rfile.read(n); folder = os.path.join(DATA, key); cfg = os.path.join(folder, 'config.json')
        if path.endswith('photo'):
            if raw[:3] != b'\xff\xd8\xff': return self.no(415)
            with lock:
                if sum(f.endswith('.jpg') for f in os.listdir(folder)) >= 80: return self.no(413)
                pid = secrets.token_hex(16)
                with open(os.path.join(folder, pid + '.jpg'), 'wb') as f: f.write(raw)
            return self.out({'id': pid})
        try: d = json.loads(raw); assert isinstance(d, dict)
        except Exception: return self.no(400)
        with lock:
            if path.endswith('config'):
                if not all(isinstance(d.get(k), dict) and isinstance(d[k].get('name'), str) for k in 'ab'): return self.no(400)
                with open(cfg + '.new', 'w') as f: json.dump(d, f)
                os.replace(cfg + '.new', cfg); version[key] = version.get(key, 1) + 1; return self.out({'v': version[key]})
            now, pid = time.time(), str(d.get('id'))[:32]
            here = people.setdefault(key, {})
            for k in [k for k, x in here.items() if now - x[0] > 12]: del here[k]
            if pid not in here and len(here) >= 8: return self.no(429)
            here[pid] = (now, d.get('p') if isinstance(d.get('p'), dict) else {})
            self.out({'v': version.get(key, 1), 'peers': [{'id': k, 'p': x[1]} for k, x in here.items() if k != pid]})

print(f'running on http://127.0.0.1:{PORT}, {len(islands())} island(s)', flush=True)
ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
