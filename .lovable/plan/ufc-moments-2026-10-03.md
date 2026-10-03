# UFC Moments

UFC has no play-by-play in the feed, so instead of grading plays we grade each **fight** as a whole on the same 0-10 Play Score scale. A fighter's Moments tab then shows their best fights and their signature nights.

## What a fighter's Moments will show
- **Top fights** list (like top plays): e.g. "R1 0:13 KO vs Opponent — 9.8".
- **Signature fights**: titled "Title-winning finish", "Title defense", "Comeback finish", "Upset win", "Fight of the night-style war" (close, high-volume decisions).
- Filters reuse the existing ones: Career / Title fights / Regular / This year.
- Today's best fights also appear in the Scores home rail on fight nights.

## How a fight is graded (0-10)
- Base by result: KO/TKO highest, then submission, then split/unanimous decision; losses score low and never become signature fights.
- Speed bonus: earlier finishes score more (first-minute KO near the top).
- Stakes: title fight bonus, main event bonus, five-round fights weighted up.
- Comeback: won after losing earlier rounds or being knocked down (when the fight stats show it).
- Dominance: strike/takedown differential from the fight stats.
- Upset: bonus when the winner was the clear underdog, only if the feed shows it — never shown as betting info.

## Loading
Same as other sports: built on demand the first time a fighter's profile is opened, newest and title fights first, with the progress bar. Nothing bulk-loaded.

## Limits
- Very old fights with missing stats get a simpler grade (result, round, time, title only).
- "Performance of the Night"-style bonuses aren't in the feed, so they won't be shown.

## Technical details
- `play-score.ts`: add `computeFightScore({ method, round, time, scheduledRounds, title, mainEvent, comeback, strikeDiff, underdog })`, tags reuse existing format.
- `career-moments.server.ts`: UFC branch in `listCareerGames` (fighter event history from ESPN athlete eventlog) and `gradeGame` (read competitors, status/result detail, round/clock, fight stats from summary); write one `scored_plays` row per fighter per fight (sequence = bout id) and `signature_games` for qualifying wins. No schema changes.
- `topPlaysToday`: include UFC fights completed in the last 20 hours from stored events.
- `career-moments.tsx`: UFC labels ("Top fights", "Title fights" filter).
- Tests for `computeFightScore` ordering (quick R1 title KO > late decision > loss).
