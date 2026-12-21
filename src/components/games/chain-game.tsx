/** Teammate Chain: a coach's whiteboard. Link two players through teammates. */
import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";
import { Timer, Undo2 } from "lucide-react";

import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { makeChain, realTeammates, sharedTeam, type Scope } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, confetti, hitRight, hitWrong, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";
import { GuessBox } from "./guess-box";

interface Saved {
  chain: number[];
  gaveUp: boolean;
  startedAt: number;
}

const MAX_LINKS = 10;
const TIMED_MS = 90_000;

export function ChainGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const [timed, setTimed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "chain", mode, `${timed ? "timed" : ""}-${eff}`, nonce);
  const howTo = useHowTo("chain");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "chain" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="chain" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {mode === "unlimited" && (
        <button type="button" onClick={() => setTimed((t) => !t)} className={`flex h-9 w-full items-center justify-center gap-2 rounded-full text-[12px] font-extrabold uppercase ${timed ? "g-btn !min-h-9 !rounded-full !text-base" : "g-panel-2"}`}>
          <Timer className="h-4 w-4" /> Timed: 90 seconds {timed ? "on" : "off"}
        </button>
      )}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <ChainBoard key={info.key} index={index} sport={sport} scope={eff} timed={mode === "unlimited" && timed} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

function Magnet({ index, p, tone }: { index: PackIndex; p: number; tone: "start" | "end" | "mid" }) {
  return (
    <div className="flex items-center gap-2 g-pop">
      <span className={`flex h-12 w-12 items-center justify-center rounded-full p-0.5 shadow-lg ${tone === "start" ? "bg-[color:var(--gb)]" : tone === "end" ? "bg-[color:var(--g-bad)]" : "bg-[color:var(--g-wb-ink)]"}`}>
        <Face index={index} p={p} size={44} className="!rounded-full" />
      </span>
      <span className="text-[15px] font-bold">{player(index, p).n}</span>
    </div>
  );
}

export function ChainBoard({ index, sport, timed, scope, info, onAgain }: { index: PackIndex; sport: GameSport; timed: boolean; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const puzzle = useMemo(() => makeChain(index, info.seed, scope), [index, info.seed, scope]);
  const [saved, setSaved] = useSaved<Saved>(info.key, () => ({ chain: [puzzle.from], gaveUp: false, startedAt: Date.now() }));
  const [bad, setBad] = useState(false);
  const [now, setNow] = useState(Date.now());
  const submit = useSubmit(index, info);
  const chain = saved.chain;
  const last = chain[chain.length - 1] ?? puzzle.from;
  const solved = last === puzzle.to;
  const left = timed ? Math.max(0, TIMED_MS - (now - saved.startedAt)) : Infinity;
  const over = solved || saved.gaveUp || left <= 0 || chain.length - 1 >= MAX_LINKS;
  useEffect(() => {
    if (!timed || over) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timed, over]);
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "chain", seed: info.seed, chain, scope });
      if (solved) confetti(50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const links = chain.length - 1;
  const used = useMemo(() => new Set(chain), [chain]);

  const add = (p: number) => {
    if (!realTeammates(index, last).has(p)) {
      hitWrong();
      setBad(true);
      setTimeout(() => setBad(false), 400);
      return;
    }
    hitRight(chain.length - 1);
    const next = [...chain, p];
    // Close the chain automatically when this player played with the target.
    if (p !== puzzle.to && realTeammates(index, p).has(puzzle.to)) next.push(puzzle.to);
    setSaved((s) => ({ ...s, chain: next }));
  };

  const board = (
    <div className={`g-whiteboard relative p-4 ${bad ? "g-shake" : ""}`}>
      <Magnet index={index} p={puzzle.from} tone="start" />
      <div className="ml-6 border-l-[3px] border-dashed border-[color:var(--g-wb-dim)] py-1 pl-5">
        {chain.slice(1).map((p, i) => (
          <div key={`${p}-${i}`} className="py-1">
            <p className="text-[11px] font-bold text-[color:var(--g-wb-dim)]">{sharedTeam(index, chain[i] ?? puzzle.from, p)}</p>
            <Magnet index={index} p={p} tone={p === puzzle.to ? "end" : "mid"} />
          </div>
        ))}
      </div>
      {!solved && <Magnet index={index} p={puzzle.to} tone="end" />}
      <p className="mt-2 text-right font-display text-xl text-[color:var(--g-wb-ink)]">
        {links} link{links === 1 ? "" : "s"} · best {puzzle.best}
      </p>
    </div>
  );

  if (over)
    return (
      <ResultPanel
        game="chain"
        sport={sport}
        title="Teammate Chain"
        headline={solved ? `${links} link${links === 1 ? "" : "s"}` : "Broken"}
        sub={solved ? (links <= puzzle.best ? "As short as it gets." : `The shortest was ${puzzle.best}.`) : `Shortest: ${puzzle.bestPath.map((p) => player(index, p).n).join(" → ")}`}
        result={submit.data ?? null}
        win={solved && links <= puzzle.best}
        onAgain={onAgain}
        againLabel="New chain"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Teammate Chain`,
          title: `${player(index, puzzle.from).n.split(" ").slice(-1)[0]} to ${player(index, puzzle.to).n.split(" ").slice(-1)[0]}`,
          headline: solved ? `${links}` : "X",
          sub: solved ? `links (best ${puzzle.best})` : "broken chain",
          lines: chain.map((p) => ({ left: player(index, p).n })),
        }}
      >
        {board}
        <div className="g-panel p-3 text-[13px]">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Shortest chain</p>
          <p className="mt-1">{puzzle.bestPath.map((p) => player(index, p).n).join(" → ")}</p>
        </div>
      </ResultPanel>
    );

  return (
    <div className="space-y-3">
      {timed && (
        <div className="g-bar">
          <i style={{ width: `${(left / TIMED_MS) * 100}%` }} />
        </div>
      )}
      {board}
      <GuessBox index={index} autoFocus exclude={used} placeholder={`A teammate of ${player(index, last).n}`} onGuess={add} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="g-btn-ghost" disabled={chain.length <= 1} onClick={() => setSaved((s) => ({ ...s, chain: s.chain.slice(0, -1) }))}>
          <Undo2 className="h-4 w-4" /> Undo
        </button>
        <button type="button" className="g-btn-ghost" onClick={() => setSaved((s) => ({ ...s, gaveUp: true }))}>
          Give up
        </button>
      </div>
    </div>
  );
}
