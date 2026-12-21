/** Blind Rank: a ladder. Lock each player into a rung before the next appears. */
import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { gamesHomeQuery } from "@/lib/games.functions";
import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { entryLabel, makeRank, rankScore, statPacks, type Scope } from "@/lib/games/knowledge";
import { unlocked } from "@/lib/games/rewards";
import { Face, HelpButton, HowToPlay, confetti, sfx, slam, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";

export function RankGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const ten = unlocked("rank10", home.data?.level ?? 1);
  const [size, setSize] = useState<5 | 10>(5);
  const [nonce, setNonce] = useState(0);
  const useSize = mode === "daily" ? 5 : size;
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "rank", mode, `${useSize}-${eff}`, nonce);
  const howTo = useHowTo("rank");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "rank" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="rank" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {mode === "unlimited" && (
        <div className="flex gap-1">
          {([5, 10] as const).map((n) => (
            <button key={n} type="button" disabled={n === 10 && !ten} onClick={() => setSize(n)} className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-full text-[12px] font-extrabold uppercase ${size === n ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"} ${n === 10 && !ten ? "opacity-45" : ""}`}>
              {n === 10 && !ten && <Lock className="h-3.5 w-3.5" />} Top {n}
              {n === 10 && !ten && <span className="text-[10px] normal-case"> · Lv 20</span>}
            </button>
          ))}
        </div>
      )}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <RankLadder key={info.key} scope={eff} index={index} sport={sport} size={useSize} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

export function RankLadder({ index, sport, size, scope, info, onAgain }: { index: PackIndex; sport: GameSport; size: 5 | 10; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const puzzle = useMemo(() => makeRank(index, info.seed, size, scope), [index, info.seed, size, scope]);
  const pack = statPacks(sport).find((p) => p.key === puzzle.stat)!;
  // slots[rung] = entry index or −1; entries arrive in puzzle order.
  const [slots, setSlots] = useSaved<number[]>(info.key, () => new Array(size).fill(-1));
  const submit = useSubmit(index, info);
  const nextEntry = slots.filter((s) => s >= 0).length;
  const over = nextEntry >= puzzle.entries.length;
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "rank", seed: info.seed, placed: slots, size, scope });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const [stampAt, setStampAt] = useState(-1);
  const current = puzzle.entries[nextEntry];
  // The reveal plays out rung by rung: a rising note for each exact spot, a tick when one off, a thud when further.
  const revealed = useRef(false);
  useEffect(() => {
    if (!over || revealed.current) return;
    revealed.current = true;
    const r = rankScore(puzzle, slots);
    let hits = 0;
    const timers = r.truth.map((e, slot) =>
      setTimeout(() => {
        const off = Math.abs(slots.indexOf(e) - slot);
        if (off === 0) sfx("good", hits++);
        else if (off === 1) sfx("tick");
        else sfx("bad");
      }, 180 + slot * 90),
    );
    const exact = slots.filter((e, slot) => r.truth[slot] === e).length;
    if (exact === size) timers.push(setTimeout(() => (sfx("milestone"), slam("Perfect ladder"), confetti(70)), 260 + size * 90));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  if (over) {
    const r = rankScore(puzzle, slots);
    const exact = slots.filter((e, slot) => r.truth[slot] === e).length;
    return (
      <ResultPanel
        game="rank"
        sport={sport}
        title={puzzle.label}
        headline={`${r.score}/${size * 2}`}
        sub={`${exact} exact`}
        result={submit.data ?? null}
        win={exact === size}
        onAgain={onAgain}
        againLabel="New ladder"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Blind Rank`,
          title: puzzle.label,
          headline: `${r.score}/${size * 2}`,
          sub: `${exact} exact`,
          lines: slots.map((e, slot) => ({ left: `${slot + 1}. ${player(index, puzzle.entries[e]!.p).n}`, right: r.truth[slot] === e ? "✓" : `#${r.truth.indexOf(e) + 1}` })),
        }}
      >
        <div className="g-panel space-y-1.5 p-3">
          {r.truth.map((e, slot) => {
            const mine = slots.indexOf(e);
            const off = Math.abs(mine - slot);
            const en = puzzle.entries[e]!;
            return (
              <div key={e} className="g-ladder-rung flex items-center gap-2 p-2 g-rise" style={{ animationDelay: `${slot * 90}ms` }}>
                <span className="w-6 font-display text-xl">{slot + 1}</span>
                <Face index={index} p={en.p} size={32} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-bold">
                  {player(index, en.p).n} <span className="font-normal g-dim">{entryLabel(index, en)}</span>
                </span>
                <span className="font-display text-lg">{en.value.toFixed(pack.dp)}</span>
                <span className={`w-10 text-right font-display text-base ${off === 0 ? "g-good" : off === 1 ? "g-near" : "g-bad"}`}>{off === 0 ? "✓" : `you ${mine + 1}`}</span>
              </div>
            );
          })}
        </div>
      </ResultPanel>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-center g-title text-3xl g-accent">{puzzle.label}</p>
      {current && (
        <div key={nextEntry} className="g-panel flex items-center gap-3 p-3 g-flip">
          <Face index={index} p={current.p} size={58} />
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">
              Player {nextEntry + 1} of {puzzle.entries.length}
            </p>
            <p className="g-title text-3xl leading-none">{player(index, current.p).n}</p>
            <p className="text-[12px] g-dim">{entryLabel(index, current)}</p>
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        {slots.map((e, rung) => (
          <button
            key={rung}
            type="button"
            disabled={e >= 0}
            onClick={() => {
              sfx("stamp");
              setStampAt(rung);
              setSlots(slots.map((x, k) => (k === rung ? nextEntry : x)));
            }}
            className={`g-ladder-rung flex w-full items-center gap-2 p-2.5 text-left transition-transform active:scale-[.98] ${e >= 0 ? "opacity-90" : ""}`}
          >
            <span className="w-7 font-display text-2xl">{rung + 1}</span>
            {e >= 0 ? (
              <span className={`flex items-center gap-2 ${stampAt === rung ? "g-stamp" : ""}`}>
                <Face index={index} p={puzzle.entries[e]!.p} size={28} />
                <span className="text-[13px] font-bold">{player(index, puzzle.entries[e]!.p).n}</span>
              </span>
            ) : (
              <span className="text-[12px] g-dim">Lock here</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
