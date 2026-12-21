// Builds the campaign target list: INCLUDED identities with a confirmed physical release outside North America, no
// confirmed North American release, and no edition-specific English evidence yet. Writes targets.json.
import fs from 'node:fs';
const A = JSON.parse(fs.readFileSync('regional/availability-v001.json', 'utf8'));
const R = JSON.parse(fs.readFileSync('limited-print/registry-v001.json', 'utf8')).identities;
const lp = new Map(Object.values(R).map((x) => [x.id, x]));
const out = [];
for (const r of Object.values(A.identities)) {
  if (r.josh !== 'INCLUDED') continue;
  const conf = (k) => r.regions[k]?.status === 'confirmed';
  if (['US', 'NA', 'CA'].some(conf)) continue;
  const regions = ['EU', 'JP', 'ASIA', 'OTHER'].filter(conf); if (!regions.length) continue;
  const engYes = regions.some((k) => r.regions[k].english === 'yes');
  const eds = (lp.get(r.id)?.editions || []).map((e) => ({ publisher: e.publisher, title: e.title, edition: e.edition, region: e.region, english: e.english, languagesStated: e.languagesStated ?? null, source: e.source || null }));
  out.push({ id: r.id, title: r.title, regions, englishAlready: engYes, priority: regions.includes('EU') || regions.includes('JP') ? 1 : 2, limitedPrintEditions: eds });
}
fs.writeFileSync('research/regional-english-2026-12-21/targets.json', JSON.stringify({ generated: '2026-12-21', rule: 'No confirmed US/NA/CA physical release; confirmed elsewhere. English needs edition-specific evidence.', count: out.length, needEnglish: out.filter((x) => !x.englishAlready).length, targets: out }, null, 1));
console.log(out.length, 'targets', out.filter((x) => !x.englishAlready).length, 'need English', out.filter((x) => !x.englishAlready && x.limitedPrintEditions.some((e) => e.english === 'yes')).length, 'with publisher-stated English edition');
