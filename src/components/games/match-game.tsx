/** Stat Match: six name plates, six podium slots. Two checks. */
import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";

import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { entryLabel, makeMatch, statPacks, type Scope } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, flash, floater, sfx, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";

interface Saved {
  /** placed[slot] = entry index or −1. */
  placed: number[];
  tries: number[][];
}

export function MatchGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const [nonce, setNonce] = useState(0);
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "match", mode, eff, nonce);
  const howTo = useHowTo("match");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "match" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="match" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <MatchStage key={info.key} scope={eff} index={index} sport={sport} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

export function MatchStage({ index, sport, scope, info, onAgain }: { index: PackIndex; sport: GameSport; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const puzzle = useMemo(() => makeMatch(index, info.seed, scope), [index, info.seed, scope]);
  const pack = statPacks(sport).find((p) => p.key === puzzle.stat)!;
  const truth = useMemo(() => puzzle.entries.map((_, i) => i).sort((a, b) => (puzzle.entries[b]?.value ?? 0) - (puzzle.entries[a]?.value ?? 0)), [puzzle]);
  const [saved, setSaved] = useSaved<Saved>(info.key, () => ({ placed: new Array(6).fill(-1), tries: [] }));
  const [holding, setHolding] = useState<number | null>(null);
  const submit = useSubmit(index, info);
  const locked = new Set<number>();
  if (saved.tries.length) saved.tries[saved.tries.length - 1]!.forEach((e, slot) => truth[slot] === e && locked.add(slot));
  const correctNow = saved.placed.filter((e, slot) => truth[slot] === e).length;
  const over = saved.tries.length >= 2 || (saved.tries.length > 0 && saved.tries[saved.tries.length - 1]!.every((e, slot) => truth[slot] === e));
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "match", seed: info.seed, tries: saved.tries, scope });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const finalCorrect = saved.tries.length ? saved.tries[saved.tries.length - 1]!.filter((e, slot) => truth[slot] === e).length : 0;

  const values = truth.map((e) => puzzle.entries[e]!.value);
  const unplaced = puzzle.entries.map((_, i) => i).filter((i) => !saved.placed.includes(i));

  const place = (slot: number) => {
    if (locked.has(slot) || over) return;
    const cur = saved.placed[slot] ?? -1;
    if (holding === null) {
      // Tap a filled slot to pick its player back up.
      if (cur !== -1) {
        sfx("tap");
        setHolding(cur);
        setSaved((s) => ({ ...s, placed: s.placed.map((e, k) => (k === slot ? -1 : e)) }));
      }
      return;
    }
    sfx("lock");
    const placed = saved.placed.map((e) => (e === holding ? -1 : e));
    placed[slot] = holding;
    setSaved((s) => ({ ...s, placed }));
    setHolding(cur !== -1 && cur !== holding ? cur : null);
  };

  const check = () => {
    const attempt = [...saved.placed];
    const ok = attempt.filter((e, slot) => truth[slot] === e).length;
    sfx(ok === 6 ? "reveal" : "stamp");
    if (ok === 6) flash("gold");
    else floater(`${ok} of 6 right`, null, ok >= 4 ? "good" : "gold");
    setSaved((s) => ({ placed: s.placed.map((e, slot) => (truth[slot] === e ? e : -1)), tries: [...s.tries, attempt] }));
  };

  if (over)
    return (
      <ResultPanel
        game="match"
        sport={sport}
        title={`Stat Match · ${pack.label}`}
        headline={`${finalCorrect}/6`}
        sub={saved.tries.length === 1 && finalCorrect === 6 ? "First try." : "Two checks."}
        result={submit.data ?? null}
        win={finalCorrect === 6}
        onAgain={onAgain}
        againLabel="New match"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Stat Match`,
          title: pack.label,
          headline: `${finalCorrect}/6`,
          sub: saved.tries.length === 1 ? "first check" : "two checks",
          lines: truth.map((e) => ({ left: `${player(index, puzzle.entries[e]!.p).n} · ${entryLabel(index, puzzle.entries[e]!)}`, right: puzzle.entries[e]!.value.toFixed(pack.dp) })),
        }}
      >
        <div className="g-panel p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">The answers</p>
          <ul className="mt-2 space-y-1">
            {truth.map((e, slot) => (
              <li key={e} className="flex items-center justify-between text-[13px]">
                <span className={(saved.tries.at(-1)?.[slot] ?? -1) === e ? "g-good" : ""}>{player(index, puzzle.entries[e]!.p).n} <span className="g-dim">{entryLabel(index, puzzle.entries[e]!)}</span></span>
                <span className="font-display text-lg">{puzzle.entries[e]!.value.toFixed(pack.dp)}</span>
              </li>
            ))}
          </ul>
        </div>
      </ResultPanel>
    );

  return (
    <div className="space-y-3">
      <p className="text-center g-title text-3xl g-accent">{pack.label}</p>
      <div className="grid grid-cols-6 items-end gap-1.5">
        {values.map((v, slot) => {
          const e = saved.placed[slot] ?? -1;
          return (
            <button
              key={slot}
              type="button"
              onClick={() => place(slot)}
              className={`g-podium flex flex-col items-center justify-start gap-1 px-0.5 pb-1 pt-1.5 transition-transform active:scale-95 ${locked.has(slot) ? "ring-2 ring-[color:var(--g-good)]" : holding !== null ? "ring-2 ring-[color:var(--ga)]/60" : ""}`}
              style={{ minHeight: `${7 + (5 - slot) * 0.9}rem` }}
            >
              <span className="font-display text-[15px] leading-none g-accent">{v.toFixed(pack.dp)}</span>
              {e >= 0 ? (
                <span className="flex flex-col items-center g-pop">
                  <Face index={index} p={puzzle.entries[e]!.p} size={34} />
                  <span className="line-clamp-2 text-center text-[9px] font-bold leading-tight">{player(index, puzzle.entries[e]!.p).n.split(" ").slice(-1)[0]}</span>
                </span>
              ) : (
                <span className="mt-2 font-display text-lg opacity-30">?</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {unplaced.map((e) => {
          const en = puzzle.entries[e]!;
          return (
            <button
              key={e}
              type="button"
              onClick={() => {
                sfx("tap");
                setHolding(holding === e ? null : e);
              }}
              className={`flex items-center gap-2 rounded-xl p-2 text-left g-panel-2 transition-transform active:scale-[.97] ${holding === e ? "ring-2 ring-[color:var(--ga)] -translate-y-0.5" : ""}`}
            >
              <Face index={index} p={en.p} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold">{player(index, en.p).n}</span>
                <span className="block text-[10px] g-dim">{entryLabel(index, en)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {holding !== null && <p className="text-center text-[12px] g-accent">Now tap the number that's his.</p>}
      <button type="button" className="g-btn w-full" disabled={saved.placed.some((e) => e < 0)} onClick={check}>
        Check ({2 - saved.tries.length} left)
      </button>
      {saved.tries.length > 0 && <p className="text-center text-[12px] g-dim">Green ones are locked. {correctNow} right so far.</p>}
    </div>
  );
}
