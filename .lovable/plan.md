# Simplify Points & Plays + Shop Reset + Free Mini Games

Keep all five games, strip the economy down to numbers a normal person can hold in their head, and rebuild Bank as one simple permanent-item shop with a bigger catalog.

## What changes for people using the app

**Points get one rule set, plain language everywhere:**
- You can earn up to 400 points a day. That's the only cap — the separate "risk cap," the 150-point milestone overflow, and the "cap ate part of your return" messaging all go away.
- Free picks pay a flat amount when they hit (no more "8 early, 50 hot" streak scaling, no 12-per-day reward cutoff to explain).
- Check-in keeps its streak ladder — it's the one progression people already get.

**Plays (staking points) keep their stakes but hide the math:**
- You pick a stake like now (min 25, max 200 or 20% of your bank). But instead of 1.85x multipliers, win-streak boosts, and "Your guy" boosts, the screen shows one number: **"Win 85"** next to your stake. The payout is computed server-side as a simple flat return; no multiplier math shown anywhere.
- Streak tracking stays for records/leaderboards — it just stops changing payouts.

**Mini Games become free to play, gain-only:**
- No entry fee anywhere. Every game is free, every result can only add points (or zero).
- Payouts shrink to match (no stake to return): Quick Snap 3/4 pays 30, 4/4 pays 60. Start/Sit pays 20. Drive pays 15 per correct. Streak pays 10 up to 75. Hot Take 4/5 pays 20, 5/5 pays 35.
- Since they're free, the daily limit drops from 15 plays per game to 3 per game per day — enough to chase, not enough to farm. Play-streak bonuses (back-to-back days) stay.

**Bank becomes one simple shop:**
- One screen, no Shop/Flex tabs: your balance at top, "My stuff" section, then the catalog grid. Buy → Equip. That's it.
- Everything you buy is **yours permanently** — no 7-day expiring titles, no weekly league limits, no "X left this week," no Monday crown snapshot.
- The old simple catalog comes back as the base (frames, name styles, ticket skins, banners) plus new items:
  - **Profile cosmetics:** profile card themes/accents, name colors, chat name colors.
  - **Fantasy cosmetics:** matchup banner styles, trophy-case decorations, custom team name plates.
  - **Flashy rare items:** animated avatar rings, animated/foil frames, a small number of high-priced prestige items so big banks have something to chase.
- Hide-my-number toggle stays (free).

**"How points work" shrinks** to match: check-in, free picks, plays ("win X"), mini games are free, spend it all in the Bank.

## Technical notes

- **Migration `0060_predict_simplified.sql`:** adjust `predict_award`/`predict_spend` to a single 400/day earn cap (drop overflow path); remove boost parameters from play settlement (flat ~1.85x → displayed as a single payout number); `mini_enter` stops spending (fee 0) and `predict_mini_daily` cap drops to 3; seed new permanent shop items, deactivate expiring/limit-scoped items, mark owned expiring titles permanent or grant equivalent keepsakes; drop reliance on `league_week_limits` and the crown snapshot job.
- **Server:** `predict.server.ts` simplifies award/spend and removes cap-clip return flags; `mini.server.ts` fees become 0 and payouts shrink; `mini.functions.ts` drops fee/insufficient-balance branches and updates daily-limit copy ("That's 3 today"); `bank.functions.ts` drops limit/expiry/sold-out logic.
- **Client:** `predict-config.ts` / `mini-config.ts` constants and copy; `market-sheet.tsx` shows one "Win X" number; `predict.mini.$game.tsx` loses fee/balance-gating and goes straight to Play; `predict.bank.tsx` rebuilt as a single-screen shop (no tabs, no weekly sections); `predict.how.tsx` rewritten short; flex/crown UI and `TitleChip` expiry copy removed.
- Weekly league mini board (net points from games) stays — it's simple and free-friendly.

## Build order

1. Migration: simplified caps, free minis, permanent catalog seed + type regen
2. Server simplification (award/spend, mini fees/payouts, shop buy)
3. Play/pick screens: single "Win X" display, free mini play flow
4. Bank single-screen rebuild with new catalog
5. Copy pass: How points work, toasts, empty states; remove flex/crown surfaces
