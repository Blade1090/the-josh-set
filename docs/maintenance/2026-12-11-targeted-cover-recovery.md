# Maintenance record: targeted retail cover recovery (2026-12-11)

Base: 41361fda27a9d6b2c57aa53759ceec2daeb567ad. Follow-up to issue #147 and the Batch 001/002 missing-cover queue. No census, ownership, prices, dossiers or HLTB modifications.

Three direct image URLs were opened and visually inspected by ChatGPT on 2026-12-11. All show clean, straight-on North American PS4 retail fronts, with PS4 branding and readable ratings. Owner approval and live/browser regression verification remain pending. A Japanese DioField publisher image was rejected because it is an angled case mockup. No exhausted automated searches repeated; no IGDB rebuild or spending.

| ID | Game | Source | Direct artwork | Dimensions |
|---:|---|---|---|---|
| 168 | Black Desert | [eStarland product](https://www.estarland.com/product-description/Playstation4/Black-Desert-Prestige-Edition/62344) | [front](https://now.estarland.com/images/products/44/62344/PS4-Black-Desert-Prestige-Edition-large-image.jpg) | 500×636 |
| 1536 | DioField Chronicle | [eStarland product](https://www.estarland.com/product-description/Playstation4/Diofield-Chronicle-The/70533) | [front](https://now.estarland.com/images/products/33/70533/PS4-Diofield-Chronicle-large-image.jpg) | 500×619 |
| 3191 | We Love Katamari REROLL+ Royal Reverie | [eStarland product](https://www.estarland.com/product-description/Playstation4/We-Love-Katamari-Reroll-and-Royal-Reverie/73252) | [front](https://now.estarland.com/images/products/52/73252/PS4-We-Love-Katamari-Reroll-and-Royal-Reverie-large-image.jpg) | 500×632 |

Black Desert replaces its broken Gamereactor title override. The other two add curated title mappings, using the existing cover engine. No competing title entry was found in the product-inherit, PriceCharting or LaunchBox recovery layers. No matching review/watch entries were found in the existing quality audit. The existing fixed status for Black Desert is unchanged.

Static verification: parsed the existing and proposed title maps and verified exactly three changed keys, no removed keys; verified consistent loader and service-worker version increments. Full local suite, live image loading from the application origin and owner gallery review remain pending. Expected queue: 31 → 28 identities if all three images load and are accepted. Rollback: revert this PR.
