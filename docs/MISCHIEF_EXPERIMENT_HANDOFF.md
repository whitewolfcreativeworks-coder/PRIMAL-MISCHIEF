# Primal Mischief — experimental implementation brief

Owner-approved experiment: implement on experiment/mischief-tug-of-war only. Never merge into main, deploy publicly, or alter the original branch. Read README, docs/GAME_DESIGN.md, ARCHITECTURE.md and existing agent instructions first; actual engine behavior supersedes stale docs. Preserve civilizations, art, existing mechanics and standalone build.

## Approved rules
Shared deck of exactly 42 unique event definitions. Shuffle using seeded engine RNG. Each player receives one blind card at start of own turn, maximum three held; skip draw at cap. Free voluntary reveal, maximum one per own turn. Neither player nor AI sees any unrevealed identities or deck order. Reveal publicly, freeze targets, pause before effects. Either player may discard two of their own unrevealed cards to cancel, including revealer. Proposed deterministic priority: revealer first, then opponent if revealer passes; stop immediately on cancellation. No counter-counter. Discard revealed card whether resolved or canceled; sacrificed cards go to discard without revealing identities. Reshuffle discard when draw pile exhausted, never shuffle held or pending cards. No draw if all cards unavailable. No extra comeback systems until tested.

## Proposed 42-card starter catalog
Distribution 12 revealer benefits, 8 revealer risks, 12 global, 6 domain dominance disruptions, 4 underdog benefits. These are prototype values, not validated balance. Use existing legal engine primitives, clamp resources, respect caps and existing win rules. All amounts are fixed unless testing warrants age scaling. If no eligible target, no effect. For tied domain/underdog targets, no effect (avoid seat bias). For tied units use stable seeded selection. No permanent new subsystems.

| ID | Name | Effect |
|---|---|---|
| M01 | Wandering Merchant | Revealer +3 prosperity |
| M02 | Hidden Granary | Revealer +2 food stored, within capacity |
| M03 | Ancient Manuscript | Revealer +2 progress |
| M04 | Festival of Hope | Revealer +2 stability |
| M05 | Inspired Commander | Revealer +1 momentum |
| M06 | Volunteer Militia | Ready one exhausted surviving revealer unit |
| M07 | Traveling Artisan | Revealer draws one civilization card if hand permits |
| M08 | Veteran Wanderer | Revealer draws one military card if hand permits |
| M09 | Buried Treasure | Revealer +4 prosperity |
| M10 | Healer's Visit | Heal one most injured revealer unit by 2, capped |
| M11 | Unexpected Tribute | Revealer +2 prosperity and +1 stability |
| M12 | Lucky Discovery | Revealer +1 progress and +1 momentum |
| M13 | Pickpockets | Revealer loses up to 3 prosperity |
| M14 | Spoiled Stores | Revealer loses up to 2 stored food |
| M15 | False Prophet | Revealer loses 2 stability |
| M16 | Broken Tablets | Revealer loses up to 2 progress, respecting age invariants |
| M17 | Desertion | Revealer's strongest unit takes 2 damage |
| M18 | Fool's Errand | Revealer loses up to 2 momentum |
| M19 | Trickster's Toll | Transfer up to 2 prosperity from revealer to opponent |
| M20 | Sudden Illness | Exhaust one strongest ready revealer unit |
| M21 | Bountiful Harvest | Both gain 2 stored food within capacity |
| M22 | Trade Winds | Both gain 2 prosperity |
| M23 | Festival of Peace | Both gain 2 stability |
| M24 | Great Flood | Both lose up to 2 stored food |
| M25 | Dust Storm | Both lose up to 2 prosperity |
| M26 | Shared Discovery | Both gain 1 progress |
| M27 | Wandering Healers | Both heal one most injured unit by 1 |
| M28 | Sacred Omen | Both gain 1 momentum |
| M29 | Mercenary Rumors | Both draw one military card if hand permits |
| M30 | Traveling Scholars | Both draw one civilization card if hand permits |
| M31 | Eclipse | Both lose up to 1 momentum |
| M32 | Earth Tremor | Both lose 1 stability |
| M33 | Locust Swarm | Side with more functioning farms loses up to 3 stored food |
| M34 | Mutiny | Side with greater total surviving army strength: strongest unit takes 3 damage |
| M35 | Bandit Raid | Side with more prosperity loses up to 4 prosperity |
| M36 | Third Army | Side with greater army strength: up to two strongest units each take 1 damage; abstract raid, no third faction |
| M37 | Palace Intrigue | Side with higher stability loses 2 stability |
| M38 | Rival Scholars | Side with greater total progress loses up to 2 progress, respecting age invariants |
| M39 | Lost Knowledge | Side with lower total progress gains 3 progress |
| M40 | People's Resolve | Side with lower stability gains 3 stability |
| M41 | Relief Caravan | Side with lower prosperity gains 4 prosperity |
| M42 | Last Rally | Side with lower army strength gains 2 momentum |

If an effect cannot be implemented safely with existing primitives (e.g. progress regression across ages, direct food storage, draw choice, exhaustion timing), substitute a similarly sized existing resource effect in the same category and document the change. Never silently invent a new economy. Use original names and distinct card IDs; art can use existing UI styling and placeholders pending owner review.

## Integration
Inspect packages/engine/src/{types,engine,legal,view,ai,rng,protocol}.ts and client match/UI. Add a typed event catalog and pure preview/resolution helpers. Extend state, legal actions, reducer, serialization/replay and view redaction; keep private identities out of public views, logs and client payloads where architecture permits. Pending event must block unrelated actions/end turn. Resolve simultaneous global effects atomically before win check. Ensure no extra draws from phase transitions or repeated actions. Use existing damage/death, resource and age transition helpers. UI: face-down reserve count, reveal button, event overlay with exact targets/effects, cancel/pass buttons, history and clear cost. Human and AI use identical legal actions. AI reveal decision uses only public state and expected distribution, not actual hidden identity; more willing when behind, retain insurance when ahead, counter only when revealed effect merits two cards. Avoid infinite response loops.

Optional second-stage experiments, separately toggled and only after core tests: Classic (off), Unrest (every third own turn), Mischievous (default one per turn), Primal Chaos (two per turn subject to cap, still one reveal). Earlier suggestions for momentum extra draw/ready defender and reducing Normal AI exhaustive defense are deferred until core Mischief is evaluated, to isolate effects. Do not alter Hard or existing difficulty defaults in first pass.

## Validation and delivery
Run existing tests, typecheck/build and standalone build (see README; node scripts/build-standalone.mjs). Add deterministic tests: 42 unique IDs and distribution; conservation across draw/held/pending/discard; cap; one reveal per turn; no hidden information leaks including AI; cancel own/opponent, insufficient reserve, priority, no double cancel, no effect on cancel; reshuffle, empty pile; ties; bounds; death and win handling; replay determinism; both sides and all ages; Classic regression. Run seeded AI-vs-AI batches with baseline vs experimental, swapped seats and multiple civ matchups. Report sample size, win rates, lead changes (progress and stability separately), recovery after deficit, game duration, reveal/cancel frequency and no-op rate. Do not claim balance from small samples. Test mobile UI and human vs Normal if possible. Commit only to experimental branch. Report exact commands/results, unresolved issues, changed files and how owner can launch local/standalone version. Do not merge or deploy. 
