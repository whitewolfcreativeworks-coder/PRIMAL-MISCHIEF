# Mischief mode (experimental)

Branch: `experiment/mischief-tug-of-war`. Not merged into `main`, not deployed to
GitHub Pages. The owner's brief is in `MISCHIEF_EXPERIMENT_HANDOFF.md` and
`NORMAL_DIFFICULTY_REQUIREMENT.md`; this file records what was built and where it
differs.

## Rules as built

- **A shared deck of 42 event cards** (`packages/engine/src/mischief.ts`),
  shuffled with the game's seeded RNG after the civilization decks (so Classic
  games keep their exact random sequence).
- **Drawing.** At the start of your own turn you draw one face-down card, holding
  at most 3. At the cap you draw nothing.
- **You see your own Mischief cards.** Your rival sees only how many you hold.
  (The brief had nobody see them; see "Changes from the brief" below.)
- **Revealing.** Once per turn, in your main phase, reveal one for free. Its targets
  are frozen at the moment it is revealed.
- **Cancelling.** Your rival may cancel it by throwing away exactly two of their
  own Mischief cards. There is no counter to a cancel. If they hold fewer than two,
  the card resolves at once.
- **Second player** starts with one face-down Mischief card (never an Omen), since
  the first player draws theirs on turn one. Without it the first player won 57%
  of Mischief games; with it, 49%.
- **Ill Omens** (the 8 cards that hurt their owner) go off the moment they are
  drawn, against the drawer. The drawer may avert one by throwing away two other
  Mischief cards. Holding 3 means you draw nothing, so a full hand is also
  protection.
- **Discards.** Revealed, cancelled and sacrificed cards go to a shared discard,
  reshuffled into the pile when it runs out. Sacrificed cards are never shown, and
  the discard's identities are hidden from both players.
- **Leader and underdog cards** compare the two sides (working Farms, total army
  Strength, Prosperity, Stability or total Progress). A tie means no effect.
- **The v0.8 comeback rules** (rally +2 Prosperity when 6+ Progress behind; +1
  Momentum when a building falls) are switched off in Mischief mode by default, so
  the deck can be measured alone (`createGame(..., { mode: 'mischief', comebacks: true })`
  turns them back on).
- **Fair information.** Each seat's view (`viewFor`) hides the rival's Mischief
  cards, the pile and the discard. The computer decides from its own view only.

## How it looks and teaches (v0.9.1)

- **Docked hand.** Your Mischief cards stand in a tilted 3D fan at the right edge of
  the board; your rival's backs sit above it. Nothing covers the middle of the board.
- **Timing dots.** Each card wears a dot: green (good now), amber (better later),
  grey (hold it). Tap a card and it lifts out beside the hand with "Play this card
  now?", who it would touch right now, and a plain reason (`mischiefAdvice` in
  `packages/engine/src/advice.ts`). Examples: "Takes you into Age II", "Lets you
  afford Market", "You lead in Prosperity, so it would land on you. Keep it."
- **Nudge.** At the start of your turn, if a card's moment has come, a small note
  by the hand says so.
- **Rival reveals** slide in from the left, beside the card's owner, with "Cancel
  it?" advice (`cancelAdvice`: Worth it / Maybe / Let it go) and what it costs. To
  cancel you tap two cards in your docked hand.
- **Results** show as a small card by the side that played it.
- **Training.** Academy → "Training: the Mischief deck" (also offered before your
  first Mischief match): the dots, a perfectly timed reveal, cancelling a rival
  card, and an Ill Omen, on a stacked deck so it always plays out the same.

## The 42 cards

12 boons, 8 Ill Omens, 12 for both banks, 6 that humble the leader, 4 that lift
the underdog. Names and effects follow the brief, with these substitutions:

| Card | Brief | As built | Why |
|---|---|---|---|
| M02 Hidden Granary, M14 Spoiled Stores, M21, M24, M33 | Food stored "within capacity" | Food added to or taken from the store with no capacity limit | Most cities have no granary, so "within capacity" would almost always do nothing. Stored Food is eaten first next turn and the rest sold, so no new economy. |
| M10 | Healer's Visit (heal 2) | **Rousing Song**: your units +1 Strength this turn | Units fully heal at the end of every turn, so healing did nothing. |
| M27 Wandering Healers | Both heal 1 | Both cities +1 Stability | Same reason. |
| M36 | Third Army | **Border Skirmish** (same effect) | Name made plainer: no third faction exists. |
| M33 Locust Swarm | Up to 3 stored Food | Up to 3 stored Food **and 1 Prosperity** | Food alone was often a no-op. |
| M20 Sudden Illness | Exhaust the strongest ready unit | It cannot attack this turn (it can still block) | Marking it "attacked" would also stop it blocking on the rival's turn. |

Damage from Mischief cards (Desertion, Mutiny, Border Skirmish) lasts until the
end of the current turn like all unit damage, so it matters most when the revealer
attacks straight after: weaken their army, then cross the river.

## Changes from the brief, and why

1. **You see your own cards.** With blind cards every reveal is a dice roll, and
   the owner had said earlier that wins felt like luck. Seeing your own cards makes
   the decision when to play them, and when to spend two to cancel, a real one.
2. **Because you can see them, Ill Omens fire on draw.** Otherwise nobody would
   ever reveal a card that hurts them, and the 8 risk cards would only be cancel
   fodder. Firing on draw keeps the risk, makes a full hand worth something, and
   gives the brief's "revealer may cancel their own" a real use (averting an Omen).
3. **Only the rival can cancel a reveal.** The revealer already knew what they were
   revealing, so a revealer cancel would never be used.

## Computer

- Reveals are scored like any other move, plus a value for holding cards
  (`MISCHIEF_AI` in `ai.ts`): each held card is worth more when it is ahead
  (insurance) and less when behind (the deck favours the trailing side).
- It cancels only when the card's effect is worth more than the two cards it throws
  away (`cancelMargin`), throwing away its least useful cards first.
- It never sees your Mischief cards, the pile or the discard.

## Normal difficulty

`NORMAL_TUNING` in `ai.ts` (Easy and Hard unchanged):

| Knob | v0.8 | Now | Meaning |
|---|---|---|---|
| `slip` | 3 | 5 | How far Normal's judgement of a move wobbles |
| `boundedDefence` | off | on | Weighs only natural blocks (none, everyone, each unit alone, the two strongest) instead of every combination |
| `defenceSlip` | 0 | 3 | Wobble on defensive choices |
| `easyChance` | 0 | 0.35 | Share of decisions Normal makes the way Easy would (a lapse) |

The first three knobs alone did not weaken Normal (against Hard it won 37%, the
v0.8 Normal 30%); the lapses did.

`NORMAL_V08` keeps the old values for comparison (`PM_NORMAL=v08`).

## Measuring

`npx tsx packages/engine/test/mischief-study.ts <games-per-pairing> <modes> <diffA> <diffB>`
with modes such as `classic,mischief,mischief+cb`. It reports win rates, game
length, lead changes (Progress and Stability separately), comebacks (the winner
was 8+ Progress behind), and per-game reveals, cancels, Omens, averts and no-op
reveals. Results are in the section below.

## Results (AI vs AI, Normal unless stated)

All runs alternate who moves first and which seat plays which civilization, on
the same seeds across modes. Samples are small: about ±10 points per civilization,
±5 overall. AI-vs-AI does not show how hard a mode feels to a person.

**Classic vs Mischief** (90 games each, before the second-player card):

| | Classic | Mischief | Mischief + v0.8 comeback rules |
|---|---|---|---|
| Player-turns per game | 27.5 | 28.8 | 28.7 |
| Progress lead changes per game | 2.5 | 2.8 | 2.7 |
| Stability lead changes per game | 1.1 | 1.7 | 1.9 |
| Winner had been 8+ Progress behind | 34% | 40% | 39% |
| First player wins | 47% | 57% | 58% |

Mischief adds back-and-forth and comebacks; the old comeback rules add nothing on
top, so they stay off in Mischief mode.

**Mischief activity per game** (final rules): about 17 reveals, 1.1 cancels, 4.5
Ill Omens drawn, 0.2 averted, 0.4 reveals that touched no one (a tie).

**First player** (final rules, 90 games): 49%.

**Difficulty** (Mischief mode, 60 games each, seat A's win rate):

| Match | v0.8 Normal | Normal, first tuning | Normal, final |
|---|---|---|---|
| Normal vs Hard | 30% | 37% | 18% |
| Normal vs Easy | | 75% | 65% |

**Civilizations in Mischief** (Normal vs Normal, 90 games): Kush 57%, Aksum 30%,
Carthage 40%, Sumer 33%, Inca 83%, Norse 57%.

## Open issues

1. **Inca is strong in Mischief** (between 55% and 85% in every Mischief run, about
   55–60% in Classic). Unconfirmed guess: the deck hands out extra Momentum (four
   cards give it), so Signatures come more often, and Inca's Signature readies every
   unit to attack again. Next step: count Signature uses per civilization.
2. **Aksum and Sumer trail in Mischief** (30–33%), within noise of Classic but worth
   a larger run.
3. **Online rooms play Classic.** Mischief is single-player only on this branch;
   the server would need the mode passed through room creation.
4. **No hologram scene** for Mischief cards yet: a reveal shows the card prompt and
   a result card instead.
5. Human difficulty is not validated by these runs: Normal needs real play.
