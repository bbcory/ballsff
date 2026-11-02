# Graphics Desk rework: topic-specific cards for every post type

## The problem
All 12 post types show nearly the same card: a 1–99 "BB value", a generic "evidence-backed take" verdict label, and a 4-fact strip of target share, carries and snap share. The details are accurate, but they rarely answer the question the post is asking ("Did he beat his projection?", "Who's available?", "Why is this a buy?"). The rework gives each post type its own headline number, its own rating scale, its own detail section and a summary that sounds like you wrote it.

## Changes that apply to every post type
1. **Remove the "BB value /99" number.** Replace it with that post type's own headline number (see the table below), for example "+8.6 vs projection", "34% rostered" or "Buy rating 4/5".
2. **Remove the shared verdict label** ("Evidence-backed take" and similar). Replace it with a **topic rating you set for each player**: a 5-step picker in the editor with labels written for that topic. It shows on the card as a bold badge plus a meter.
   - Buy low: Kick the tires / Light buy / Solid buy / Strong buy / Smash buy
   - Sell high: Hold firm / Listen to offers / Shop him / Sell now / Sell yesterday
   - Waivers: Deep add / Speculative / Worth a claim / High priority / Top priority (with a suggested FAAB % range)
   - Booms: Fluke / Nice day / Big game / League-winner / Season-best
   - Duds: Shrug it off / Mild concern / Worrying / Red flag / Panic
   - Matchup watch: Slight edge / Good spot / Strong spot / Smash / Elite smash
   - Hold, bench or move on: replaced by three direct verdicts: **Hold / Bench / Move on**
   - My plays of the week: Lean / Like / Love / Lock / Max confidence
   - Risers: Watch / Rising / Surging / Breakout / Must-roster
   - Playoff targets: Nice-to-have / Useful / Target / Priority / League-winner
   - Start/Sit: the start/sit pick stays, with a confidence level
   The editor suggests a starting rating from the data, and you can change it in one tap.
3. **Summaries that sound like you, not a template.** Each player gets a 2–3 sentence first-person summary, for example "I'm buying Mixon here. He's still seeing 19 touches a game; the scoring just hasn't followed, and Weeks 9–11 are soft." It is drafted from that player's real numbers in varied sentence patterns, so three cards never read alike, and it's fully editable. There is a "Re-draft" button for another version. If something isn't in the data, the summary leaves it out instead of guessing.
4. **One detail section per topic** replaces the shared fact strip. No more target share or carries on cards where they aren't the point.

## Per-topic redesign

| Post | Headline number | Detail section on the card |
|---|---|---|
| **Biggest booms / duds** | **Points vs projection for that game** ("+8.6 over projection", from our saved pre-game projection for that week) | Projected vs actual bars; the game's stat line (yards, receptions, TDs, attempts); the thing that drove it (for example "2 TDs = 12 of his 26 pts", "season-high 11 targets", "left early: 18% snaps"); opponent and final score; where the game ranked among his season's games |
| **Waiver priorities** | **Rostered %** (outside-league numbers for now, labeled "Rostered on other platforms"; switches to ours later) | Why he's available now (injury ahead of him, role change, snap jump); last 2–3 games of usage trend; next 3 opponents with difficulty colors; rating plus a suggested FAAB range |
| **Buy low** | **Buy rating** | Last 3 games game-by-game stat lines; the gap between his opportunity and results (for example "touches steady, TD rate cold"); schedule ahead; "why it turns around" summary |
| **Sell high** | **Sell rating** | Last 3 games game-by-game; what's carrying it (TD-heavy scoring, one long play, a teammate injury); tougher schedule ahead; "why it cools off" summary |
| **Matchup watch** | **Matchup grade** for this week's opponent | This defense's points allowed to the position (season and last 3, with league rank); game total and implied team points; spread; weather/dome; his recent role, one line only |
| **Hold, bench or move on** | **Hold / Bench / Move on** verdict | Slump length vs his season norm; whether his role is shrinking or steady (snap and touch trend arrows); injury status; next 2 weeks' opponents; what would change the call |
| **My plays of the week** (replaces "This week's top players") | **Projection plus upside range** | Why he pops this week: matchup, game total/implied points, recent role, boom rate (share of 1.5× games); confidence rating; personal pick summary |
| **Players on the rise** | **Rank movement** (for example "WR41 to WR22") | What drove the rise: role change, teammate injury, production streak; before vs after usage comparison; projection change week over week; rest-of-season outlook |
| **Fantasy playoff targets** | **Playoff schedule grade** | Weeks 15–17 opponents with each defense's points allowed to the position; projected playoff points total; current form; "why he wins you a title" summary |
| **Player deep dive** (rebuilt) | Season PPG plus position rank | Real charts: week-by-week points line against his projection; usage trend chart (targets/carries/snaps); points-by-source breakdown (yards vs TDs vs receptions); ceiling/floor distribution; upcoming schedule strip; long-form personal summary |
| **Who gets the start?** | Pick with confidence | Head-to-head on this week's matchup, game environment, recent role and projection range |

## Look and feel
- Each topic gets its own accent treatment (booms green flare, duds red, buy blue, sell amber, waivers gold) and a different top-of-card graphic: projected-vs-actual bars, rating meter, rank-jump arrow or schedule strip, so posts are recognizable at a glance in a feed.
- The current fit-to-frame behavior, the BB Sports promotion footer and TikTok safe margins stay. Story and square both get tuned layouts.

## What I'll be honest about on the cards
- Booms/duds use the projection we saved before that game. If a player had none saved, the card falls back to his season average and labels it that way.
- Roster % is labeled as coming from other platforms until ours is big enough.
- Missing numbers are left off, never invented.

## Technical details
- `graphic-model.ts`: replace `graphicContext` with per-template builders (`boomDudContext`, `waiverContext`, `tradeContext`, `matchupContext`, `holdContext`, `playsContext`, `riserContext`, `playoffContext`, `deepDiveContext`), each returning a typed `{ headline, rating, sections, summaryInputs }`. Rename the `rankings` template to `plays` with a config migration so old saved graphics still load as "My plays of the week". Add `ratings: Record<id, 1..5 | 'hold'|'bench'|'move'>` to `graphicConfigSchema` (default empty), and drop `value` from the cards.
- Pre-game projections: add `projByWeek: Record<id, Record<week, number>>` to `LabIntel`, read from `player_projections_app` (and `player_projections` as fallback) in `lab-intel.server.ts` and the public snapshot build, scored for the selected preset. Snapshot payload size stays capped to skill players.
- New pure `graphic-summary.ts`: a deterministic first-person summary composer (seeded per player/template, phrase banks per topic, uses only available evidence), plus `suggestRating()`. Unit-tested.
- `graphic-players.tsx`: render per-topic section components; new small SVG charts for the deep dive (reusing lab-graphs helpers where possible).
- `graphic-builder.tsx`: per-player rating picker with topic labels, editable summary with Re-draft, and template rename.
- Tests: booms delta uses saved projection (for example 26.0 actual vs 17.4 projection = +8.6); fallback labels season average; waiver headline uses rostered %; old `rankings` configs parse as `plays`; summaries never mention missing fields; rating suggestions map to the right topic labels.
