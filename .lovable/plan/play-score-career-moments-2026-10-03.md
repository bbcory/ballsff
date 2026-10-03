# Play Score + Career Moments

## Why Moments looks empty today
Moments only come from games already saved in the app: this season, and so far only MLB, college football, NFL and NHL. NBA and older seasons have none, so most profiles show nothing.

## The idea, in two layers
1. **Play Score (0–10, one decimal)**: every play in every sport gets a small grade, similar in spirit to BB Score. A routine play scores about 1–2, a big play 5–7, and a historic play 9–10.
2. **Moments**: the plays and games with real context. A play or game becomes a Moment when its score or context crosses a bar. Examples:
   - SGA closing out the Pacers in Game 4 of the Finals, which would be a "Finals clutch takeover" Moment.
   - Game-winners, walk-offs, overtime winners, playoff 40-point games, records and career highs.

## How a Play Score is built
Each play starts from what happened, and its context adds weight:
- **Base value:** what the play was, rated per sport. For example, a dunk is lower than a go-ahead three, which is lower than a buzzer-beater. In football, a 3-yard run is lower than a 40-yard touchdown. A home run outweighs a single.
- **Clutch time:** late in the game, a close score, a lead change or tie, or the game-winner.
- **Win chance swing:** how much the play moved the win chance. This uses the win-chance model we already have.
- **Playoff stakes:** regular season < first round < conference finals < Finals. Elimination games and series clinchers add more.
- **Records and milestones:** a career high, a franchise or league record, or a round-number milestone reached on this play.

Scores are capped and set per sport so that a 9+ stays rare.

## Game Moments (beyond single plays)
Some Moments are about a whole stretch or game, not one play:
- **Clutch takeover:** a player scores or produces most of his team's points late in a close game.
- **Playoff performances:** big stat lines, scaled up by the stakes.
- **Streaks and milestones:** what we already detect today, now weighted by context.

Each Moment gets a title, the stakes ("NBA Finals · Game 4 · 4th qtr"), a stat line, a Play Score and a short "why it matters".

## Full career history, loaded on demand
- The first time someone opens a player's Moments, we look up that player's career game list, playoffs included, and grade those games in the background.
- Older seasons are graded from each game's final box score and play-by-play. They are then saved once per game, so later opens are instant.
- Playoff games are graded first so the best moments show up fastest. Regular seasons fill in after that.
- The profile shows "Building career moments…" with progress, never an endless spinner.
- Shared games are reused: once a game is graded, every player in it benefits.

## Where it shows
- **Player profile, Moments tab:**
  - Career Top 10 plays by Play Score.
  - Signature Moments (playoffs and clutch first).
  - Filters: Playoffs / Regular season / This season.
  - Tap any item for the detail sheet with links to the game.
- **Play cards:** a small Play Score badge on each live and past play. It only appears at about 3+ so routine plays stay clean. The top plays get the existing moment styling.
- **Scores home:** a compact "Top moments today" rail across all sports, ranked by Play Score.

## Sports covered
NFL, NCAAF, NBA, NCAAM, NCAAW, MLB, NHL, soccer and UFC, each with its own base values. UFC grades strikes, knockdowns, takedowns and finishes, with title-fight stakes. History depth depends on what the free feed has: older seasons in some college sports or UFC may have only box scores, not every play.

## Rules
- No cash or betting language, and no rewards. Display only.
- Admins can turn a rule off or adjust its weights in the existing Moments admin panel.
- If the data feed is unclear about a play's athlete or context, we skip the Moment rather than guess.

## Technical details
- Add a `play_score numeric` column to `game_plays`, and add `play_score`, `stakes jsonb`, `context_tags text[]` and `is_postseason` to `sport_moments`.
- A new table, `player_moment_backfill`, tracks each player's progress (sport, athlete, seasons done, status, lease). It is public-read and server-write, with grants and row-level security in the same migration.
- Each game is graded once into a new table, `graded_games` (sport, competition, game id, graded_at). This is separate from `sport_games` so Stubs' rule against backfilling old games still holds.
- The rules live in `src/lib/play-score.ts`: per-sport base tables plus multipliers for clutch, win-chance swing, stakes and records. The live grading path and the history grading path both use these same rules. They come with unit tests.
- Live: the scheduled score refresh grades new plays incrementally.
- History: a bounded job (`runJob` with a lease) pulls the ESPN athlete game log and per-event summaries, playoffs first, a few games per pass. Stakes come from the event's season type and series notes. Win-chance swing comes from the existing win-probability model or ESPN win probability when available.
- New server functions for career top plays, signature moments, backfill status and the daily top moments. All are indexed by sport, athlete, play score and date.
- Record the play-score architecture in AGENTS.md.

## Validation
- Unit tests for each sport's base values and modifiers, near-misses, and that the score stays within 0–10.
- Replay known games, such as the 2025 Finals Game 4, and confirm the SGA clutch takeover ranks near the top.
- Check on a phone-sized screen that profiles load progressively, and that play-card badges and the home rail don't crowd anything.
