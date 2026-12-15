"""Operation Perfect Shelf (issue #147): local review server for tools/cover-candidate-gallery.html.

Serves the repository root on http://127.0.0.1:8124 (like `python -m http.server 8124`) and adds one endpoint
so review progress also lives on disk, not only in the browser:

  GET /__review-progress/<batch>   the saved progress for that batch ({} if none yet)
  PUT /__review-progress/<batch>   replace it (the gallery sends its whole store after every change)

Files: audit-out/perfect-shelf/work/review-progress/<batch>.json, plus the previous save as <batch>.prev.json.
They hold the owner's in-progress gallery decisions only. Nothing here records an approval or touches
production artwork: approvals are still exported from the gallery and recorded with
tools/perfect-shelf-recovery-accept.mjs.

Run: python tools/perfect-shelf-review-server.py [port]   (tools/open-cover-review.cmd starts it)
"""
import http.server
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DIR = os.path.join(ROOT, 'audit-out', 'perfect-shelf', 'work', 'review-progress')
BATCH = re.compile(r'^/__review-progress/((?:tweak|replace|rectify)-\d{3})$')
MAX = 20 * 1024 * 1024


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def _batch(self):
        m = BATCH.match(self.path.split('?')[0])
        return m and m.group(1)

    def _send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        b = self._batch()
        if not b:
            return super().do_GET()
        f = os.path.join(DIR, b + '.json')
        try:
            with open(f, encoding='utf-8') as fh:
                return self._send(200, json.load(fh))
        except FileNotFoundError:
            return self._send(200, {})
        except (OSError, ValueError) as e:
            return self._send(500, {'error': str(e)})

    def do_PUT(self):
        b = self._batch()
        if not b:
            return self._send(404, {'error': 'not found'})
        n = int(self.headers.get('Content-Length') or 0)
        if not 0 < n <= MAX:
            return self._send(413, {'error': 'bad size'})
        try:
            body = json.loads(self.rfile.read(n))
            if not isinstance(body, dict) or not isinstance(body.get('decisions'), dict):
                raise ValueError('expected {decisions:{...}}')
        except ValueError as e:
            return self._send(400, {'error': str(e)})
        os.makedirs(DIR, exist_ok=True)
        f = os.path.join(DIR, b + '.json')
        tmp = f + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump(body, fh, indent=1)
            fh.flush()
            os.fsync(fh.fileno())
        if os.path.exists(f):
            os.replace(f, os.path.join(DIR, b + '.prev.json'))
        os.replace(tmp, f)
        return self._send(200, {'saved': b, 'decisions': len(body['decisions'])})

    def log_message(self, fmt, *args):
        if '__review-progress' in (args[0] if args else '') or (args and str(args[1])[:1] in '45'):
            super().log_message(fmt, *args)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8124
    print(f'Perfect Shelf review server: http://localhost:{port}/  (progress saved in {DIR})', flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
