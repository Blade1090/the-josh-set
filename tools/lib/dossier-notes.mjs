// Read-only loader for dossier override records, keyed by normalized title, last writer wins in index.html order
// (the same precedence dossier-apply.js uses). Returns the object-literal fields (t, s, w, c, r, b, p, f). The
// batch-23 array-literal rows [title, genre, why, caveat, verdict] are returned as { t, g, w, c, r }.
// Used by offline tools (limited-print registry, discovery tags); the app keeps its own loader.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export function loadDossierNotes(repo, norm) {
  const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const files = [...html.matchAll(/src="(dossier-overrides[^"?]*\.js)/g)].map((m) => m[1]);
  const byTitle = new Map();
  for (const f of files) {
    const src = fs.readFileSync(path.join(repo, f), 'utf8');
    const names = [...src.matchAll(/^const (DOSSIER_OVERRIDES[A-Z0-9_]*)\s*=/gm)].map((m) => m[1]);
    if (!names.length) continue;
    const ctx = { window: {}, console: { log() {}, info() {}, warn() {} } }; vm.createContext(ctx);
    try { vm.runInContext(`${src}\n;globalThis.__out = { ${names.map((n) => `${n}: typeof ${n} === 'undefined' ? null : ${n}`).join(', ')} };`, ctx, { timeout: 5000 }); }
    catch { continue; }   // a file that needs app globals is skipped: its rows stay unread, not guessed
    for (const v of Object.values(ctx.__out || {})) {
      if (!v) continue;
      const rows = Array.isArray(v) ? v : Object.entries(v).map(([k, d]) => (d && typeof d === 'object' ? { t: d.t || k, ...d } : null));
      for (const d of rows) {
        if (!d) continue;
        const rec = Array.isArray(d) ? { t: d[0], g: d[1], w: d[2], c: d[3], r: d[4] } : d;
        if (!rec.t) continue;
        byTitle.set(norm(rec.t), { ...(byTitle.get(norm(rec.t)) || {}), ...rec, file: f });
      }
    }
  }
  return byTitle;
}
