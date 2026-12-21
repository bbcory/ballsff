/** Higher or Lower: a face-off. One miss ends the run. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Flame } from "lucide-react";

import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { dailyHigherStat, entryLabel, higherSequence, statPacks, type Scope } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, Roll, floater, hitRight, hitWrong, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";

type Call = "higher" | "lower";

export function HigherGame({ index, sport, mode, variant }: { index: PackIndex; sport: GameSport; mode: RunMode; variant: string | undefined }) {
  const navigate = useNavigate();
  const packs = statPacks(sport);
  const [stat, setStat] = useState(variant && packs.some((p) => p.key === variant) ? variant : (packs.find((p) => p.fantasy)?.key ?? packs[0]!.key));
  const [nonce, setNonce] = useState(0);
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "higher", mode, `${mode === "daily" ? "" : stat}-${eff}`, nonce);
  const howTo = useHowTo("higher");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "higher" }, search: { mode: m, v: undefined }, replace: true });
  const useStat = mode === "daily" && info ? dailyHigherStat(sport, info.seed) : stat;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="higher" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {mode === "unlimited" && (
        <div className="-mx-3 flex gap-1 overflow-x-auto px-3">
          {packs.map((p) => (
            <button key={p.key} type="button" onClick={() => setStat(p.key)} className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-extrabold uppercase ${stat === p.key ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <FaceOff key={`${info.key}-${useStat}`} scope={eff} index={index} sport={sport} stat={useStat} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

function flameTone(streak: number) {
  return streak >= 50 ? "g-accent-2" : streak >= 25 ? "g-good" : streak >= 10 ? "g-near" : streak >= 5 ? "g-accent" : "g-dim";
}

export function FaceOff({ index, sport, stat, scope, info, onAgain }: { index: PackIndex; sport: GameSport; stat: string; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const seq = useMemo(() => higherSequence(index, info.seed, stat, 80, scope), [index, info.seed, stat, scope]);
  const pack = statPacks(sport).find((p) => p.key === stat)!;
  const [calls, setCalls] = useSaved<Call[]>(info.key, () => []);
  const [reveal, setReveal] = useState<null | { right: boolean }>(null);
  const submit = useSubmit(index, info);
  let streak = 0;
  let dead = false;
  for (let i = 0; i < calls.length; i++) {
    const a = seq[i];
    const b = seq[i + 1];
    if (!a || !b) break;
    const truth: Call = b.value > a.value ? "higher" : "lower";
    if (calls[i] !== truth) {
      dead = true;
      break;
    }
    streak++;
  }
  const over = (dead || calls.length + 1 >= seq.length) && !reveal;
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "higher", seed: info.seed, stat, calls, scope });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  if (over)
    return (
      <ResultPanel
        game="higher"
        sport={sport}
        title={`Higher or Lower · ${pack.label}`}
        headline={`${streak}`}
        sub={streak >= 10 ? "That's a heater." : "One miss ends it."}
        result={submit.data ?? null}
        win={streak >= 10}
        onAgain={onAgain}
        againLabel="Run it back"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Higher or Lower · ${pack.label}`,
          title: "Streak",
          headline: String(streak),
          sub: "Beat it.",
          lines: seq.slice(0, Math.min(seq.length, streak + 2)).map((e) => ({ left: `${player(index, e.p).n} · ${entryLabel(index, e)}`, right: `${e.value.toFixed(pack.dp)}` })),
        }}
      />
    );

  const pos = calls.length - (reveal ? 1 : 0);
  const a = seq[pos];
  const b = seq[pos + 1];
  if (!a || !b) return null;
  const choose = (c: Call) => {
    if (reveal) return;
    const truth: Call = b.value > a.value ? "higher" : "lower";
    const right = c === truth;
    if (right) {
      hitRight(streak + 1);
      // Within 3%: that one was a coin flip, and it should feel like one.
      const gap = Math.abs(b.value - a.value) / Math.max(1e-9, Math.max(Math.abs(a.value), Math.abs(b.value)));
      if (gap < 0.03) setTimeout(() => floater("Close one", null, "good"), 260);
    } else hitWrong();
    setCalls([...calls, c]);
    setReveal({ right });
    setTimeout(() => setReveal(null), right ? 1100 : 1600);
  };
  const Side = ({ e, hidden, tone }: { e: typeof a; hidden: boolean; tone: "a" | "b" }) => (
    <div className={`relative flex flex-1 flex-col items-center justify-center gap-2 overflow-hidden p-3 text-center ${tone === "a" ? "bg-[color:var(--ga)]/20" : "bg-[color:var(--gb)]/20"}`}>
      <Face index={index} p={e.p} size={74} />
      <p className="line-clamp-2 font-display text-2xl leading-none">{player(index, e.p).n}</p>
      <p className="text-[11px] font-bold uppercase g-dim">{entryLabel(index, e)}</p>
      <p className="g-title text-5xl leading-none">
        {hidden ? (reveal ? <Roll value={e.value} dp={pack.dp} ms={700} /> : "?") : e.value.toFixed(pack.dp)}
      </p>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">{pack.unit}</p>
    </div>
  );
  return (
    <div className="flex min-h-[calc(100dvh-17rem)] flex-col gap-3">
      <div className="flex items-center justify-center gap-2">
        <Flame className={`h-7 w-7 ${flameTone(streak)} ${streak > 0 ? "g-flame" : ""}`} />
        <span className="g-title text-5xl">{streak}</span>
      </div>
      <p className="text-center text-[12px] font-extrabold uppercase tracking-[0.2em] g-accent">{pack.label}</p>
      <div
        className={`g-panel flex min-h-[19rem] flex-1 overflow-hidden !p-0 ${reveal ? (reveal.right ? "ring-4 ring-[color:var(--g-good)]" : "ring-4 ring-[color:var(--g-bad)] g-shake") : streak >= 5 ? "g-heat" : ""}`}
        style={streak >= 5 && !reveal ? ({ "--heat": streak >= 25 ? "var(--g-good)" : streak >= 10 ? "var(--g-near)" : "color-mix(in oklch, var(--ga) 70%, transparent)" } as CSSProperties) : undefined}
      >
        <Side e={a} hidden={false} tone="a" />
        <div className="w-px bg-[color:var(--g-line)]" />
        <Side e={b} hidden={!reveal} tone="b" />
      </div>
      <div className="g-dock grid grid-cols-2 gap-2">
        <button type="button" className="g-btn" disabled={Boolean(reveal)} onClick={() => choose("higher")}>
          <ArrowUp className="h-5 w-5" /> Higher
        </button>
        <button type="button" className="g-btn" disabled={Boolean(reveal)} onClick={() => choose("lower")}>
          <ArrowDown className="h-5 w-5" /> Lower
        </button>
      </div>
    </div>
  );
}
