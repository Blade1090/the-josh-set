# Shelf Check regional research — pass 002
Date: 2026-12-17 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit: 2de6ac9

## Read first
Research proposals only. Independently verify each positive finding before integrating evidence. World stays default. Do not merge/deploy, change census membership, ownership, prices, dossiers, HLTB or artwork. US is distinct from NA. A not_found is never evidence of import-only or of no release. Original input row fields/evidence/priorLeads remain intact.

## Coverage
The first 50 entries from the pass-001 untouched 520-row queue (IDs 1497 through 1631, in original queue order) were researched. Each of the 50 full original rows exactly matches the live 561-row regional queue on the branch after pass 001 (verified by GitHub file read, blob SHA b4488160ca1e61488bcd3c97ce60c716ae0619e0). No pass-001 decisions are resubmitted. Four unresolved titles remain untouched.

- 2 US-specific candidate findings: Dariusburst: Chronicle Saviours (LRG #48) and Guitar Hero Live (US GameStop pre-owned game and NA disc bundle).
- 48 searched/no qualifying finding, including one especially strong package lead retained separately: Contraptions Collection (PS4, UPC 850047777300, GS2 Games). It contains Contraptions, Contraptions 2 and Contraptions 3; the selected Contraptions row has an empty packages array. Independently verify the existing census mapping and on-disc content before applying regional evidence. No mapping invented and no standalone NA disc claimed.
- 470 untouched entries remain to review in the clean next queue.
- If both positive candidates pass independent verification, projected NA scope 2,345 and US verified 1,445. No counts changed in this handoff; current NA 2,343, US 1,443, World 2,908.

## Files
- results/research-queue-us-unverified-unreviewed-520-pass-002-results.{json,csv} — 50 reviewed identities and 50 finding records, original fields untouched. JSON authoritative; CSV convenience.
- next/research-queue-us-unverified-unreviewed-470.{json,csv} — exact remaining input rows in order, no duplicate reviewed IDs.
- manifest.json — counts, source hashes, branch and baseline.

## Verification notes
Indexed source-page research and targeted cross-source checks were used, not independent direct-browser acceptance. The two positive candidates cite distinct domains, edition identifiers and evidence of shipped discs. Only exact edition-specific language evidence is marked English yes. US retail listing alone is not sufficient if the product is an imported PEGI or Asia edition. Deadlight and Flockers had contemporary coverage of physical releases but no verified shipped North American disc identifier; leave deferred. This War of Mine publisher financial report indicates physical editions on major markets but does not establish a specific NA PS4 disc. Clannad's US PS4 version was digital-only at launch; the Limited Run western physical version is Switch. Do not infer absence even from these findings; later reprints can exist. Check Contraptions package lead independently before applying anything. Do not feed not_found leads into the evidence layer.

No GitHub changes, version bump, deployment, or accepted evidence updates made by ChatGPT.
