# Data follow-up after v253 (branch `data/scout-followup-2026-12-22`, not deployed)

## Covers for the Scout games
Source: GameEye (`dt.gameye.app`). Each front was looked at, its market compared with the game's confirmed regions, and run through the cover gate (SUBSET_OK).
- **Previously missing, now shown (8):** Centennial Case, Sisters 2, Starsand, River City: Rival Showdown, Zombies Ate My Neighbors, Ghoul Patrol, SCHiM, Wing of Darkness.
- **Previously held, now shown (5):** Jackbox 7, Steredenn, Legendary Eleven, Pig Eat Ball, Tunche.
- **Better image for a shown cover (5):** Kowloon, Farmers vs. Zombies (was a dark photo), Yumeutsutsu (was square), The Exit 8 and Platform 8 (same disc, same front).
- **Still held for Josh (9):** Siralim 3, Super Toy Cars 2, WRATH (correct art, but the banner tint fails the gate), Smurfs: Dreams, Train Sim World 4, Bluecoats, Story of a Gladiator, Police Chase, Shin chan.
- **Still missing (9):** RetroRealms (2), Speaking Simulator, Super Meat Boy Forever, Bridge Curse 2, Element4l, Nihilumbra, Life Goes On, ArcRunner.
- **Rejected:** "RP" (rating pending) mock-ups of RetroRealms, Speaking Simulator, Super Meat Boy Forever and Shin chan; Story of a Gladiator (dummy spine code LR-PXXX); Police Chase (PEGI 16, the real box says 7); Zenith (PEGI 3, the real box says 16); Bluecoats (French "Nord & Sud" front, or the Limited Edition).
- **Audit of the 43 automatically accepted covers:** all are PS4 fronts, no wrong platform. The Exit 8 and Platform 8 share one image on purpose. Inner World and Space Blaze are usable photos of the real case; Syberia, Trulon, Zenith, Speed Limit and Pixel Heroes are angled product shots.

## Playtimes
GameEye drops a leading "The", so 71 such titles had never matched. The lookup now ignores leading articles on both sides. 38 games gain a playtime, 10 of them Scout; 0 regressions.

## Prices
Starsand added: $12.76, US edition, 7 complete sales. PriceCharting refused the remaining lookups (403), so 20 Scout prices stay pending. Pages with 0 complete sales or another barcode were not used.

## Second-source audit of the 484 PriceCharting-only games
Tool `tools/regional-secondary-gameye.mjs`, results `research/regional-secondary-2026-12-22/gameye.json`. No region was changed. GameEye is a community database, so agreement is support, not proof.

| Result | Games |
|---|---|
| Every region also on GameEye | 363 |
| Some regions | 20 |
| Only a record with no specific country | 42 |
| Only records for other countries | 7 |
| No exact-title record (mostly package titles) | 52 |

The 7 to look at first: 203 Bridge Constructor (NA), 570 Hardcore Mecha (NA, ASIA), 1525 Ryuu ga Gotoku 7 Gaiden (ASIA), 1691 PaRappa the Rapper Remastered (NA; GameEye lists only Japan), 3223 DreadOut 2 (ASIA), 3273 Yuoni (ASIA), 3309 DARQ (NA; GameEye lists Europe).
