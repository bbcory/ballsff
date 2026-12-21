/** Career Path: a transit map of a career. Name the player; misses reveal more. */
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Lightbulb } from "lucide-react";

import { seasonLabel, type GameSport, SPORT_GAMES } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { makePath, PATH_MAX_POINTS, type Scope } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, flash, hitWrong, sfx, sparks, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, ScopeSwitch, useRun, useSaved, useScope, useSubmit, type RunMode } from "./run";
import { GuessBox } from "./guess-box";

const TIERS: Array<{ key: 0 | 1 | 2; label: string }> = [
  { key: 0, label: "Stars" },
  { key: 1, label: "Starters" },
  { key: 2, label: "Journeymen" },
];

export function PathGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const [tier, setTier] = useState<0 | 1 | 2>(1);
  const [nonce, setNonce] = useState(0);
  const [scope, setScope] = useScope();
  const eff = mode === "daily" ? "now" : scope;
  const { info } = useRun(sport, "path", mode, `${mode === "daily" ? 1 : tier}-${eff}`, nonce);
  const howTo = useHowTo("path");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "path" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="path" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && <ScopeSwitch scope={scope} onScope={setScope} />}
      {mode === "unlimited" && (
        <div className="flex gap-1">
          {TIERS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTier(t.key)} className={`h-8 flex-1 rounded-full text-[12px] font-extrabold uppercase ${tier === t.key ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <CareerLine key={info.key} index={index} sport={sport} tier={mode === "daily" ? 1 : tier} scope={eff} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

export function CareerLine({ index, sport, tier, scope, info, onAgain }: { index: PackIndex; sport: GameSport; tier: 0 | 1 | 2; scope: Scope; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const puzzle = useMemo(() => makePath(index, info.seed, tier, scope), [index, info.seed, tier, scope]);
  const [guesses, setGuesses] = useSaved<number[]>(info.key, () => []);
  const [shake, setShake] = useState(false);
  const submit = useSubmit(index, info);
  const solved = guesses.includes(puzzle.target);
  const over = solved || guesses.length >= PATH_MAX_POINTS;
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "path", seed: info.seed, tier, guesses, scope });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const misses = solved ? guesses.indexOf(puzzle.target) : guesses.length;
  const points = solved ? PATH_MAX_POINTS - misses : 0;
  const name = player(index, puzzle.target).n;

  const map = (
    <div className={`g-transit relative overflow-hidden p-4 ${shake ? "g-shake" : ""}`}>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] g-dim">Career line · {puzzle.stops.length} stops</p>
      <ol className="relative mt-3 space-y-3 pl-7">
        <span className="absolute bottom-3 left-[13px] top-3 w-1.5 rounded-full bg-gradient-to-b from-[color:var(--ga)] to-[color:var(--gb)]" />
        {puzzle.stops.map((s, i) => {
          const t = index.pack.teams[s.team];
          return (
            <li key={`${s.team}-${i}`} className="relative flex items-center gap-3 g-rise" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="absolute -left-7 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-4 border-[color:var(--g-bg)]" style={{ background: t?.c ?? "#fff" }} />
              <span className="flex-1 rounded-xl px-3 py-2" style={{ background: `linear-gradient(90deg, ${t?.c ?? "#333"}cc, transparent)` }}>
                <span className="block font-display text-xl leading-none text-[color:var(--g-ink)]">{s.name}</span>
                <span className="text-[11px] text-[color:var(--g-ink)]/75">
                  {s.from === s.to ? seasonLabel(sport, s.from) : `${seasonLabel(sport, s.from)} – ${seasonLabel(sport, s.to)}`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );

  if (over)
    return (
      <ResultPanel
        game="path"
        sport={sport}
        title="Career Path"
        headline={solved ? `${points}/${PATH_MAX_POINTS}` : "Missed"}
        sub={`It was ${name}.`}
        result={submit.data ?? null}
        win={points >= 4}
        onAgain={onAgain}
        againLabel="New career"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Career Path`,
          title: solved ? "Got him" : "Stumped",
          headline: solved ? `${points}/5` : "0/5",
          sub: `${puzzle.stops.length} stops`,
          lines: puzzle.stops.map((s) => ({ left: s.name, right: s.from === s.to ? String(s.from) : `${s.from}–${s.to}` })),
        }}
      >
        <div className="flex items-center gap-3 g-panel p-3">
          <Face index={index} p={puzzle.target} size={56} />
          <p className="g-title text-3xl">{name}</p>
        </div>
        {map}
      </ResultPanel>
    );

  return (
    <div className="space-y-3">
      {map}
      <div className="flex items-center justify-between px-1">
        <p className="text-[12px] font-bold g-dim">Worth {PATH_MAX_POINTS - guesses.length} points</p>
        <div className="flex gap-1">
          {Array.from({ length: PATH_MAX_POINTS }, (_, i) => (
            <span key={i} className={`h-2.5 w-6 rounded-full ${i < guesses.length ? "bg-[color:var(--g-bad)]" : "bg-[color:var(--ga)]"}`} />
          ))}
        </div>
      </div>
      <GuessBox
        index={index}
        autoFocus
        exclude={new Set(guesses)}
        onGuess={(p) => {
          setGuesses([...guesses, p]);
          if (p === puzzle.target) {
            sfx("reveal");
            flash("gold");
            sparks(null, "gold", 16);
          } else {
            hitWrong();
            setShake(true);
            setTimeout(() => setShake(false), 380);
          }
        }}
      />
      {/* Stuck: end it and see who it was, instead of burning guesses on names you know are wrong. */}
      {guesses.length > 0 && (
        <button
          type="button"
          className="g-btn-ghost w-full"
          onClick={() =>
            void askConfirm({ title: "Show the answer?", description: "This ends the round as a miss.", confirmLabel: "Show it" }).then((ok) => {
              if (!ok) return;
              sfx("stamp");
              // The guesses left are spent on nobody (-1): the server skips them, and the round ends like any other.
              setGuesses([...guesses, ...Array.from({ length: Math.max(0, PATH_MAX_POINTS - guesses.length) }, () => -1)]);
            })
          }
        >
          I&apos;m stuck · show who it was
        </button>
      )}
      {guesses.length > 0 && (
        <div className="space-y-1">
          {puzzle.clues.slice(0, guesses.length).map((c) => (
            <p key={c} className="flex items-center gap-2 g-panel-2 px-3 py-2 text-[13px] g-rise">
              <Lightbulb className="h-4 w-4 g-accent" /> {c}
            </p>
          ))}
          <p className="px-1 text-[12px] g-dim">Missed: {guesses.map((g) => player(index, g).n).join(", ")}</p>
        </div>
      )}
    </div>
  );
}
