# Mini Games Overhaul + Bank (Shop & Flex)

Two additions inside Predict: a real Mini Games hub with five games, and a Bank section where points buy status you can show off in your league.

## What changes for people using the app

Predict gets two proper sections instead of the current thin tabs:

- **Mini Games** — one hub screen: your bank at the top, a featured game for today, anything you have running, the five games with today's entry count, and a weekly board against your league mates.
- **Bank** — Shop and Flex. Buy frames, titles, banners and pick-ticket skins; see who in the league is stacked, titled, or wearing the weekly crown.

Points still can't be bought, sent, or withdrawn, and nothing in the shop makes anyone better at fantasy or Predict.

## The five games

| Game | Entry | How it pays |
|---|---|---|
| Quick Snap | 25 | 4 calls off tonight's slate. 3/4 pays 60, 4/4 pays 120 (130 if one of them was your own rostered player) |
| Start/Sit | 25 | Two players, who scores more fantasy points. Right pays 45, tie returns your entry |
| Drive | 50 | 3 pregame reads on one game. 30 each, max 90 |
| Streak | 15/day | One pick a day. Pays 20 up to 150 as the streak grows. Miss and it dies |
| Hot Take | 15 | 5 trivia questions. 4/5 pays 40, 5/5 pays 70 |

Rules that hold everywhere: 15 entries per game per day, entry fees are spending (they don't touch the 500/day Predict risk cap), payouts count toward the 400/day earn cap and the app says so plainly when the cap eats part of a return. Voided questions drop out and thresholds fall with them; if too few survive, the entry comes back.

Cross-game texture: a play streak for playing any game on back-to-back days (+25 at 5 days, +60 at 10), a weekly league board on net mini-game points, a short recap card after every grade, a Start/Sit prompt after you set a lineup, and a Drive module on eligible live game pages.

## Bank — Shop

Always on: Steel Frame (400), Clean Name (250), Dark Ticket (300), Quiet Bank (free toggle that hides your number).

This week: Board King (600, 3 per league per week), Locksmith (500, 5), Acting Commish (450, 2), Flame Frame (800, one per user, season), Sunday Ticket (350), Turf Banner (500), Streak Tape (200, cosmetic only — it says outright that it does not save a dead streak). Titles expire after 7 days and unequip themselves with a toast. Taunts are cut.

Earned, never bought: 1K / 5K / 10K Club on lifetime earned, Day 10 for a ten-day Streak, Perfect Snap for a first 4/4, and the Bank Crown for the highest bank at the Monday 3am ET snapshot.

Buying opens a sheet that previews the item on a fake standings row, shows cost and how many are left, then confirms. If you're short, the sheet shows the gap and three ways to earn.

## Bank — Flex

Your showcase card, the league bank board (rank, name + title, bank, 7-day net, frame, crown on #1), live titles in the league this week, and your rare items. Global richest is a secondary tab, not the default.

Status gets painted where people already look: fantasy standings rows, profiles, and Predict/Mini Game recap cards.

## Technical notes

New migration (`0059`):
- `predict_mini_runs` gains `start_sit` and `streak` game types, `locked_at`, `payload` questions/answers, `streak_after`.
- `predict_mini_daily` (user, date, game_type, entries_used) enforcing 15/day.
- `predict_mini_meta` (play_streak_days, last_play_date, streak_game_count, streak_game_best).
- `shop_items` replaces the thin `predict_shop_items` shape: kind (frame|title|ticket|banner|badge|toggle), cost, limit_scope (none|user|league_week), limit_count, duration, season_key, active, sort.
- `user_inventory` (qty, acquired_at, expires_at, equipped), `league_week_limits` (sold_count), `league_crowns` (week_key, user_ids, snapshot_bank), `user_showcase` (hide_bank + equipped frame/title/banner/ticket).
- GRANTs and RLS on every new table: read own inventory/showcase, read others' showcase for flex surfaces, catalog readable by authenticated, all writes through service_role functions.

Engine: all point math stays in security-definer functions called by service_role only — extend `predict_award` usage for mini payouts (cap-aware, returns the amount actually paid so the UI can say "cap hit"), add `mini_enter` (checks daily cap + bank, spends, writes ledger), `mini_grade` per game type, `shop_buy` (limit check, spend, ledger `reason=shop_buy`, auto-equip empty slot), `shop_equip`, `expire_titles`, and `snapshot_crowns` (Monday 3am ET).

Scheduled work joins the existing settlement route: grade due mini runs, expire titles, snapshot crowns weekly, re-evaluate badges.

Client: `src/routes/predict.mini.tsx` becomes the hub; new `predict.mini.$game.tsx` play screens; `predict.bank.tsx` with Shop | Flex replaces `predict.shop.tsx`. Shared `src/components/predict/` pieces: game tile, run card, recap card, shop sheet with standings preview, frame/title/bank chips reused by standings and profile. Start/Sit uses the app's PPR default when a league scoring set isn't available; projections shown as flavor, graded on actuals.

## Build order

1. Migration + engine functions + catalog seed
2. Mini Games hub and the five play screens
3. Grading, recap cards, play streak, league board
4. Bank: Shop, purchase/equip flow, expiry and crown jobs
5. Flex surfaces on standings, profile and pick tickets
6. Entry points: post-lineup Start/Sit prompt, Drive module on live game pages, "How Mini Games work"
