// Save a standalone cover-art review gallery for a batch handoff.
//
// Renders tools/cover-review-gallery.html (which asks the app's own cover policy what it displays)
// in headless Chrome (or Edge) with a throwaway profile, then writes the finished DOM as one HTML file
// that opens by double-click: images link to their original URLs, click opens full size.
//
// Usage (static server running: python -m http.server 8123 from the repo root):
//   node tools/cover-review-gallery-snapshot.mjs <out.html> "<title>" "<Section A>=3208-3215" "<Section B>=12,40"
// Env: SHELFCHECK_URL (default http://localhost:8123), BROWSER (path to chrome/msedge; headless Edge can exit early on Windows when Edge is already running).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [out, title, ...sections] = process.argv.slice(2);
if (!out || !title || !sections.length) { console.error('usage: <out.html> "<title>" "<Section>=<ids>" ...'); process.exit(2); }
const base = process.env.SHELFCHECK_URL || 'http://localhost:8123';
const hash = new URLSearchParams([['title', title], ...sections.map((s) => { const i = s.lastIndexOf('='); return [s.slice(0, i), s.slice(i + 1)]; })]).toString();
const url = `${base}/tools/cover-review-gallery.html#${hash}`;
const candidates = [process.env.BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) { console.error('No Edge/Chrome found; set BROWSER.'); process.exit(2); }

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfcheck-gallery-')); // isolated profile: never touches real app state
try {
  const dom = execFileSync(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-first-run',
    '--virtual-time-budget=180000', '--dump-dom', url], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 300000 });
  if (!/data-ready="1"/.test(dom)) { console.error('Gallery did not finish rendering; nothing written.'); process.exit(1); }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, '<!DOCTYPE html>\n' + dom);
  const shown = (dom.match(/<figure><a class="art" href="http/g) || []).length, missing = (dom.match(/<tr><td>\d/g) || []).length;
  console.log(JSON.stringify({ out, shown, missing }));
} finally {
  fs.rmSync(profile, { recursive: true, force: true });
}
