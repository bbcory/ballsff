# Predict + Badges: the third pillar

Two connected builds: **Predict** (BB Points, picks, mini games) and **Badges** (account-level achievements earned across fantasy, scores, and Predict).

Predict gets its own bottom tab — Fantasy, Scores, Predict — with entry points on game pages, player pages, and after setting a fantasy lineup.

---

## Part 1 — Predict

### The rules (exactly as specified)
- Currency: **BB Points** (`1,250 pts`). Free only, never purchasable, never transferable, no cash value. Starting bank 250 after a short explainer.
- Two modes per market: **Free Pick** (no points risked) and **Points Play** (risk points for a return). One or the other per market, never both.
- Copy never uses bet, wager, sportsbook, stake, or cash out. Predict, Pick, Lock In, Points Play, Return, Profit.
- Markets lock at scheduled start. No in-play plays.
- 18+ one-time confirm before first use, remembered on the account.
- Footer on Predict Home and a line in Terms: points have no cash value and cannot be purchased or withdrawn.

### Economy
Faucets, caps, streak tables, stake limits, payout multipliers, play-streak boosts, mini game prices and payouts all implemented at the exact numbers in your spec: 400/day faucet cap with 150 milestone overflow, 12 rewarded Free Picks/day, 500/day risk cap, 25 min stake, max min(200, 20% of bank), 1.85 default multiplier, boosts capped at 1.20x total including the "Your guy" fantasy boost.

Every balance change writes a ledger row. Balance is never touched without one.

### Sports and lines
Launch with **NFL, NBA, NHL, MLB**. Markets: game winner, game total, one primary player prop per star. Lines come from a "BB Line" service built on your existing season-average and game data — never presented as Vegas odds. College sports stay off until the data is proven.

### Mini games
Quick Snap (25 in, 4 questions, 3/4 pays 60, 4/4 pays 120), Drive (50 in, 3 pregame scoring questions, 30 per correct), Hot Take (15 in, 5 trivia, 4/5 pays 40, 5/5 pays 70). Max 15 entries per game per day.

### Accuracy
Separate Free record and Play record: W-L, win %, current and best streak; Plays also net pts and ROI. Windows 7d / 30d / season / all-time, filterable by sport and market type. Sharp Score 0–100, shown as "Building" under 8 graded picks in 30 days.

Leaderboards: weekly Free accuracy, weekly Ranked net pts, season best Free streak — each viewable **site-wide, by fantasy league, and friends-only**.

### Points shop (v1, built to expand)
Small cosmetics shop: profile banners, pick flair, lock-in animations, badge frames. Priced 300–2,000 pts. Structured so new items are data rows, not code changes.

### Screens
Predict Home (bank, check-in, both streaks, tonight's slate, mini games row, board peek) · Market sheet from any game or player · My Picks (Open / Locked / Graded) · Accuracy module on profile · Leaderboards · Mini games · Points Shop · How points work · Broke state under 25 pts · 18+ gate.

Hooks into what exists: sticky Predict bar on live game pages, one-tap prop on player pages, "Your guy" badge for rostered players, post-lineup prompt to Free Pick two starters, post-game recap card, league Predict standings on the fantasy matchup screen.

### Operator control
Grade and void only: fix a bad grade, void a market, regrade within 24 hours on official corrections. Lines are automatic. Plus a demo-grade control while testing.

### Notifications
Lock reminders, settlement results, streak milestones, weekly board results — all inside your existing notification preferences, each individually toggleable.

---

## Part 2 — Badges

Badges are earned in **any** league or anywhere in the app and live on your **account**, not your team. Five tiers, progressively more detailed art:

| Tier | Look |
|---|---|
| Common | Flat outline, single color |
| Rare | Filled shield, colored accent |
| Epic | Metallic plate, patterned backing |
| Legendary | Animated gradient, glow, ornament |
| Iconic | Animated foil, particles, unique frame |

Counts are deliberately top-heavy so they stay scarce: roughly 18 Common, 14 Rare, 10 Epic, 6 Legendary, 3 Iconic.

### Badge set (starting list, editable)
**Fantasy** — Common: Week 1 Winner, Trade Partner, Waiver Warrior, Full Lineup Week, Draft Complete. Rare: 100-Point Week, Perfect Lineup, 3-Win Streak, Comeback Kid. Epic: Division Winner, Draft Steal, 150-Point Week, Undefeated Month. Legendary: League Champion, Undefeated Season, Back-to-Back. Iconic: Dynasty (3 titles), Perfect Season.

**Scores** — Common: First Follow, Game Watcher, Box Score Diver, Top 5 Tapper. Rare: 7-Day Check-In, Watched a full overtime game, Followed 10 players. Epic: 30-Day Check-In, Watched 100 games. Legendary: Season-long daily check-in.

**Predict** — Common: First Pick, First Points Play, First Mini Game Win. Rare: 5-Pick Streak, Quick Snap Perfect, 60% Week. Epic: 15-Pick Streak, Ranked Gold, Hot Take Perfect Week. Legendary: 30-Pick Streak, Finished #1 on a weekly board. Iconic: 4+ weeks finishing Black tier.

All automatic. Anything a commissioner hands out shows up in league news and on the team page instead of becoming an account badge.

### Where badges live
- **Profile showcase:** 3 pinned badges in the header, chosen by the user.
- **Badge case page:** every badge, grouped by tier and by source (Fantasy / Scores / Predict), locked ones shown greyed with the requirement and your progress toward it.
- **Unlock moment:** a full-screen reveal with tier-appropriate animation, then a notification.
- **Other people's profiles:** showcase plus their case, respecting your existing public/friends/private setting.

---

## Build order

1. Points foundation — wallet, ledger, check-in, 18+ gate, Predict tab shell
2. Markets, BB Line service, market sheet, Free Pick and Points Play, settlement
3. My Picks, accuracy, Sharp Score, leaderboards (site / league / friends)
4. Mini games, points shop
5. Badge engine, tier art, badge case, profile showcase, unlock moments
6. Fantasy and Scores hooks, notifications, How points work, Terms update

---

## Technical notes

New tables: `predict_wallets`, `predict_ledger`, `predict_markets`, `predict_picks`, `predict_mini_runs`, `predict_accuracy_rollups`, `predict_shop_items`, `predict_user_items`, plus `badge_catalog`, `user_badges`, `user_badge_showcase` and a `badge_progress` rollup. Existing `badge_definitions` / `team_badges` stay for team-level league awards; account badges are a separate layer.

All point math runs server-side in Postgres functions inside a transaction (balance check, cap check, ledger insert, balance update) so caps and stakes can't be bypassed from the client. RLS: users read their own wallet/ledger/picks; markets and leaderboards readable by any signed-in user. Settlement and badge evaluation run on a scheduled server route against final game data, idempotent so reruns can't double-pay.

Mini game and prediction stats already surfaced on Scores get repointed at the new tables.

## Open risk

The economy's weak point is the daily faucet outrunning the sinks once someone is on a long Free Pick streak. Caps are implemented exactly as specified; the shop is the release valve. After two weeks of real use we should look at actual balances before touching any number.
