/** Grid: a glass 3×3. Nine guesses, rarer answers score better. */
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { getGridRarity } from "@/lib/games.functions";
import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { careerFacts, estimatedRarity, makeGrid, type GridClue, type Scope } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, confetti, hitRight, hitWrong, sfx, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";
import { GuessBox } from "./guess-box";

export function GridGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const [nonce, setNonce] = useState(0);
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "grid", mode, eff, nonce);
  const howTo = useHowTo("grid");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "grid" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="grid" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <GridBoard key={info.key} index={index} sport={sport} mode={mode} scope={eff} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

function ClueHead({ index, clue, vertical }: { index: PackIndex; clue: GridClue; vertical?: boolean }) {
  const team = clue.team !== undefined ? index.pack.teams[clue.team] : undefined;
  return (
    <div
      className={`flex items-center justify-center rounded-xl p-1 text-center ${vertical ? "min-h-[5.2rem]" : "min-h-[3.4rem]"}`}
      style={team ? { background: `linear-gradient(160deg, ${team.c}, ${team.c2})` } : undefined}
    >
      <span className={`line-clamp-3 font-display leading-[1.05] ${team ? "text-[15px] text-[color:var(--g-ink)] drop-shadow" : "text-[13px] g-accent"}`}>{team ? team.a : clue.label}</span>
    </div>
  );
}

interface Pick {
  cell: number;
  p: number;
}

export function GridBoard({ index, sport, mode, scope, info, onAgain }: { index: PackIndex; sport: GameSport; mode: RunMode; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const { user } = useAuth();
  const puzzle = useMemo(() => makeGrid(index, info.seed, 3, scope), [index, info.seed, scope]);
  const [picks, setPicks] = useSaved<Pick[]>(info.key, () => []);
  const [open, setOpen] = useState<number | null>(null);
  const [miss, setMiss] = useState<number | null>(null);
  const submit = useSubmit(index, info);
  const correct = new Map<number, number>();
  const used = new Set<number>();
  for (const p of picks) {
    const ok = !used.has(p.p) && (puzzle.answers[Math.floor(p.cell / 3)]?.[p.cell % 3] ?? []).includes(p.p) && !correct.has(p.cell);
    if (ok) {
      correct.set(p.cell, p.p);
      used.add(p.p);
    }
  }
  const over = picks.length >= 9 || correct.size === 9;
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "grid", seed: info.seed, answers: picks, scope });
      if (correct.size === 9) confetti();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const rarityQ = useQuery({
    queryKey: ["games", "grid-rarity", sport, info.day],
    queryFn: () => getGridRarity({ data: { sport, day: info.day } }),
    enabled: over && mode === "daily" && Boolean(user) && Boolean(submit.data),
    staleTime: 60_000,
  });
  const rarity = (cell: number, p: number) => {
    const cells = rarityQ.data?.cells[String(cell)];
    const total = rarityQ.data?.totals[String(cell)] ?? 0;
    if (cells && total >= 20) return Math.max(0.1, Math.round(((cells[String(p)] ?? 0) / total) * 1000) / 10);
    return estimatedRarity(index, puzzle.answers[Math.floor(cell / 3)]?.[cell % 3] ?? [], p);
  };
  const totalRarity = [...correct.entries()].reduce((n, [cell, p]) => n + rarity(cell, p), 0) + (9 - correct.size) * 100;
  const facts = careerFacts(index);

  return (
    <div className="space-y-3">
      <div className="g-panel p-2">
        <div className="grid grid-cols-[4.2rem_1fr_1fr_1fr] gap-1.5">
          <div className="flex items-center justify-center">
            <span className="font-display text-2xl g-accent">{9 - picks.length}</span>
          </div>
          {puzzle.cols.map((c) => (
            <ClueHead key={c.key} index={index} clue={c} />
          ))}
          {puzzle.rows.map((r, ri) => (
            <div key={r.key} className="contents">
              <ClueHead index={index} clue={r} vertical />
              {puzzle.cols.map((_, ci) => {
                const cell = ri * 3 + ci;
                const got = correct.get(cell);
                return (
                  <button
                    key={cell}
                    type="button"
                    disabled={over || got !== undefined}
                    onClick={() => {
                      sfx("tap");
                      setOpen(cell);
                    }}
                    className={`g-glass relative flex aspect-square flex-col items-center justify-center overflow-hidden p-1 transition-transform active:scale-95 ${miss === cell ? "g-shake" : ""} ${got !== undefined ? "g-pop" : ""}`}
                    style={got !== undefined ? { background: `linear-gradient(165deg, ${index.pack.teams[facts[got]?.main ?? 0]?.c ?? "var(--g-panel-2)"}, var(--g-bg))` } : undefined}
                  >
                    {got !== undefined ? (
                      <>
                        <Face index={index} p={got} size={36} />
                        <span className="mt-0.5 line-clamp-1 text-[10px] font-bold leading-tight text-[color:var(--g-ink)]">{player(index, got).n}</span>
                        {over && <span className="absolute right-1 top-1 rounded bg-[color:var(--g-shade)]/60 px-1 font-display text-[11px] text-[color:var(--g-ink)]">{rarity(cell, got)}%</span>}
                      </>
                    ) : (
                      <span className="font-display text-2xl opacity-30">+</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {open !== null && !over && (
        <div className="g-panel p-3 g-rise">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-bold">
              <span className="g-accent">{puzzle.rows[Math.floor(open / 3)]?.label}</span> + <span className="g-accent-2">{puzzle.cols[open % 3]?.label}</span>
            </p>
            <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="h-8 w-8 rounded-full g-panel-2 flex items-center justify-center">
              <X className="h-4 w-4" />
            </button>
          </div>
          <GuessBox
            index={index}
            autoFocus
            exclude={used}
            onGuess={(p) => {
              const ok = (puzzle.answers[Math.floor(open / 3)]?.[open % 3] ?? []).includes(p);
              setPicks((prev) => [...prev, { cell: open, p }]);
              if (ok) {
                hitRight(0);
                setOpen(null);
              } else {
                hitWrong();
                setMiss(open);
                setTimeout(() => setMiss(null), 400);
              }
            }}
          />
        </div>
      )}
      {/* Stuck on the last squares: end it now instead of burning guesses on players you know are wrong. */}
      {!over && open === null && picks.length > 0 && (
        <button
          type="button"
          className="g-btn-ghost w-full"
          onClick={() =>
            void askConfirm({
              title: "End the grid?",
              description: `Your ${9 - correct.size} empty ${9 - correct.size === 1 ? "square counts" : "squares count"} as ${9 - correct.size === 1 ? "a miss" : "misses"}, and you'll see the answers.`,
              confirmLabel: "End it",
            }).then((ok) => {
              if (!ok) return;
              sfx("stamp");
              // Each guess left is spent on nothing (cell -1): the server skips them, and the grid ends like any other.
              setPicks((prev) => [...prev, ...Array.from({ length: Math.max(0, 9 - prev.length) }, () => ({ cell: -1, p: -1 }))]);
            })
          }
        >
          I&apos;m stuck · end the grid
        </button>
      )}
      {over && (
        <ResultPanel
          game="grid"
          sport={sport}
          title="Grid"
          headline={`${correct.size}/9`}
          sub={`Rarity ${Math.round(totalRarity)} (lower is better)`}
          result={submit.data ?? null}
          win={correct.size === 9}
          onAgain={onAgain}
          againLabel="New grid"
          share={{
            kicker: `${SPORT_GAMES[sport].label} Grid ${mode === "daily" ? info.day : ""}`,
            title: correct.size === 9 ? "Immaculate" : "Grid",
            headline: `${correct.size}/9`,
            sub: `Rarity ${Math.round(totalRarity)}`,
            grid: Array.from({ length: 9 }, (_, c) => (correct.has(c) ? "good" : picks.some((p) => p.cell === c) ? "miss" : "empty")),
            lines: [],
          }}
        >
          <AnswerKey index={index} puzzle={puzzle} />
        </ResultPanel>
      )}
    </div>
  );
}

function AnswerKey({ index, puzzle }: { index: PackIndex; puzzle: ReturnType<typeof makeGrid> }) {
  const [cell, setCell] = useState(0);
  const facts = careerFacts(index);
  const list = [...(puzzle.answers[Math.floor(cell / 3)]?.[cell % 3] ?? [])].sort((a, b) => (facts[b]?.fame ?? 0) - (facts[a]?.fame ?? 0));
  return (
    <div className="g-panel p-3">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Every answer</p>
      <div className="mt-2 grid grid-cols-9 gap-1">
        {Array.from({ length: 9 }, (_, c) => (
          <button key={c} type="button" onClick={() => setCell(c)} className={`h-8 rounded-md font-display ${cell === c ? "g-btn !min-h-8 !text-base" : "g-panel-2"}`}>
            {c + 1}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px]">
        <span className="g-accent">{puzzle.rows[Math.floor(cell / 3)]?.label}</span> + <span className="g-accent-2">{puzzle.cols[cell % 3]?.label}</span> · {list.length} players
      </p>
      <p className="mt-1 text-[12px] leading-relaxed g-dim">{list.slice(0, 40).map((p) => player(index, p).n).join(" · ")}{list.length > 40 ? " …" : ""}</p>
    </div>
  );
}
