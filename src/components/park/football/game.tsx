/**
 * Park football · the screen: five on five in the Lot, one man all game (lib/park/football/lot/game.ts keeps the game; this draws it).
 * It is the Jump In field (rebuild/gameday PlayField) with its one-man add-on switched on, as football's career uses it. Between plays:
 * four big buttons and who throws, never a play book. First version: nothing wild, no friends, the computer's eight teams.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { kitFor, kitForDefense } from "@/components/rebuild/gameday/draw";
import { PlayField } from "@/components/rebuild/gameday/play-field";
import { GameScreen as Screen } from "@/components/rebuild/gameday/sideways";
import { LotGame, type LotCall, type LotDown } from "@/lib/park/football/lot/game";
import type { ParkPlay } from "@/lib/park/football/plays";
import type { Player, Team } from "@/lib/rebuild/types";

const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" };
const HOW: Record<ParkPlay["id"], string> = { cross: "Two cut across the middle", deep: "Two go long, one sits", flood: "Three to one side", pitch: "A toss outside, to you" };
type Stage = "call" | "play" | "after" | "try" | "over";

export function LotFootball({ team, seed, me, onLeave }: { team: string; seed: number; /** His own football player; left out, a stand-in. */ me?: Player | undefined; onLeave: () => void }) {
  const game = useMemo(() => new LotGame(team, seed, me), [team, seed, me]);
  const [stage, setStage] = useState<Stage>("call");
  const [now, setNow] = useState<LotDown | null>(null);
  /** Who throws when it is his team's ball: kept from play to play, his to change. */
  const [mine, setMine] = useState(true);
  const [, redraw] = useState(0);
  const lights = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const them = { name: game.team.name, nick: game.team.name, ab: game.team.ab, c: game.team.c, c2: game.team.c2 };
  const theirs = now ? now.theirs : !game.ours;
  const kit = theirs ? kitForDefense(US, them) : kitFor(US, them);
  const lineUp = (call?: LotCall) => {
    setNow(game.start(call));
    setStage("play");
  };
  // Their ball: nothing to choose, so they come to the line by themselves.
  useEffect(() => {
    if (stage !== "call" || game.ours || game.over) return;
    timer.current = setTimeout(() => lineUp(), 900);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, game.g.snaps]);

  const onResult = () => {
    if (!game.now) return;
    game.finish();
    setStage("after");
    timer.current = setTimeout(() => setStage(game.over ? "over" : game.choosing ? "try" : "call"), 1700);
  };
  const g = game.g;
  const bug = (
    <div className="pointer-events-none mx-auto mt-1 flex w-fit items-center gap-3 rounded-xl border border-border bg-background/85 px-3 py-1 text-[13px] font-bold tabular-nums">
      <span>YOU {g.score[0]}</span>
      <span className="text-muted-foreground">{them.ab} {g.score[1]}</span>
      <span className="text-[11px] font-semibold text-muted-foreground">{game.where()}</span>
      <span ref={lights} className="flex gap-1" aria-hidden>
        <i className="h-2.5 w-2.5 rounded-full bg-primary" />
        <i className="h-2.5 w-2.5 rounded-full bg-primary" />
      </span>
    </div>
  );
  const calling = (stage === "call" || stage === "try") && game.ours && !game.over;
  // While he chooses he looks at his five at the line, not at where the last play ended.
  const peek = useMemo(() => (calling ? game.peek(mine) : null), [calling, game, mine, g.snaps, g.yl]);
  const sim = calling ? (peek?.sim ?? null) : (now?.down.sim ?? null);
  const panel =
    stage === "over" ? (
      <Card>
        <div className="font-display text-4xl leading-none">{g.won === 0 ? "You win" : "They win"}</div>
        <div className="mt-1 text-[15px] tabular-nums">
          {g.score[0]} to {g.score[1]}
        </div>
        <button type="button" onClick={onLeave} className="mt-3 h-12 w-full bg-primary text-sm font-semibold text-primary-foreground">
          Done
        </button>
      </Card>
    ) : stage === "try" ? (
      <Card>
        <div className="font-display text-3xl leading-none">Touchdown</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {([1, 2] as const).map((n) => (
            <button key={n} type="button" onClick={() => (game.tryFor(n), setStage("call"))} className="h-14 border border-border bg-background text-left px-3">
              <b className="block text-[15px]">{n === 1 ? "One more" : "Two more"}</b>
              <span className="text-[12px] text-muted-foreground">{n === 1 ? "From the 3" : "From the 10"}</span>
            </button>
          ))}
        </div>
      </Card>
    ) : stage === "call" && game.ours ? (
      <Card>
        {/* One row, low: his own man stands just above it. */}
        <div className="grid grid-cols-[repeat(4,1fr)_auto] gap-2">
          {game.plays.map((p) => (
            <button key={p.id} type="button" onClick={() => lineUp({ play: p.id, mine })} className="flex h-16 flex-col justify-center border border-border bg-background px-2 text-left active:bg-muted">
              <b className="font-display text-2xl leading-none">{p.name}</b>
              <span className="mt-1 text-[11px] leading-tight text-muted-foreground">{HOW[p.id]}</span>
            </button>
          ))}
          <div className="flex h-16 flex-col justify-between text-[12px]">
            {([true, false] as const).map((v) => (
              <button key={String(v)} type="button" onClick={() => (setMine(v), redraw((n) => n + 1))} aria-pressed={mine === v} className={`h-[30px] border px-2 text-left font-semibold ${mine === v ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {v ? "You throw" : `${game.mates[0]!.n} throws`}
              </button>
            ))}
          </div>
        </div>
      </Card>
    ) : null;
  const top =
    stage === "after" && game.last ? (
      <div className="mx-3 mt-12 flex justify-center">
        <span className={`rounded px-3 py-1.5 font-display text-2xl leading-none ${game.last.good ? "bg-primary text-primary-foreground" : "bg-background/90 text-foreground"}`}>{game.last.text}</span>
      </div>
    ) : stage === "play" && now && sim && (sim.phase === "pre" || sim.phase === "motion") ? (
      <div className="mx-3 mt-12 flex justify-center">
        <span className="rounded bg-background/85 px-3 py-1 text-[13px] font-semibold">{now.task}</span>
      </div>
    ) : stage === "call" && !game.ours ? (
      <div className="mx-3 mt-12 flex justify-center">
        <span className="rounded bg-background/85 px-3 py-1 text-[13px] font-semibold">Their ball</span>
      </div>
    ) : null;

  return (
    <Screen team={US as unknown as Team} leaveNote="This game isn't kept." className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      <PlayField
        sim={sim}
        kit={kit}
        side={theirs ? "d" : "o"}
        locked={stage !== "play"}
        ready={stage === "play"}
        toGo={stage === "play" ? game.need : 0}
        onResult={onResult}
        bug={bug}
        top={top}
        panel={null}
        career={calling ? { me: game.me.id, job: mine ? "qb" : "skill", step: () => peek?.step(), idle: () => false } : now ? { me: game.me.id, job: now.job, step: () => game.step(), idle: () => false } : undefined}
        onFrame={() => {
          // The count: two lights over the ball. When both are out he may come (and the passer may run).
          const el = lights.current, d = game.now?.down;
          if (!el || !d) return;
          const left = d.sim.phase === "live" ? d.left : d.sim.phase === "pre" || d.sim.phase === "motion" ? d.o.count : 0;
          const on = Math.ceil((left / d.o.count) * 2);
          for (let i = 0; i < 2; i++) (el.children[i] as HTMLElement).style.opacity = i < on ? "1" : "0.15";
        }}
      />
      {/* (Not in the field's own bottom slot: the camera lifts the line clear of whatever is there, and a card this tall lifts it off the field.) */}
      {panel && <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">{panel}</div>}
      {stage !== "over" && (
        <button type="button" onClick={onLeave} className="absolute left-2 top-2 z-10 h-9 rounded-full border border-border bg-background/80 px-3 text-[12px] font-semibold">
          Leave
        </button>
      )}
    </Screen>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="pointer-events-auto mx-auto mb-1 w-[min(700px,97%)] border border-border bg-background/90 p-2">{children}</div>;
}
