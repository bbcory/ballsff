/** Gameday without another person: a game against the computer, practice, how to play and your controls. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { JumpInExhibition } from "@/components/rebuild/gameday/exhibition";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { HowToPlay } from "@/components/rebuild/gameday/how-to-play";
import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpSettings, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { LastShot } from "@/components/rebuild/nba/gameday/last-shot";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { HoopSettings, useHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { drillSave } from "@/lib/rebuild/drill";
import { randomOpponent } from "@/lib/rebuild/exhibition";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave } from "@/lib/rebuild/season";
import { loadPack } from "@/lib/rebuild/store";
import { Loading } from "./loading";
import { Sheet } from "./parts";
import type { Start } from "./play";

const HOOP_HOW: [string, string][] = [
  ["Shoot", "Hold SHOOT. A bar fills beside your player: let go when it turns gold (the button turns gold too), green is good. Better shooters get a wider gold band and more out of a perfect release. Close to the rim it's a lay-up or a dunk."],
  ["Pass", "PASS goes to the man with the white ring: point the stick at someone to pick him, or tap the man you want. A green ring means he's open. You become whoever catches it."],
  ["Move the ball", "Teammates cut to the rim, the passer often cuts too, and quick passes leave the defense a step behind. An open catch-and-shoot after good passes is the best jumper in the game. Hit a cutter with a step on his man and it's an alley-oop."],
  ["On fire", "Three makes in a row by one player and he's on fire until he misses: a little faster, a little better, easier timing."],
  ["Beat your man", "MOVE is a dribble move, picked by the stick: sideways is a crossover, at the rim is a blow-by, away from it is a step back, no stick is a hesitation. You get a burst of speed out of it. Go against the way he's leaning. The number on the button is his handle: high goes further and faster, low can lose it. Mash it and you lose the ball."],
  ["Defense", "Stay in front with the stick. CONTEST puts your hands up, and jumps when a shot is going up. STEAL when the ball is loose: mid-move or just caught. Mash it and you foul. SWITCH takes the man on the ball; tap any teammate to take him instead."],
  ["Calls", "The cards on the left run a play for you, or change your defense."],
  ["Leaving", "Hold the phone sideways. A back swipe pauses, and Leave game is the way out."],
];

/** The arcade game against the computer (docs/arcade-gameplay-basketball.md). Two phones still play the other way. */
const HOOP_ARCADE: [string, string][] = [
  ["Defense", "Against the computer, watch the buttons. Green means it's coming, gold means now. STEAL on gold strips him or jumps the pass. BLOCK on gold gets a hand on the shot. If it stays green, he's faking. Press too soon and he goes by you. On defense, SWITCH changes your man. Against the computer you get the one in the best spot. Tap again for the next one. Tap a teammate to take him instead."],
  ["Shut him down", "An arrow on the floor shows which way he's about to go. Push the stick the same way and you stop him cold, with the ball there to take. Push the other way and you're beaten."],
  ["Heat", "Blocks, steals, dunks, threes and stops fill the bar under your score. Fill it and your whole team is on fire for 15 seconds. When you're behind, it fills faster. A steal or a block puts out most of theirs."],
];

/** Arcade: the right thumb swipes (the start; buttons are a setting), and the plays are behind a button. What these rows say instead. */
const HOOP_ARCADE_ROWS: Record<string, string> = {
  Pass: "Tap the man you want and the ball goes to him. Tap the floor and the man with the white ring gets it. A green ring means he's open. You become whoever catches it.",
  "Beat your man": "Swipe anywhere on the right half: up attacks the basket, sideways is a crossover, down is a step back. You get a burst of speed out of it. Go against the way he's leaning. Mash it and you lose the ball. (Prefer buttons? They're in Controls.)",
  Calls: "Tap Plays or Defense at the top left to run a play for you, or change your defense.",
};

const ParkPlay = lazy(() => import("@/components/park/play").then((m) => ({ default: m.ParkPlay })));
const FootballPark = lazy(() => import("@/components/park/football/page").then((m) => ({ default: m.FootballPark })));

export function Solo({ start, onClose, onPractice }: { start: Exclude<Start, { kind: "search" }>; onClose: () => void; onPractice: () => void }) {
  if (start.kind === "park")
    return (
      <Suspense fallback={null}>
        {start.sport === "nfl" ? <FootballPark onClose={onClose} /> : <ParkPlay onClose={onClose} />}
      </Suspense>
    );
  if (start.kind === "controls") return start.sport === "nfl" ? <BallControls onClose={onClose} /> : <HoopControls onClose={onClose} />;
  if (start.kind === "how") {
    if (start.sport === "nfl") return <HowToPlay onClose={onClose} onPractice={onPractice} />;
    return (
      <Sheet title="How to play" onClose={onClose}>
        <dl className="grid gap-3">
          {(arcadeOn() ? HOOP_HOW.flatMap((row): [string, string][] => (row[0] === "Defense" ? HOOP_ARCADE : [[row[0], HOOP_ARCADE_ROWS[row[0]] ?? row[1]]])) : HOOP_HOW).map(([t, x]) => (
            <div key={t}>
              <dt className="font-display text-xl leading-tight">{t}</dt>
              <dd className="text-[15px] leading-snug">{x}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={onPractice} className="rx-cta mt-5">
          Try it on the practice court
        </button>
      </Sheet>
    );
  }
  if (start.sport === "nba" && start.kind === "drill") return <LastShot team={start.team} onClose={onClose} />;
  if (start.sport === "nba") return start.kind === "cpu" ? <NbaPractice open="game" team={start.team} foe={start.foe} onClose={onClose} /> : <NbaPractice team={start.team} onClose={onClose} />;
  return <Ball start={start} onClose={onClose} />;
}
function Ball({ start, onClose }: { start: Extract<Start, { kind: "cpu" | "practice" | "drill" }>; onClose: () => void }) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [bad, setBad] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => void loadPack().then(setPack, () => setBad(true)), [tries]);
  const field = useMemo(() => (pack && start.kind === "practice" ? newSave(pack, start.team, 0, 7) : null), [pack, start]);
  if (!pack) return <Loading bad={bad} onClose={onClose} onRetry={arcadeOn() ? () => (setBad(false), setTries((n) => n + 1)) : undefined} />;
  if (start.kind === "drill") return <Drill pack={pack} team={start.team} onClose={onClose} />;
  return field ? <JumpInPractice save={field} onClose={onClose} /> : <JumpInExhibition pack={pack} team={start.team} foe={start.kind === "cpu" ? start.foe : undefined} onClose={onClose} />;
}
/** The two-minute drill (lib/rebuild/drill.ts): one drive, then "Again" deals another. Nothing is kept. */
function Drill({ pack, team, onClose }: { pack: RebuildPack; team: number; onClose: () => void }) {
  const deal = () => {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    return { seed, save: drillSave(pack, team, randomOpponent(pack, team, seed), seed) };
  };
  const [drive, setDrive] = useState(deal);
  const live = useRef(drive.save);
  live.current = drive.save;
  const [, setTick] = useState(0);
  return <JumpInGame key={drive.seed} save={live.current} update={(fn) => (fn(live.current), setTick((x) => x + 1))} onClose={onClose} openBox={onClose} exhibition={{ onAgain: () => setDrive(deal()) }} />;
}
/** The scroll for short screens: true = both looks, false = the new look only. */
const EVERYBODY: boolean = true;
function BallControls({ onClose }: { onClose: () => void }) {
  const [p, set] = useJumpPrefs();
  return (
    <div className="rx-sheet-back" onClick={onClose}>
      <div className={`w-full pb-[calc(0.75rem+var(--safe-bottom,0px))] ${EVERYBODY || arcadeOn() ? "max-h-[100dvh] overflow-y-auto overscroll-contain pt-[var(--safe-top,0px)]" : ""}`} onClick={(e) => e.stopPropagation()}>
        <JumpSettings prefs={p} update={set} onClose={onClose} />
      </div>
    </div>
  );
}
function HoopControls({ onClose }: { onClose: () => void }) {
  const [p, set] = useHoopPrefs();
  return (
    <Sheet title="Controls" onClose={onClose}>
      <HoopSettings prefs={p} update={set} />
    </Sheet>
  );
}
