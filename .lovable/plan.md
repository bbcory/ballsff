# Full-week win chance timeline

Right now a reading is only saved when someone opens the league scoreboard, so the graph has gaps — nothing gets recorded overnight, on quiet weekdays, or while you're not in the app. The goal is a continuous line from the moment the new week opens through the Monday night finish.

## What changes

1. **Automatic hourly readings.** A scheduled job takes a snapshot of every matchup in every league once an hour, whether or not anyone is in the app. During live game windows (Thursday night, Sunday, Monday night) it captures every 10 minutes so big swings — your guy going 20 over projection — show up as a real move, not a straight line between hours.

2. **A reading the moment the week opens.** When the new week rolls over, each matchup gets a baseline point (your 128 vs their 124) so the chart always starts at the week's opening projection.

3. **Time axis that reads correctly across days.** The bottom axis shows day-of-week for quiet stretches (Tue, Wed, Thu) and clock time once games are on (Sun 1:15p). Ticks are spaced by real elapsed time rather than by point index, so a dense game-day burst doesn't squash the earlier days.

4. **Game-window markers.** Light vertical markers on the chart for Thursday kickoff, Sunday early/late windows, and Monday night, so it's obvious which changes came from roster/matchup drift versus actual scoring.

5. **Better tooltip.** Tapping/hovering a point shows date + time, win chance, both projected finishes, and both live scores, plus a short read of what moved ("projection changed", "points scored").

6. **Summary row update.** Opening chance, current, high, low, and biggest single swing.

## Technical notes

- New public cron route `src/routes/api/public/win-history-tick` with a shared-secret header check; iterates active leagues, resolves the current week, rebuilds each scoreboard, and writes snapshots.
- pg_cron schedules it every 10 minutes; the handler itself decides whether to persist based on window (hourly off-window, 10-minute in-window) rather than the current fixed 4-minute throttle.
- `recordWinHistory` gains a `minGapMs` argument so app-triggered and cron-triggered captures share one path; it also dedupes so a point isn't written twice when both fire.
- `getWinHistory` keeps returning oldest-first; the 500-row cap is raised and old rows outside the current week are pruned by the same job.
- Chart switches its X axis to a numeric time scale (`type="number"`, `scale="time"`) with a custom formatter, and adds `ReferenceLine` markers for kickoff windows.
