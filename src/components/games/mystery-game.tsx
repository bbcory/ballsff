/** Mystery Player: a scout's case file. Eight guesses, clue tiles, free hints. */
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT_GAMES } from "@/lib/games/sports";
import { useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Lightbulb } from "lucide-react";

import type { GameSport } from "@/lib/games/sports";
import { player, type PackIndex } from "@/lib/games/pack";
import { MYSTERY_GUESSES, mysteryHints, mysteryTarget, mysteryTiles, type MysteryPool } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, flash, floater, sfx, sparks, useHowTo } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, useRun, useSaved, useSubmit, type RunMode } from "./run";
import { GuessBox } from "./guess-box";

const POOLS: Array<{ key: MysteryPool; label: string }> = [
  { key: "current", label: "Current" },
  { key: "all", label: "All players" },
  { key: "legends", label: "Legends" },
];

export function MysteryGame({ index, sport, mode }: { index: PackIndex; sport: GameSport; mode: RunMode }) {
  const navigate = useNavigate();
  const [pool, setPool] = useState<MysteryPool>("all");
  const [nonce, setNonce] = useState(0);
  const { info } = useRun(sport, "mystery", mode, mode === "daily" ? "all" : pool, nonce);
  const howTo = useHowTo("mystery");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "mystery" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="mystery" open={howTo.open} onClose={howTo.close} />
      {mode === "unlimited" && (
        <div className="flex gap-1">
          {POOLS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPool(p.key)} className={`h-8 flex-1 rounded-full text-[12px] font-extrabold uppercase ${pool === p.key ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {info &&
        (info.done ? (
          <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
        ) : (
          <MysteryCase key={info.key} index={index} sport={sport} pool={mode === "daily" ? "all" : pool} info={info} onAgain={mode === "unlimited" ? () => setNonce((n) => n + 1) : undefined} />
        ))}
    </div>
  );
}

export function MysteryCase({ index, sport, pool, info, onAgain }: { index: PackIndex; sport: GameSport; pool: MysteryPool; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: (() => void) | undefined }) {
  const target = useMemo(() => mysteryTarget(index, info.seed, pool), [index, info.seed, pool]);
  const hints = useMemo(() => mysteryHints(index, target), [index, target]);
  const [guesses, setGuesses] = useSaved<number[]>(info.key, () => []);
  const [shake, setShake] = useState(false);
  const submit = useSubmit(index, info);
  const solved = guesses.includes(target);
  const over = solved || guesses.length >= MYSTERY_GUESSES;
  const sent = useRef(false);
  useEffect(() => {
    if (over && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "mystery", seed: info.seed, pool, guesses });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const hintsOpen = guesses.length >= 7 ? 3 : guesses.length >= 5 ? 2 : guesses.length >= 3 ? 1 : 0;
  const tp = player(index, target);

  if (over) {
    return (
      <ResultPanel
        game="mystery"
        sport={sport}
        title="Mystery Player"
        headline={solved ? `${guesses.indexOf(target) + 1}/${MYSTERY_GUESSES}` : "X/8"}
        sub={`It was ${tp.n}.`}
        result={submit.data ?? null}
        win={solved && guesses.indexOf(target) <= 2}
        onAgain={onAgain}
        againLabel="New case"
        share={{
          kicker: `${SPORT_GAMES[sport].label} Mystery Player`,
          title: solved ? "Case closed" : "Case cold",
          headline: solved ? `${guesses.indexOf(target) + 1}/8` : "X/8",
          sub: "Can you name him faster?",
          lines: guesses.filter((g) => g >= 0).map((g, i) => {
            const tiles = mysteryTiles(index, g, target);
            return { left: `Guess ${i + 1}`, right: tiles.map((t) => (t.state === "hit" ? "🟩" : t.state === "close" ? "🟨" : "⬛")).join("") };
          }),
        }}
      >
        <div className="g-case flex items-center gap-3 p-4">
          <Face index={index} p={target} size={64} />
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] opacity-70">Identified</p>
            <p className="g-title text-4xl leading-none">{tp.n}</p>
          </div>
        </div>
      </ResultPanel>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`g-case relative overflow-hidden p-4 ${shake ? "g-shake" : ""}`}>
        <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] opacity-70">Case file · {SPORT_GAMES[sport].label}</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[color:var(--g-shade)]/80 font-display text-3xl text-[color:var(--g-ink)]/90">?</span>
          <div className="flex-1 space-y-1.5">
            <span className="g-redact block h-5 w-3/4" />
            <span className="g-redact block h-3 w-1/2" />
          </div>
          <span className="rotate-[-8deg] rounded border-2 border-current px-2 font-display text-xl">
            {MYSTERY_GUESSES - guesses.length} left
          </span>
        </div>
      </div>
      <GuessBox
        index={index}
        exclude={new Set(guesses)}
        autoFocus
        onGuess={(p) => {
          const next = [...guesses, p];
          setGuesses(next);
          if (p === target) {
            sfx("reveal");
            flash("gold");
            sparks(null, "gold", 16);
          } else {
            sfx("stamp");
            const tiles = mysteryTiles(index, p, target);
            const hits = tiles.filter((t) => t.state === "hit").length;
            if (hits >= Math.ceil(tiles.length / 2)) setTimeout(() => floater(hits === tiles.length - 1 ? "So close" : `${hits} of ${tiles.length} match`, null, "good"), 420);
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
              setGuesses([...guesses, ...Array.from({ length: Math.max(0, MYSTERY_GUESSES - guesses.length) }, () => -1)]);
            })
          }
        >
          I&apos;m stuck · show who it was
        </button>
      )}
      {hintsOpen > 0 && (
        <div className="space-y-1">
          {hints.slice(0, hintsOpen).map((h) => (
            <p key={h} className="flex items-center gap-2 g-panel-2 px-3 py-2 text-[13px] g-rise">
              <Lightbulb className="h-4 w-4 g-accent" /> {h}
            </p>
          ))}
        </div>
      )}
      <div className="space-y-2">
        {[...guesses].reverse().map((g, gi) => {
          const tiles = mysteryTiles(index, g, target);
          return (
            <div key={`${g}-${gi}`} className="g-panel-2 p-2">
              <p className="mb-1.5 truncate text-[13px] font-bold">{player(index, g).n}</p>
              <div className="grid grid-cols-4 gap-1">
                {tiles.map((t, k) => (
                  <div
                    key={t.key}
                    className={`g-flip flex min-h-[3.3rem] flex-col items-center justify-center rounded-lg border border-[color:var(--g-line)] px-1 text-center ${t.state === "hit" ? "g-tile-good" : t.state === "close" ? "g-tile-near" : "g-tile-bad"}`}
                    style={{ animationDelay: `${k * 70}ms` }}
                  >
                    <span className="text-[9px] font-extrabold uppercase opacity-70">{t.label}</span>
                    <span className="flex items-center gap-0.5 text-[13px] font-bold leading-tight">
                      {t.value}
                      {t.arrow === "up" && <ArrowUp className="h-3 w-3" />}
                      {t.arrow === "down" && <ArrowDown className="h-3 w-3" />}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
