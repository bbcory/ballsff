# Push notification audit + fill in the gaps

## What's already working

Every alert runs through one place that checks the person's settings and quiet hours before sending. Wired up today:

- League chat, @mentions, direct messages
- Trade proposed / accepted / rejected / cancelled / vetoed / commissioner-processed
- Waiver claims won and lost
- Add/drop of a player on your watchlist
- Breaking player news and injuries (for players you follow)
- Live game alerts: kickoff, scoring plays, close game, final (for games/teams you follow)

## What's built but never actually fires

These have send code written but nothing calls them, so they never reach anyone:

- **Draft clock** — "you're on the clock" and "you're up next"
- **Lineup reminders** — empty slot, bye-week starter, inactive starter
- **Matchup results** — your final score for the week
- **Commissioner announcements**

## What's missing entirely

- Draft starting soon / draft has begun, and draft complete (recap ready)
- Weekly rollover: new matchup set, weekly recap posted
- Playoff alerts: clinched a spot, eliminated, playoff matchup set, champion crowned
- Trade offer expiring soon, and league trade-review/veto window opening
- Your Daily Five results: locked reminder before first game, and final standing
- Game of the Week announced by the commissioner
- Someone joins your league / a new season starts

## Making the wording better

Right now a lot of alerts are flat ("Trade update", "Final score"). Every alert gets rewritten to name the people, players and numbers, while staying short enough to read on a lock screen. Examples:

| Now | After |
| --- | --- |
| Trade update / "Your trade was accepted." | **Griffin accepted your trade** — You get Trey McBride, Khalil Shakir |
| Waiver claim won / "You picked up X." | **Waiver won: Jaylen Wright** — $17 of your budget, now on your bench |
| Final score | **You won 128.4 – 112.7** — Big Balls, Week 3 vs Jaidan |
| You're on the clock | **You're on the clock — Round 4, Pick 7** — 1:30 left, Bijan Robinson is your top queued pick |
| Watched player dropped | **Rome Odunze was dropped** — Free agent in Big Balls, add him before someone else |
| Breaking news | **Bijan Robinson — questionable (ankle)** — Limited in practice Friday, game-time decision |

Rule of thumb: title says who/what in a few words, body adds the one detail that makes you act. No paragraphs, no raw IDs, no "a team did a thing."

## New settings toggles

The notification settings screen grows a few switches so nothing is forced on people: Daily Five results, playoffs, draft reminders (separate from the clock), and weekly recap. Everything defaults on except general league chat, same as today.

## Technical notes

- New event helpers in `src/lib/notify.server.ts`, all going through the existing `notify()` preference/quiet-hours gate. No new send path.
- Hook points: `makePick`/`autopickNow` in `engine.functions.ts` (draft clock + next-up), `recap.server.ts` (recap posted + matchup results), `playoffs.server.ts` `maintainPlayoffs` (seeding/elimination/champion), `daily-picks.server.ts` (lock reminder + results), `league.functions.ts` (announcements, Game of the Week, joins), a lineup-check sweep called from the existing `refresh-scores` hook.
- Messages get a shared builder so player names, scores, team names and week numbers are pulled once and formatted consistently.
- Migration adds the new preference columns with sensible defaults; existing rows keep their current choices.
- Each send stays fire-and-forget (`.catch()`) so a notification failure can never break a trade, pick, or score update. Repeating events (draft clock, lineup nudge, recap) are de-duplicated so nobody gets the same alert twice.
- No changes to fantasy rules, scoring, data providers, or the Firebase/Median setup you're finishing.

## On your side

Once your Firebase/Median step is done, everything here lands on the phone automatically — no further app changes needed.
