/**
 * Rebuild NBA · Gameday — playing tonight's franchise game. The engine carries the game to your stretches, you play
 * them on the same screen as every other game, and the real 48-minute result is booked (lib/rebuild/nba/play/
 * franchise.ts has the rules). Leaving at any point hands the rest to your bench; the game can't be replayed.
 */
import type { Earlier } from "./half";
import { AfterShow, Lines } from "./after-show";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { userGameToday } from "@/lib/rebuild/nba/season";
import { bookPlayed, PlayedGame, startPlayed } from "@/lib/rebuild/nba/play/franchise";
import { BX } from "@/lib/rebuild/nba/types";
import { lastOf } from "@/lib/rebuild/nba/live";
import { GameScreen, isCovered, isPaused, usePause } from "../../gameday/sideways";
import type { NbaUpdate } from "../use-nba-save";
import type { CourtKit } from "./court3d";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { flowOn, guardOn, playsOn, stuntsOn } from "./arcade-hud";
import { NbaPractice, type OnlineGame } from "./practice";
import { LEVEL_EASE, readHoopPrefs } from "./prefs";

const STEP = 1 / 60;
const kit = (save: NbaSave, t: number): CourtKit => {
  const x = save.teams[t]!;
  return { c: x.c, c2: x.c2, ab: x.ab, city: x.city, name: x.n };
};
const qName = (q: number) => (q > 4 ? (q > 5 ? `overtime ${q - 4}` : "overtime") : (["the first", "the second", "the third", "the fourth"][q - 1] ?? ""));
const clock = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

type Stage = "ready" | "play" | "final";

export function NbaFranchiseGame({ save, update, onClose, openBox }: { save: NbaSave; update: NbaUpdate; onClose: () => void; openBox: (id: number) => void }) {
  const ref = useRef<PlayedGame | null>(null);
  const kits = useRef<[CourtKit, CourtKit] | null>(null);
  const booked = useRef<number | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [n, setN] = useState(0);

  // One game per visit, marked live in the save before anything happens in it.
  useEffect(() => {
    if (ref.current) return;
    const g = userGameToday(save);
    let ok = false;
    update((s) => void (ok = startPlayed(s, arcadeOn())));
    if (!g || !ok) return onClose();
    const prefs = readHoopPrefs();
    const lv = LEVEL_EASE[prefs.level];
    const home = g.h === save.team;
    const game = new PlayedGame(save, g, prefs.amount, { ease: lv.ease, lift: home ? [0, lv.cpu] : [lv.cpu, 0], ...(arcadeOn() ? { arcade: true, byFt: true, flow: flowOn(), plays: playsOn(), stunts: stuntsOn(), guard: guardOn() } : {}) });
    kits.current = [kit(save, g.h), kit(save, g.a)];
    ref.current = game;
    // (The scene before it has said who plays: at the tip he goes straight in. Later in it the card still says what his bench did.)
    setStage(!game.carry() ? "final" : isCovered() && game.carried && game.carried.from[0] + game.carried.from[1] === 0 && !game.begun && game.carried.left >= 719 ? "play" : "ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const book = useCallback(() => {
    const game = ref.current;
    if (!game || booked.current !== null) return booked.current;
    update((s) => void (booked.current = bookPlayed(s, game)));
    return booked.current;
  }, [update]);

  // The game is over: book it once, then show it.
  useEffect(() => {
    if (stage === "final") book();
  }, [stage, book]);

  const leave = useCallback(() => {
    const game = ref.current;
    if (game && booked.current === null) {
      game.leave();
      const id = book();
      if (id !== null) return openBox(id);
    }
    onClose();
  }, [book, onClose, openBox]);

  const game = ref.current;
  const hoop = game?.hoop ?? null;
  const last = useRef<PlayedGame["hoop"]>(null);
  if (hoop) last.current = hoop;
  const shown = useMemo<OnlineGame | null>(() => {
    const sim = last.current;
    if (!game || !sim || !kits.current) return null;
    let acc = 0;
    let after = 0;
    let ended = false;
    return {
      sim,
      team: game.me,
      pad: null,
      kits: kits.current,
      quiet: true,
      alone: true,
      // (What the bench did before he came on, so halftime's numbers are the whole half.)
      before: () =>
        game.live.sim.sides.map((s) =>
          s.st.map((r, i) => ({ id: s.inp.pl[i]!.id, n: s.inp.pl[i]!.n, pts: r[BX.pts]!, fgm: r[BX.fgm]!, fga: r[BX.fga]!, tpm: r[BX.tpm]!, tpa: r[BX.tpa]!, orb: r[BX.orb]!, drb: r[BX.drb]!, ast: r[BX.ast]!, stl: r[BX.stl]!, blk: r[BX.blk]! })),
        ) as [Earlier[], Earlier[]],
      // (The engine has only carried it to his first stretch: nobody has seen its tip.)
      opening: game.carried && game.carried.from[0] + game.carried.from[1] === 0 && !game.begun && booked.current === null ? { key: `${save.seed}:${game.g.id}`, quarter: 720 } : undefined,
      note: "Franchise game",
      leaving: "Leaving sims the rest of the game, and that result stands.",
      final: () => sim.final(),
      frame(dt) {
        if (stage !== "play" || isPaused()) return;
        if (sim.phase === "final") {
          // Written down at the horn, before anything is shown: closing on a last miss doesn't give the game again.
          if (!after) (game.settle(), update((s) => game.keep(s)));
          // Let the last play breathe before the card comes up.
          after += dt;
          if (after < 1.6 || ended) return;
          ended = true;
          setStage(!game.over && game.carry() ? "ready" : "final");
          setN((v) => v + 1);
          return;
        }
        acc += dt;
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          sim.step();
          acc -= STEP;
        }
        if (acc > STEP) acc = 0;
        if (game.mark()) update((s) => game.keep(s));
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, stage, n]);

  if (!game || !stage || !kits.current) return <div className="fixed inset-0 z-50 bg-background" />;
  const e = game.live.sim;
  const [h, a] = kits.current;
  const c = game.carried;
  const won = game.over && (e.sides[game.me].score > e.sides[1 - game.me]!.score);
  const card = stage !== "play" && (
    <Card
      onLeave={leave}
      over={stage === "final"}
      title={stage === "final" ? (won ? "You won it" : "Final") : c && c.left >= 719 ? `Start of ${qName(c.q)}` : `${clock(c?.left ?? 0)} left in ${qName(c?.q ?? 1)}`}
      home={h}
      away={a}
      score={[e.sides[0].score, e.sides[1].score]}
      note={stage === "final" ? undefined : c && c.to[0] + c.to[1] > c.from[0] + c.from[1] ? `Your bench has had it since ${c.from[0] + c.from[1] === 0 ? "the tip" : `${c.from[0]}–${c.from[1]}`}. It's yours now.` : "It's yours now."}
      tops={([0, 1] as const).map((t) =>
        e.sides[t].st
          .map((r, i) => ({ r, p: e.sides[t].inp.pl[i]! }))
          .sort((x, y) => y.r[BX.pts]! - x.r[BX.pts]!)
          .slice(0, 3)
          .map(({ r, p }) => `${lastOf(p.n)} ${r[BX.pts]} pts, ${r[BX.orb]! + r[BX.drb]!} reb, ${r[BX.ast]} ast`),
      ) as [string[], string[]]}
      onGo={() => {
        if (stage === "final") {
          const id = book();
          if (id === null) onClose();
          else openBox(id);
        } else setStage("play");
      }}
    />
  );
  if (!shown) return <GameScreen className="bg-background text-foreground">{stage === "final" ? <AfterShow bare>{card}</AfterShow> : card}</GameScreen>;
  return <NbaPractice onClose={leave} online={{ ...shown, over: card ? (stage === "final" ? <AfterShow>{card}</AfterShow> : card) : undefined, won: stage === "final" && e.sides[0].score > e.sides[1].score }} />;
}

function Card({ title, note, home, away, score, tops, over, onGo, onLeave }: { title: string; note?: string | undefined; home: CourtKit; away: CourtKit; score: [number, number]; tops: [string[], string[]]; over: boolean; onGo: () => void; onLeave: () => void }) {
  const pause = usePause(onLeave);
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 p-3">
      <div className="w-[min(540px,94%)] border border-border bg-background p-4">
        <div className="text-center font-display text-2xl leading-none">{title}</div>
        <div className="mt-3 grid grid-cols-2 gap-4">
          {([home, away] as const).map((k, t) => (
            <div key={k.ab} className={t ? "text-left" : "text-right"}>
              <div className="truncate text-xs font-bold text-muted-foreground">{k.name}</div>
              <div className={`font-display text-5xl leading-none tabular-nums ${score[t]! >= score[1 - t]! ? "" : "text-muted-foreground"}`}>{score[t]}</div>
              <div className="mt-1.5 text-[11px] leading-snug text-muted-foreground"><Lines lines={tops[t]!} /></div>
            </div>
          ))}
        </div>
        {note && <p className="mt-3 text-center text-xs text-muted-foreground">{note}</p>}
        <div className="mt-3 flex gap-2">
          {!over && (
            <button type="button" onClick={pause} className="h-11 border border-border px-4 text-sm font-semibold">
              Leave
            </button>
          )}
          <button type="button" onClick={onGo} className="h-11 flex-1 bg-primary text-sm font-semibold text-primary-foreground">
            {over ? "Box score" : "Take the floor"}
          </button>
        </div>
      </div>
    </div>
  );
}
