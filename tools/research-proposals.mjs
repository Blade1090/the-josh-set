#!/usr/bin/env node
// Phase D: turn ACCEPTED research findings into a proposed change set for regional/availability-v001.json.
// Proposals only: this script never edits the availability layer. Josh approves before anything is applied.
//   node tools/research-proposals.mjs
import fs from 'node:fs';
const DIR = 'research/regional-english-2026-12-21';
const J = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);
const A = J('regional/availability-v001.json').identities;
const byId = new Map(Object.values(A).map((r) => [r.id, r]));
const props = [];
const add = (p) => { const r = byId.get(+p.id); if (!r) return; props.push({ id: r.id, title: r.title, ...p, id: r.id, current: r.regions[p.region] ? { status: r.regions[p.region].status, english: r.regions[p.region].english ?? null } : null }); };
// Which confirmed region an English statement belongs to.
function regionFor(id, edition = '') {
  const r = byId.get(+id); const conf = Object.keys(r.regions).filter((k) => r.regions[k].status === 'confirmed');
  if (/asia|PCAS|PLAS|chinese|korean|繁體|中文|hong kong|singapore|taiwan/i.test(edition) && conf.includes('ASIA')) return 'ASIA';
  if (/PLJM|PCJS|PLJS|PCJM|japan|パッケージ|通常版|\bJP\b/i.test(edition) && conf.includes('JP')) return 'JP';
  if (conf.includes('EU') && !/japan|\bJP\b|asia/i.test(edition)) return 'EU';
  return conf.length === 1 ? conf[0] : null;
}
// Phase A: publisher product pages (re-fetched by our own script, so already verified).
for (const f of J(`${DIR}/english-phase-a.json`)?.findings || []) {
  if (f.decision !== 'english_yes') continue;
  const region = regionFor(f.id, f.edition) || 'EU';
  add({ id: f.id, phase: 'A', change: 'english', region, to: 'yes', basis: `Publisher product page for the physical edition lists English (${f.edition})`, evidence: [{ url: f.url, quote: f.quote }] });
}
// Phase B: regional queue (agent research, quote re-fetched).
for (const n of [1, 2]) for (const r of J(`${DIR}/queue-verified-${n}.json`)?.rows || []) {
  if (r.verification !== 'ACCEPTED') continue;
  const ev = r.checks.filter((c) => c.verified).map((c) => ({ url: c.url, quote: c.quote }));
  if (r.result === 'confirmed') add({ id: r.id, phase: 'B', change: 'corroborate', region: r.region, to: 'confirmed', basis: `Independent evidence of the physical edition: ${r.edition}`, evidence: ev });
  else if (r.result === 'standalone_found') add({ id: r.id, phase: 'B', change: 'standalone', region: r.region, to: 'confirmed', basis: `Standalone physical edition exists: ${r.edition}`, evidence: ev });
  else if (r.result === 'standalone_not_found') add({ id: r.id, phase: 'B', change: 'note-bundle-only', region: r.region, to: 'confirmed (bundle/edition only)', basis: r.notes, evidence: ev });
  else if (r.result === 'contradicted') add({ id: r.id, phase: 'B', change: 'contradicted', region: r.region, to: 'review', basis: r.notes, evidence: ev });
  if (r.english === 'yes' && ['JP', 'ASIA', 'EU'].includes(r.region)) add({ id: r.id, phase: 'B', change: 'english', region: r.region, to: 'yes', basis: `Edition-specific language statement: ${r.edition}`, evidence: ev });
}
// Phase C: English research (agent research, quote re-fetched).
for (const p of ['eu1', 'eu2', 'eu3', 'eu4', 'jp1', 'jp2', 'r2-euA', 'r2-euB', 'r2-jp', 'r3-eu', 'r3-boutique', 'r3-jp', 'r4-eu', 'r4-boutique', 'r4-jp']) for (const r of J(`${DIR}/english-verified-${p}.json`)?.rows || []) {
  if (r.verification !== 'ACCEPTED' || !/english_(yes|no)/.test(r.result)) continue;
  const region = regionFor(r.id, r.edition || ''); if (!region) continue;
  add({ id: r.id, phase: 'C', change: 'english', region, to: r.result === 'english_yes' ? 'yes' : 'no (this edition)', basis: `${r.sourceType || 'source'} statement for ${r.edition}`, evidence: r.checks.filter((c) => c.verified).map((c) => ({ url: c.url, quote: c.quote })) });
}
const sum = props.reduce((a, p) => { const k = `${p.change}:${p.to}`; a[k] = (a[k] || 0) + 1; return a; }, {});
const engIds = new Set(props.filter((p) => p.change === 'english' && p.to === 'yes').map((p) => p.id));
fs.writeFileSync(`${DIR}/proposed-changes.json`, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), status: 'PROPOSED: not applied; needs Josh approval', target: 'regional/availability-v001.json', summary: sum, englishYesIdentities: engIds.size, proposals: props }, null, 1));
console.log(JSON.stringify(sum), 'english-yes identities', engIds.size);
