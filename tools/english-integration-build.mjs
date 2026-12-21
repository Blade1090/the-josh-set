#!/usr/bin/env node
// Builds the integration file regional/research-results-english-2026-12-21-verified.json (schema
// shelfcheck.regional.verified-research.v1, consumed by tools/regional-availability-build.mjs) from the research
// campaign. Only proposals whose evidence PASSED the independent second check (reverify.json) are emitted, and only on
// regions that are ALREADY confirmed: this file adds English statements and corroborating evidence, never a new region,
// never membership. English "no" findings are not emitted (the builder has no negative English state).
//   node tools/english-integration-build.mjs <repo-root-to-write-into>
import fs from 'node:fs';
import path from 'node:path';
const DIR = 'research/regional-english-2026-12-21';
const ROOT = process.argv[2] || '.';
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'regional/availability-v001.json'), 'utf8'));
const byId = new Map(Object.values(A.identities).map((r) => [r.id, r]));
const props = JSON.parse(fs.readFileSync(`${DIR}/proposed-changes.json`, 'utf8')).proposals;
const rv = JSON.parse(fs.readFileSync(`${DIR}/reverify.json`, 'utf8')).results;
const pass = new Map(rv.filter((r) => r.verdict === 'PASS').map((r) => [`${r.id}|${r.change}|${r.region}`, r]));
const MARKET = { EU: 'PAL', JP: 'Japan', ASIA: 'Asia', OTHER: 'Other' };
const findings = [], skipped = [];
const seen = new Set();
for (const p of props) {
  if (!['english', 'corroborate', 'standalone'].includes(p.change) || (p.change === 'english' && p.to !== 'yes')) continue;
  const key = `${p.id}|${p.change}|${p.region}`; if (seen.has(key)) continue; seen.add(key);
  const r = pass.get(key), rec = byId.get(p.id);
  if (!r) { skipped.push({ id: p.id, title: p.title, change: p.change, region: p.region, why: 'did not pass the independent second check' }); continue; }
  if (!rec || rec.josh !== 'INCLUDED') { skipped.push({ id: p.id, title: p.title, change: p.change, why: 'not INCLUDED' }); continue; }
  if (rec.regions[p.region]?.status !== 'confirmed') { skipped.push({ id: p.id, title: p.title, change: p.change, region: p.region, why: 'region not already confirmed (would create a new region)' }); continue; }
  const ok = r.checks.filter((c) => c.pass);
  findings.push({ n: `${p.id}.english2026-12-21.${findings.filter((f) => f.id === p.id).length + 1}`, queue: p.phase === 'B' ? 'regional-audit-98' : 'english-campaign-460', id: p.id, title: rec.title, package: null, decision: 'accepted', region: p.region, market: MARKET[p.region], english: p.change === 'english' ? 'yes' : 'unknown', identifiers: null,
    proposed: { result_code: p.change === 'english' ? 'english_stated' : p.change === 'standalone' ? 'standalone_edition' : 'intl_confirmed', region: p.region, english: p.change === 'english' ? 'yes' : 'unknown', certainty: 'verified_twice', product: p.basis },
    url: ok[0].url, corroborating: ok.slice(1).map((c) => c.url), reason: `${p.basis}. Quote: "${ok[0].quote}". Re-fetched twice (2026-12-21): quote on page, PS4 product on page${p.change === 'english' ? ', English named in the language statement' : ''}.` });
}
const counts = { findings: findings.length, accepted: findings.length, englishYes: findings.filter((f) => f.english === 'yes').length, corroborating: findings.filter((f) => f.english !== 'yes').length, skipped: skipped.length };
const doc = { schema: 'shelfcheck.regional.verified-research.v1', name: 'English + regional verification campaign 2026-12-21', verifiedAt: '2026-12-21', censusBuild: A.censusBuild, intake: `${DIR}/ (research branch research/regional-english-2026-12-21)`, method: 'Phase A publisher product pages and Phase B/C researched sources; every quote re-fetched by tools/research-quote-verify.mjs, then independently re-fetched by tools/english-findings-reverify.mjs (quote on page, PS4 product on page, English named). Only regions already confirmed receive evidence; no PAL/region inference.', counts, findings };
fs.writeFileSync(path.join(ROOT, 'regional/research-results-english-2026-12-21-verified.json'), JSON.stringify(doc, null, 1) + '\n');
fs.writeFileSync(`${DIR}/integration-skipped.json`, JSON.stringify(skipped, null, 1));
console.log(JSON.stringify(counts));
