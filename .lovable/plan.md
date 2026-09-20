# Richer live field views

Make the little field graphic on a live game screen the best part of the screen — more information, more life — without pushing the plays further down. Every sport keeps the same height it has today; the extra detail comes from packing the strip better and from one optional tap-to-open larger view.

## The rule that governs all of it

The plays stay where they are. The situation strip may not grow taller than it is now on a 390px phone. Anything that would add height goes into the drive strip (a single 14px row) or behind a tap. I'll check each sport on a phone-sized screen before calling it done.

## Football (NFL, and college football)

The field itself:
- The ball animates from the old spot to the new one as each play lands, instead of jumping.
- The current drive is drawn behind the ball as a faint trail from where the drive started, so you can see how far they've come at a glance.
- Scores, turnovers and first downs flash the field briefly — a short pulse, not a party.
- Red zone shading and the first-down line stay, tightened up so they read at a glance.

Under the field, replacing the current single line of text with the same amount of height:
- **Win chance bar** — a thin two-colour bar with both team codes and the home team's live percentage. It shifts when the number changes.
- **Drive story strip** — one row of small ticks, one per play of the current drive: green for a gain, red for a loss, a marker for first downs, penalties and scores. Tap a tick to read that play. Tap the strip header to open the whole drive.

The ball carrier already shows in the last-play line; that stays.

## Basketball (NBA, NCAAM, NCAAW)

A live half-court replaces the flat period table as the visual anchor:
- Every shot of the game plotted as it happens, makes filled and misses hollow, the newest shot pulsing briefly.
- Colour by team, with a faint hot-zone tint where a team is shooting well.
- The period table and on-court row move into the same footprint as a tighter row beneath it.

## Hockey (NHL)

A proper rink instead of the oval:
- Blue lines, centre red line, face-off circles, creases and goals drawn to shape.
- Shots plotted for the game, goals marked differently, the last play pulsing.
- Power play shown as a tinted attacking zone with the strength and time remaining.

## Baseball (MLB)

The diamond grows into a small field view:
- Runners shown on the bases they occupy, home plate marked.
- Hit spray chart for the game — where balls in play have landed — on the outfield.
- The pitch strike-zone plot stays exactly as it is next to it.

## Liveliness

Middle setting: movement is smooth and noticeable, flashes are brief and only fire on scores, turnovers and goals. No looping animation, no bouncing, nothing that keeps moving when nothing is happening. Everything respects the phone's reduce-motion setting.

## Technical notes

- `src/components/live/field-map.tsx` gains real rink and diamond renderers alongside the football field, all driven by the play coordinates already stored on `game_plays` (`coord_x`, `coord_y`, `start_pct`, `end_pct`, `shooting_play`, `shot_made`, `shot_distance`).
- Shot/spray/drive layers read from the plays the game screen already loads, so no new per-play fetching.
- Win probability is not stored anywhere today. I'll add it to the live situation fetch from the same ESPN summary call the screen already makes, cache it on the game row, and fall back to hiding the bar when the feed doesn't publish it (it is missing for some college games).
- `src/components/live/situation.tsx` is reorganised per sport so the new layers replace existing rows rather than stacking on top of them; the `SituationPanel` contract stays the same.
- Reduce-motion is handled with a CSS media query so animation is disabled system-wide when the user asks for it.

## Order of work

1. Football: animated ball, drive trail, drive story strip.
2. Win chance: fetch, store, bar under the football field.
3. Basketball live court.
4. Hockey rink.
5. Baseball field with spray chart.
6. Phone-size pass on all five, confirming the plays sit where they do today.
