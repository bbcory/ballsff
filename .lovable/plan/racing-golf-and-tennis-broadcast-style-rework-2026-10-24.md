# Racing, golf and tennis: broadcast-style rework

## Bug fixes first
- **Tennis Singles/Doubles switch:** the event page always reloads the first draw (Singles), whichever tab you tap. Make it load the draw you pick.
- **Golf "not available":** the Standings tab asks for golf standings, and our feed doesn't have them, so you see an error message. Replace that tab with a **FedEx Cup / Race to CME** points list if a free feed has it. If it doesn't, change the tab to **Season** (season winners, majors, money/points leaders where the feed has them), so it never shows a dead end.
- Check every tab for all four sports, with each series/tour, and fix any other empty or broken states.

## Look: TV broadcast
- Bold scorebug-style headers, team/manufacturer colors, car numbers and flags as badges, big numbers, ticker strips, and leaders/positions that animate when they change.
- The same structure for all four sports, so they feel like one product:

```text
[ Live status bar: LIVE / countdown / flag / round / lap ]
[ Top 3 spotlight: photos, score/gap, movement ]
[ Venue card: track / course / court + weather ]
[ Tabs: Leaderboard | Feed | Stats | Info ]
```

## Scores event list
- One big featured card for the event that's live (or next up), with the leader, status and a countdown.
- Compact rows below for the rest of the schedule, plus recent results.

## Top of every event page
- **Live status:** a big LIVE / countdown / final banner. Racing shows lap X of Y and the current flag; golf shows the round and the cut; tennis shows matches in progress.
- **Top 3 spotlight:** headshots, the score or gap, and position changes.
- **Venue card:** track length, banking or turns and laps; course par and yardage; or court surface and draw size.
- **Weather:** temperature, wind and rain chance from Open-Meteo at the venue, using the venue's coordinates or name.

## Sport detail
- **NASCAR / F1**
  - Car number and team color on every row.
  - A flags and cautions timeline (green, yellow, red, safety car, stage ends).
  - A live championship-points-impact column showing points if the race ended now, built from the official points rules.
  - A chart of positions lap by lap.
  - Stat leaders: fastest lap, most laps led, most spots gained.
- **Golf**
  - A hole-by-hole course strip with par and yardage, and scoring average per hole where the feed has it.
  - Tee times and groupings.
  - The live projected cut with movers and a "bubble" group.
  - Player stats (driving distance, greens in regulation, putts) only where the feed has them.
  - A round-by-round chart.
- **Tennis**
  - A full draw / bracket view, round by round.
  - Match stats (aces, double faults, break points) only where the feed has them.
  - Live rankings movement: current rank and projected gain or loss.

## Player / driver profile cards
- Tap anyone to open a sheet: photo, season stats, results this season, recent form, and past results at this event.

## Past winners and records
- Each event shows recent champions and event records (lap, score or margin) where the source has them.

## Data honesty
- Any stat the feed doesn't give is left out. Nothing is estimated or invented.
- If a section would be empty, it's hidden. No "not available" placeholders.

## Technical details
- Extend `event-sports.server.ts` with:
  - weather lookup
  - golf hole stats and tee times (ESPN leaderboard/`playersummary`)
  - NASCAR flag and lap-times feeds
  - OpenF1 `race_control` and `position` data, plus team colors
  - ESPN tennis draws and match summaries
  - season points/rankings
  - past winners from the schedule history
- New UI modules under `src/components/live/event/`: broadcast header, featured card, venue/weather card, charts using the existing chart kit, profile sheet, draw view.
- Server-side caching stays as it is. Live data refreshes only while a page is open.
- Add tests for tennis session selection, points-impact math and cut-line math.
- Check everything on a phone-size screen for all four sports.
