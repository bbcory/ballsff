# Cards 2.0 — Packs, Sets, Multipliers

Agreed with Cory on 2026-11-06. This is the source of truth for the card system.

## Card types
- **Player Card** (bought, BB Points, one per player, mint number, first one free). One permanent "Signature" design — no season editions. Levels Base → Bronze → Silver → Gold → Platinum → Diamond → Legend → GOAT; each tier looks dramatically better.
- **Set Cards** (from packs). One player's real game from that set's window: date, opponent, final score, stat line, BB Score. Every set has its own design. A set is retired forever when it ends.
- **Multiplier Cards** (one per pack). Sport-specific stat boost placed on a Player Card for **his next game only**.

## Leveling a Player Card
Card XP = live XP + collection XP.
- **Live XP** (unchanged): his real games after you own the card (BB Score + boosts), plus Multiplier bonus XP.
- **Collection XP**: every Set Card you own of him adds `BB Score × 0.5 × finish × stamps` (finish: Standard ×1, Foil ×1.5, Gold ×2.5, Moment ×5; each stamp +10%, max 3). The sum is multiplied by the collection multiplier: +4% per extra card (max +40%) and +10% per extra set (max +30%).
- Set Cards owned before buying his Player Card sit in the binder and apply the moment you buy him.
- Tiers are derived at read time, never stored.

## Packs
- 3 Set Cards + 1 Multiplier Card. NFL and NBA packs per set (same design family).
- 1 free pack a day + up to 3 bought packs a day (400 BB Points each). Day = Eastern date.
- Finish odds per card: Standard 82% · Foil 15% · Gold 2.8% · Moment 0.2%.
- The finish follows the game: Standard = any game in the set window (BB 30+), Foil = great games (BB 72+), Gold = elite games (BB 82+, 50 copies each), Moment = that window's Moment drops (5 pack copies each). If a pool is empty or sold out, the card drops one finish (Moment → Gold → Foil → Standard). Shown on the odds sheet.
- Bad-luck protection: Foil or better guaranteed if your last 2 packs had none; Gold or better guaranteed on the 20th pack without one. Visible counters.
- Duplicates (same print) turn into Set Points (Standard 5, Foil 15, Gold 50, Moment 150). 40 Set Points makes a Standard card of any game you're missing from the current set.
- Rolls happen on the server only (crypto RNG) from the same odds table the app shows. Every opening is logged in `pack_opens`; Site Admin shows real pull rates vs published.

## Moments
- 10 copies per Moment: 5 claimable, 5 in packs (serials #6–#10).
- No owners-first window. Claiming opens 1 hour after the drop is created; owners of that player get a push when it's created ("opens in 1 hour").
- Claimed Moments also become Moment-finish Set Cards. Moments claimed before Cards 2.0 live in the retired **Founders** set.

## Multiplier Cards
- NBA: Points, Rebounds, Assists, Steals, Blocks, 3-Pointers.
- NFL: Passing Yards, Passing TDs, Rushing Yards, Receptions, Receiving Yards, Total TDs, Sacks, Takeaways, Tackles, Field Goals.
- Strength by finish: Standard ×1.25 (75%), Foil ×1.5 (20%), Gold ×2 (5%).
- Applies to the player's next game that starts after it's placed. Bonus XP = stat count × per-stat rate × strength (sport-scaled like live XP).
- Slots per Player Card: 1, +1 at Gold, +1 at Diamond. Can be removed before the game starts.

## Sets
- New set about every 2 weeks; each has a design, pack wrapper, name, color and end date.
- Sets 1–6 use the six designs built first: Genesis, Meridian, Circuit, Monolith, Halo, Tide.
- **Set Studio** (Site Admin): preview cards and packs for upcoming sets, edit name/dates/color/design, approve. Unapproved sets never go live.

## Stamps
Foil seals derived from the box score and game facts only: Playoff Game, Primetime, 50-Point Game, 40-Point Game, Triple-Double, 20 Rebounds, 15 Assists, 7 Blocks, 6 Steals, 9 Threes, 400 Yards, 5 TD Passes, 150 Rushing, 150 Receiving, 200 Scrimmage, 3 Touchdowns, 3 Sacks, Defensive TD, 2 Interceptions.

## Pack opening
3D foil pack in the set's design that tilts with the phone; swipe down the middle to rip it. Cards come out face down one at a time (lowest rarity first, Multiplier last) and the reveal scales with rarity: Standard quick flip; Foil shimmer + light haptic; Gold dim, gold beams, card rises, heavier haptic; Moment — the pack shakes before it tears, the screen goes dark, the card spins out with particles and its serial is stamped on. Skip button; respects reduce-motion.

## Permanent rules
- BB Points can never be bought. Cards can never be traded or sold.
- Odds are always shown before opening. Daily pack limits stay.
- No casino words: "open a pack", "pull a card".
- Randomness exists only in packs, rolled on the server from published odds.

## Cards 2.1 — materials and foils (Nov 2026)

- **Player Cards** are cut from a material that climbs with the tier, on the same XP curve: Bronze (patina), Silver (mirror), Gold (guilloché), Emerald, Sapphire, Amethyst (cut gems), Diamond (colorless with heavy fire), Eclipse (obsidian with a drifting aurora). Tier keys in the database are unchanged; only the names moved up one gem each.
- The card is a step-cut stone: flat table under the number, three crown rings, a radial pavilion seen through the table. Lit live by a virtual studio. The number is engraved and back-lit in the tier color with the team stripes inlaid.
- **Flash moments**: six tilt sweet spots; crossing one fires a flash at the tier's odds (Bronze never, Diamond/Eclipse always). Diamond and Eclipse get an idle light sweep every 7–11 s.
- **Level-up**: charge 0.7 s → cracks along the facet seams → burst (flash, shockwave, pieces fly) → card turns away and switches material → new stone crystallizes from the center → tier stamp. ~4.5 s, plays in the celebration after a pack or in the Locker.
- **Set Cards**: six finishes, printed on every pack — Base 69.8%, Holo 18%, Refractor 7%, Cracked Ice 3.5% (250 per game), Gold Foil 1.3% (50), Superfractor 0.2% (10), Moment 0.2%. Sold-out numbered finishes step down one. Pity: Holo+ after 2 empty packs, Gold Foil+ on the 20th.
- Every set is the same scene — an arch over the player's city — at a different hour: Golden Hour, Night Rain, Neon, First Light, Black & Gold, Heat. Skylines are drawn per city (all NBA and NFL teams). Backs carry the box score and stat line.
- **Showcase**: up to three pinned Player Cards on your profile and on your member page, the top one live.
- **Motion and sound**: gyro on phones (one tap on iOS), drag otherwise, idle sway when still. Sound off by default. Reduced-motion and the Motion toggle make every card still.
