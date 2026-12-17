// Operation Perfect Shelf (issue #147): shared integrity rules for the baseline, the approval ledger
// and their regression test (tools/perfect-shelf-integrity-test.mjs). Pure functions where possible.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { censusMutators, norm } from './runtime-census.mjs';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Files whose content decides which cover each identity displays. The review queue records their
// combined hash; the ledger refuses approvals when the repository no longer matches that hash,
// because the queue (and the fingerprints in it) may then describe artwork that is no longer shown.
// Text is hashed with normalized line endings so Windows and CI checkouts agree.
export const COVER_INPUT_FILES = ['index.html', 'census-finalize.js', 'data0.txt', 'data1.txt', 'data2.txt', 'data3a.txt', 'data3b.txt',
  'covers-manifest.js', 'cover-overrides.js', 'cover-art-v080.js', 'cover-title-overrides.js', 'cover-product-inherit.js',
  'cover-pricecharting-retail.js', 'cover-launchbox-retail.js', 'cover-perfect-shelf.js', 'cover-quality-v001.js', 'maint-menu-v001.js',
  'audit-out/cover-runtime-qa.json', 'audit-out/cover-manual-qa.json', 'covers/ps4-synthetic/manifest.json'];
export function coverInputsHash(repo = process.cwd()) {
  const files = [...new Set([...COVER_INPUT_FILES, ...censusMutators(repo)])].sort();
  const h = crypto.createHash('sha256');
  for (const f of files) {
    const p = path.join(repo, f);
    h.update(`${f}\0`);
    h.update(fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : '<missing>');
    h.update('\0');
  }
  return h.digest('hex');
}

// What the app's coverFor() returns, emulated from the same files in browser load order:
// cover-title-overrides.js defines SHELFCHECK_TITLE_COVERS; maint-menu-v001.js then loads the product
// inherit, PriceCharting, LaunchBox and owner-approved Perfect Shelf layers (async=false, in that order), each spreading its title map
// over SHELFCHECK_TITLE_COVERS, so later layers win. coverFor = title map || cover-art-v080 inline map ||
// pinned GameEye retail (by id) || manifest+overrides (by id). The LaunchBox per-ID map is NOT used at
// runtime; tools/cover-source-audit.mjs does use it, which is the NINJA GAIDEN discrepancy.
export function runtimeCoverResolver(repo = process.cwd(), gameye = {}) {
  const evalFile = (f, seed = {}) => {
    const p = path.join(repo, f);
    if (!fs.existsSync(p)) return {};
    const c = { window: { ...seed }, console: { log() {}, warn() {}, error() {} } };
    vm.createContext(c); vm.runInContext(fs.readFileSync(p, 'utf8'), c, { filename: f });
    return c.window;
  };
  const manifest = evalFile('covers-manifest.js');
  const covers = evalFile('cover-overrides.js', { SHELFCHECK_COVERS: manifest.SHELFCHECK_COVERS || {}, SHELFCHECK_PRODUCT_COVERS: manifest.SHELFCHECK_PRODUCT_COVERS || {} }).SHELFCHECK_COVERS || {};
  const titleMap = {
    ...(evalFile('cover-title-overrides.js').SHELFCHECK_TITLE_COVERS || {}),
    ...(evalFile('cover-product-inherit.js').SHELFCHECK_PRODUCT_INHERIT_COVERS || {}),
    ...(evalFile('cover-pricecharting-retail.js').SHELFCHECK_PRICECHARTING_COVERS || {}),
    ...(evalFile('cover-launchbox-retail.js').SHELFCHECK_LAUNCHBOX_TITLES || {}),
    ...(evalFile('cover-perfect-shelf.js').SHELFCHECK_PERFECT_SHELF_COVERS || {}),
  };
  const src = fs.readFileSync(path.join(repo, 'cover-art-v080.js'), 'utf8');
  const inline = JSON.parse(`{${(src.match(/const titleCovers=\{([\s\S]*?)\n\s*\};/) || [, ''])[1]}}`);
  return (x) => titleMap[norm(x.title)] || inline[norm(x.title)] || gameye[x.id] || covers[x.id] || null;
}

// Accounting against the complete finalized census, not just the rows the audit happened to emit.
export function accountCensus({ includedIds, rowIds, units, buckets, ledgerEntries = [], approvalById = new Map() }) {
  const inc = new Set(includedIds), rowSet = new Set(rowIds);
  const seen = new Map();
  for (const u of units) for (const x of u.identities) seen.set(x.id, (seen.get(x.id) || 0) + 1);
  const ledgerIds = ledgerEntries.map((e) => e.id);
  const a = {
    includedIdentities: inc.size,
    auditRows: rowSet.size,
    includedMissingFromAudit: [...inc].filter((id) => !rowSet.has(id)),
    auditRowsNotIncluded: [...rowSet].filter((id) => !inc.has(id)),
    identitiesInUnits: [...seen.values()].reduce((s, n) => s + n, 0),
    includedMissingFromUnits: [...inc].filter((id) => !seen.has(id)),
    unitIdentitiesNotIncluded: [...seen.keys()].filter((id) => !inc.has(id)),
    identitiesInSeveralUnits: [...seen].filter(([, n]) => n > 1).map(([id]) => id),
    unitsWithUnknownBucket: units.filter((u) => !buckets.includes(u.bucket)).length,
    ledgerEntries: ledgerIds.length,
    ledgerEntriesMatchedToCurrentArt: ledgerIds.filter((id) => ['APPROVED', 'TWEAK_PENDING', 'REPLACE_PENDING', 'DEFERRED'].includes(approvalById.get(id))).length,
    ledgerEntriesChangedSinceDecision: ledgerIds.filter((id) => approvalById.get(id) === 'CHANGED_SINCE_DECISION'),
    ledgerEntriesNotIncluded: ledgerIds.filter((id) => !inc.has(id)),
  };
  a.ok = !a.includedMissingFromAudit.length && !a.auditRowsNotIncluded.length && a.identitiesInUnits === inc.size
    && !a.includedMissingFromUnits.length && !a.unitIdentitiesNotIncluded.length && !a.identitiesInSeveralUnits.length && !a.unitsWithUnknownBucket
    && a.ledgerEntriesMatchedToCurrentArt + a.ledgerEntriesChangedSinceDecision.length + a.ledgerEntriesNotIncluded.length === a.ledgerEntries;
  return a;
}

// Rules every decision must pass before it reaches the ledger. `current` is the identity's entry in the
// fresh queue ({url, sha256, bucket, unit}); `fetched` is {sha256} or {error} from re-fetching the
// identity's current URL at apply time (APPROVE only). Returns null when acceptable, else the reason.
// Owner decision vocabulary (issue #147). REPLACE is the pre-split value: it is kept as the owner recorded it
// and resolved per identity to TWEAK_CURRENT or REPLACE_SOURCE by audit-out/perfect-shelf/recovery/replace-classification.json.
export const DECISIONS = ['APPROVE', 'TWEAK_CURRENT', 'REPLACE_SOURCE', 'DEFER', 'REPLACE'];
export const DECISION_STATE = { APPROVE: 'APPROVED', TWEAK_CURRENT: 'TWEAK_PENDING', REPLACE_SOURCE: 'REPLACE_PENDING', REPLACE: 'REPLACE_PENDING', DEFER: 'DEFERRED' };

export function decisionProblem(decision, current, fetched) {
  if (!current) return 'not an INCLUDED identity in the current baseline';
  if (current.bucket === 'quarantined') return `quarantined: ${current.quarantine || 'audit and app disagree on the displayed image'}`;
  const sameArt = decision.sha256 ? current.sha256 === decision.sha256 : current.url === decision.url;
  if (!sameArt) return 'stale: identity no longer displays the reviewed image';
  if (decision.decision === 'TWEAK_CURRENT' && !(current.url && current.sha256 && decision.sha256)) return 'TWEAK_CURRENT needs a fingerprinted current image to clean up';
  if (decision.decision !== 'APPROVE') return null;
  if (!current.url) return 'nothing to approve (no real cover)';
  if (!decision.sha256 || !current.sha256) return 'APPROVE requires a fingerprinted image (sha256)';
  if (decision.browserLoaded === false) return 'APPROVE requires the image to have loaded in the review browser';
  if (!fetched || fetched.error) return `APPROVE could not re-verify the image: ${fetched?.error || 'not fetched'}`;
  if (fetched.sha256 !== decision.sha256) return 'stale: the image URL now serves different bytes than were reviewed';
  return null;
}

// `expect` (optional) is the sha256 the owner reviewed. When a remote URL serves other bytes, wait `retryDelayMs`
// and fetch once more before reporting them: CDN image optimisers (Cloudflare Polish on now.estarland.com) serve the
// origin bytes on a cold edge MISS and the approved, re-optimised bytes ~2 s later (issue #147, 2026-12-17).
// Callers still compare the returned sha256 exactly; the retry only gives the CDN time to settle.
export async function fetchFingerprint(url, repo = process.cwd(), { expect = null, retryDelayMs = 3000 } = {}) {
  const once = async () => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'ShelfCheck-ArtAudit/1.8' }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) return { error: `HTTP ${res.status}` };
      return { sha256: sha256(Buffer.from(await res.arrayBuffer())) };
    } catch (e) { return { error: String(e.message || e).slice(0, 160) }; }
  };
  if (!/^https?:\/\//.test(url)) {
    try { return { sha256: sha256(fs.readFileSync(path.join(repo, url.split('?')[0]))) }; }
    catch (e) { return { error: String(e.message || e).slice(0, 160) }; }
  }
  const first = await once();
  if (!expect || first.error || first.sha256 === expect) return first;
  await new Promise((r) => setTimeout(r, retryDelayMs));
  const second = await once();
  return second.error ? first : second;
}
