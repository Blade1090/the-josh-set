// Operation Game Discovery: derived genre / mechanic tags and curator verdict tiers for INCLUDED identities.
//
//   node tools/discovery-tags-build.mjs
//
// Tags are DERIVED, not researched: each one comes from a fixed keyword rule (below) applied to the identity's own
// dossier text (summary, why, caveat, verdict and, for batch 23, its genre phrase). Every rule is listed in the output
// so a tag can be traced to the words that produced it. Owner overrides in discovery/tag-overrides.json (add/remove per
// id) win over rules. Nothing here changes census membership, ownership, prices, dossiers, HLTB or artwork.
//
// Writes discovery/tags-v001.json (full, with the matched words) and discovery-data-v001.js (compact app layer).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
import { loadDossierNotes } from './lib/dossier-notes.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const census = await loadRuntimeCensus({ repo: REPO });
const notes = loadDossierNotes(REPO, norm);

// [tag, kind, regex]. kind 'genre' or 'mechanic'. Word-boundary patterns over lower-cased dossier text.
export const RULES = [
  ['platformer', 'genre', /\bplatform(?:er|ing|ers)\b|\bjump(?:ing)? puzzles?\b/],
  ['metroidvania', 'genre', /\bmetroidvania|\bmetroid-?like\b|\bcastlevania-style\b/],
  ['roguelike', 'genre', /\brogue-?(?:like|lite)s?\b|\bpermadeath\b|\bprocedurally generated runs?\b/],
  ['rpg', 'genre', /\brpgs?\b|\brole-?playing\b/],
  ['jrpg', 'genre', /\bjrpgs?\b|\bjapanese rpg\b/],
  ['action-rpg', 'genre', /\baction[- ]rpgs?\b|\barpg\b/],
  ['soulslike', 'genre', /\bsouls-?like\b|\bsoulslike\b|\bdark souls\b/],
  ['tactics', 'genre', /\btactic(?:s|al) (?:rpg|strategy|game|combat|battles?)\b|\bsrpg\b|\bgrid-based (?:combat|battles?)\b|\bturn-based strategy\b/],
  ['strategy', 'genre', /\bstrategy\b|\brts\b|\breal-time strategy\b|\b4x\b/],
  ['puzzle', 'genre', /\bpuzzles?\b|\bpuzzler\b/],
  ['visual-novel', 'genre', /\bvisual novels?\b|\bkinetic novel\b/],
  ['adventure', 'genre', /\b(?:graphic|point-and-click|narrative|story|text) adventure\b|\badventure game\b|\bpoint-and-click\b/],
  ['shmup', 'genre', /\bshmups?\b|\bshoot-?'?em-?up\b|\bbullet[- ]hell\b|\bvertical(?:ly)? scrolling shooter\b|\bhorizontal shooter\b/],
  ['shooter', 'genre', /\b(?:first|third)-person shooter\b|\bfps\b|\btwin-stick shooter\b|\bshooter\b/],
  ['fighting', 'genre', /\bfighting game\b|\bfighter\b|\b(?:2d|3d|arena|tag-team) fighter\b|\bversus fighting\b/],
  ['beat-em-up', 'genre', /\bbeat-?'?em-?up\b|\bbrawler\b/],
  ['hack-and-slash', 'genre', /\bhack[- ]and[- ]slash\b|\bcharacter action\b|\bspectacle action\b/],
  ['racing', 'genre', /\bracing\b|\bracer\b|\bkart\b|\brally\b/],
  ['sports', 'genre', /\bsports? game\b|\bfootball\b|\bsoccer\b|\bbasketball\b|\bgolf\b|\btennis\b|\bskateboard(?:ing)?\b|\bsnowboard(?:ing)?\b|\bbowling\b|\bbaseball\b/],
  ['horror', 'genre', /\bhorror\b|\bscary\b|\bterrifying\b|\bdread\b/],
  ['survival', 'genre', /\bsurvival\b/],
  ['stealth', 'genre', /\bstealth\b/],
  ['simulation', 'genre', /\bsim(?:ulation|ulator)?\b|\bmanagement\b|\btycoon\b|\bfarming\b|\blife sim\b/],
  ['rhythm', 'genre', /\brhythm (?:game|action|shooter|platformer|runner|based|-based)|\brhythm-|\bmusic game\b|\bkaraoke\b|\bdance game\b/],
  ['open-world', 'genre', /\bopen[- ]world\b|\bsandbox\b/],
  ['walking-sim', 'genre', /\bwalking sim(?:ulator)?\b|\bfirst-person exploration\b|\bnarrative exploration\b/],
  ['card', 'genre', /\bdeck-?build(?:er|ing)\b|\bcard (?:game|battler|battles?)\b|\bsolitaire\b/],
  ['party', 'genre', /\bparty game\b|\bmini-?games?\b/],
  ['arcade', 'genre', /\barcade\b|\bscore[- ]attack\b|\bhigh[- ]score\b/],
  ['compilation', 'genre', /\bcompilation\b|\bcollection of\b|\bbundles? (?:the|two|three|four|several)\b/],
  ['local-multiplayer', 'mechanic', /\blocal (?:co-?op|multiplayer|versus)\b|\bcouch (?:co-?op|multiplayer)\b|\bsplit-?screen\b|\bfour-player\b|\btwo-player\b/],
  ['co-op', 'mechanic', /\bco-?op(?:erative)?\b/],
  ['turn-based', 'mechanic', /\bturn-based\b/],
  ['crafting', 'mechanic', /\bcraft(?:ing)?\b|\bbase-?building\b/],
  ['story-heavy', 'mechanic', /\bstory-(?:heavy|driven|rich)\b|\bnarrative-(?:heavy|driven)\b|\bbranching (?:story|choices|narrative|dialogue)\b|\bmultiple endings\b/],
  ['pixel-art', 'mechanic', /\bpixel[- ]art\b|\b(?:8|16)-bit\b|\bretro-styled?\b/],
  ['short', 'mechanic', /\bshort (?:game|campaign|adventure|experience|runtime|story|playthrough|length|stages?|levels?|runs?)\b|\b(?:a|an) (?:two|three|four|five|2|3|4|5)[- ]hour\b|\bbite-sized\b|\bsingle sitting\b|\bone sitting\b|\bafternoon\b/],
  ['difficult', 'mechanic', /\bdifficult\b|\bpunishing\b|\bbrutal(?:ly)? (?:hard|difficult)\b|\bdemanding\b|\bunforgiving\b/],
  ['relaxing', 'mechanic', /\brelax(?:ing|ed)\b|\bcozy\b|\bcosy\b|\bcalm\b|\bgentle\b|\bchill\b/],
  ['physics', 'mechanic', /\bphysics\b/],
  ['time-loop', 'mechanic', /\btime[- ]loop\b|\btime[- ]rewind\b|\brewind time\b/],
  ['vr-optional', 'mechanic', /\bpsvr (?:optional|supported|support)\b|\boptional (?:psvr|vr)\b/],
];

// Curator verdict tier from the dossier's p field (purchase verdict). Not a popularity or quality score.
const verdictTier = (p) => {
  const s = String(p || '').toUpperCase();
  if (/STRONG BUY|TOP-TIER/.test(s)) return 3;
  if (/^BUY\b|HUNT VERDICT|BUY AS PART/.test(s)) return 2;
  if (/^MAYBE/.test(s)) return 1;
  if (/^WAIT|BARGAIN|SKIP|AVOID/.test(s)) return 0;
  return null;
};

// English playability of an import, from the regional layer's per-region English field (2 = a confirmed non-North-American
// physical release is stated English, 3 = English supported only by a PlayStation Store page with the same product code, 1 = likely English (PAL default), 0 = unknown). Not a claim about the US release.
const av = JSON.parse(fs.readFileSync(path.join(REPO, 'regional/availability-v001.json'), 'utf8'));
const engImport = new Map(av.identities.map((r) => {
  const v = Object.entries(r.regions).filter(([R, x]) => !['US', 'NA', 'CA'].includes(R) && x.status === 'confirmed').map(([, x]) => (x.languageBasis === 'store-code-match' ? 'supported' : x.english));
  return [r.id, v.includes('yes') ? 2 : v.includes('supported') ? 3 : v.includes('likely') ? 1 : 0];
}));
const overridesFile = path.join(REPO, 'discovery', 'tag-overrides.json');
const overrides = fs.existsSync(overridesFile) ? JSON.parse(fs.readFileSync(overridesFile, 'utf8')).entries || {} : {};
const out = {}, compact = {}, tagCount = {};
let withDossier = 0;
for (const x of census.included) {
  const d = notes.get(norm(x.title)) || (census.aliasesById.get(x.id) || []).map((a) => notes.get(a)).find(Boolean);
  if (!d) continue;
  withDossier++;
  const text = [d.g, d.s, d.w, d.r].filter(Boolean).join(' \n ').toLowerCase();   // caveat text (c) is left out: it describes what a game is NOT
  const tags = {};
  for (const [tag, kind, re] of RULES) { const m = text.match(re); if (m) tags[tag] = { kind, word: m[0] }; }
  const o = overrides[x.id] || {};
  for (const t of o.remove || []) delete tags[t];
  for (const t of o.add || []) tags[t] = { kind: RULES.find((r) => r[0] === t)?.[1] || 'genre', word: 'owner override' };
  const v = verdictTier(d.p);
  out[x.id] = { title: x.title, tags, verdict: d.p ? String(d.p).slice(0, 80) : null, verdictTier: v, dossierFile: d.file };
  compact[x.id] = [Object.keys(tags), v, engImport.get(x.id) || 0];
  for (const t of Object.keys(tags)) tagCount[t] = (tagCount[t] || 0) + 1;
}
fs.mkdirSync(path.join(REPO, 'discovery'), { recursive: true });
const meta = { generated: new Date().toISOString().slice(0, 10), included: census.included.length, withDossier, untagged: Object.values(out).filter((r) => !Object.keys(r.tags).length).length, tagCount };
fs.writeFileSync(path.join(REPO, 'discovery', 'tags-v001.json'), JSON.stringify({ schema: 1, note: 'Derived by keyword rules from dossier text; see rules. Not researched metadata.', ...meta, rules: RULES.map(([t, k, re]) => [t, k, re.source]), identities: out }, null, 1) + '\n');
fs.writeFileSync(path.join(REPO, 'discovery-data-v001.js'), `// Generated by tools/discovery-tags-build.mjs. Derived discovery tags (keyword rules over dossier text) and curator verdict tiers.\n// id -> [tags, verdictTier (3 strong buy/top-tier hunt, 2 buy, 1 maybe, 0 wait/bargain, null unknown), English import (2 stated, 3 supported by store product code only, 1 likely PAL, 0 unknown)]\nwindow.SHELFCHECK_DISCOVERY_TAGS={generated:${JSON.stringify(meta.generated)},kinds:${JSON.stringify(Object.fromEntries(RULES.map(([t, k]) => [t, k])))},ids:${JSON.stringify(compact)}};\n`);
console.log(JSON.stringify(meta, null, 1));
