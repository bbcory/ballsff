import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";

import { PlayRow, type LivePlay } from "@/components/live/play-row";
import { Button } from "@/components/ui/button";
import type { SportKey } from "@/lib/sports-config";

const samples: Array<{ sport: SportKey; label: string; away: string; home: string; play: LivePlay }> = [
  { sport: "nfl", label: "NFL", away: "CIN", home: "BAL", play: { sequence: 1, period: 4, periodLabel: "4th", clock: "2:14", team: "CIN", playType: "Passing Touchdown", text: "Joe Burrow completes deep right for a 32-yard touchdown.", isScoring: true, isTurnover: false, awayScore: 27, homeScore: 24, athleteName: "Joe Burrow", athleteRole: "QB", downDistance: "3rd & 7", yardLine: "BAL 32" } },
  { sport: "ncaaf", label: "CFB", away: "TEX", home: "UGA", play: { sequence: 2, period: 3, periodLabel: "3rd", clock: "8:42", team: "TEX", playType: "Rush", text: "Quarterback keeper breaks outside for a 21-yard gain and a first down.", isScoring: false, isTurnover: false, awayScore: 17, homeScore: 14, athleteName: "M. Williams", athleteRole: "QB", downDistance: "2nd & 4", yardLine: "UGA 38" } },
  { sport: "nba", label: "NBA", away: "NYK", home: "BOS", play: { sequence: 3, period: 4, periodLabel: "4th", clock: "0:18", team: "NYK", playType: "Jump Shot", text: "Jalen Brunson makes a 27-foot three-pointer from the left wing.", isScoring: true, isTurnover: false, awayScore: 108, homeScore: 107, athleteName: "Jalen Brunson", athleteRole: "PG", shootingPlay: true, shotMade: true, shotDistance: 27, scoreValue: 3, assistName: "Mikal Bridges" } },
  { sport: "ncaam", label: "Men’s CBB", away: "DUKE", home: "UNC", play: { sequence: 4, period: 2, periodLabel: "2nd", clock: "1:06", team: "DUKE", playType: "Dunk", text: "Cooper Flagg finishes a fast-break dunk through contact.", isScoring: true, isTurnover: false, awayScore: 76, homeScore: 73, athleteName: "Cooper Flagg", athleteRole: "F", shootingPlay: true, shotMade: true, shotDistance: 1, scoreValue: 2 } },
  { sport: "ncaaw", label: "Women’s CBB", away: "SC", home: "UCONN", play: { sequence: 5, period: 4, periodLabel: "4th", clock: "0:42", team: "UCONN", playType: "Jump Shot", text: "Guard knocks down the corner three to take the lead.", isScoring: true, isTurnover: false, awayScore: 69, homeScore: 71, athleteName: "A. Morgan", athleteRole: "G", shootingPlay: true, shotMade: true, shotDistance: 23, scoreValue: 3 } },
  { sport: "mlb", label: "MLB", away: "NYY", home: "BOS", play: { sequence: 6, period: 8, periodLabel: "8th", clock: "", team: "NYY", playType: "Home Run", text: "Aaron Judge homers to left on a 96.3 mph four-seam fastball. Count 1-2.", isScoring: true, isTurnover: false, awayScore: 5, homeScore: 3, athleteName: "Aaron Judge", athleteRole: "RF" } },
  { sport: "nhl", label: "NHL", away: "NYR", home: "BOS", play: { sequence: 7, period: 3, periodLabel: "3rd", clock: "1:28", team: "NYR", playType: "Goal", text: "Artemi Panarin scores on a 31-foot wrist shot during the power play.", isScoring: true, isTurnover: false, awayScore: 3, homeScore: 2, athleteName: "Artemi Panarin", athleteRole: "LW", assistName: "Adam Fox" } },
  { sport: "soccer", label: "Soccer", away: "ARS", home: "LIV", play: { sequence: 8, period: 2, periodLabel: "2nd", clock: "78'", team: "ARS", playType: "Goal", text: "Bukayo Saka scores with a left-footed shot into the far corner.", isScoring: true, isTurnover: false, awayScore: 2, homeScore: 1, athleteName: "Bukayo Saka", athleteRole: "RW", assistName: "Martin Ødegaard" } },
  { sport: "ufc", label: "UFC", away: "LEE", home: "CRUZ", play: { sequence: 9, period: 3, periodLabel: "Round 3", clock: "1:44", team: "LEE", playType: "Knockdown", text: "Jordan Lee lands a right hand and scores a knockdown.", isScoring: false, isTurnover: false, awayScore: 0, homeScore: 0, athleteName: "Jordan Lee", athleteRole: "Lightweight" } },
];

export function LiveAnimationSampler() {
  const [active, setActive] = useState(0);
  const [replay, setReplay] = useState(0);
  const sample = samples[active];
  if (!sample) return null;

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-base font-bold uppercase">Live animation preview</h2>
          <p className="text-[11px] text-muted-foreground">Choose a sport, then replay its fresh-play motion.</p>
        </div>
        <Button variant="outline" size="icon" onClick={() => setReplay((value) => value + 1)} aria-label="Replay animation">
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {samples.map((item, index) => (
          <Button key={item.sport} variant={index === active ? "default" : "ghost"} size="sm" className="h-7 shrink-0 px-2 text-[10px]" onClick={() => { setActive(index); setReplay((value) => value + 1); }}>
            {item.label}
          </Button>
        ))}
      </div>
      <div className="bg-background/60 p-3">
        <ol key={`${sample.sport}-${replay}`}>
          <PlayRow sport={sample.sport} play={sample.play} home={sample.home} away={sample.away} logoFor={() => ""} latest />
        </ol>
        <Button className="mt-2 w-full" size="sm" onClick={() => setReplay((value) => value + 1)}>
          <Play className="h-3.5 w-3.5" /> Replay {sample.label}
        </Button>
      </div>
    </section>
  );
}