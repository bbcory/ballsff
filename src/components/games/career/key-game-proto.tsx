/**
 * Becoming a Baller — key game preview (NBA). The hands-on part of every
 * season in the full career mode: six spots from a close game against a real
 * team-season, real defenders, odds from your skills, and a timing meter.
 * Nothing is saved or paid yet; this screen exists to be played and judged.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, RefreshCw, Shuffle, Trophy, X } from "lucide-react";

import type { PackIndex } from "@/lib/games/pack";
import { freshSeed } from "@/lib/games/rng";
import {
  ARCHETYPES,
  SKILL_LABEL,
  buildKeyGame,
  finishKeyGame,
  overallOf,
  randomMatchup,
  resolveSpot,
  scoreBefore,
  short,
  spotLine,
  teamLabel,
  timingQuality,
  type Archetype,
  type KeyGame,
  type Matchup,
  type SkillKey,
  type Spot,
  type SpotOption,
  type SpotResult,
} from "@/lib/games/career/key-game";
import { Face, Roll, confetti, sfx } from "@/components/games/kit";
import { ShareButton } from "@/components/chat/share-sheet";

const PREFS = "bb-career-proto";

type Prefs = { name: string; number: string; arch: Archetype };

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Prefs>;
      return {
        name: typeof p.name === "string" ? p.name.slice(0, 24) : "Rookie",
        number: typeof p.number === "string" ? p.number.replace(/\D/g, "").slice(0, 2) : "1",
        arch: ARCHETYPES.some((a) => a.key === p.arch) ? (p.arch as Archetype) : "scorer",
      };
    }
  } catch {
    /* first visit */
  }
  return { name: "Rookie", number: "1", arch: "scorer" };
}

function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS, JSON.stringify(p));
  } catch {
    /* private mode */
  }
}

/** Success word for a spot: offense makes, defense stops. */
function verdict(spot: Spot, r: SpotResult): { word: string; good: boolean } {
  if (spot.kind === "defense") return r.made ? { word: r.stat.stl ? "Steal" : r.stat.blk ? "Block" : "Stop", good: true } : { word: "Scored on", good: false };
  if (spot.kind === "board") return r.made ? { word: r.pts ? "Bucket" : "Board", good: true } : { word: r.oppPts ? "Lost it" : "No luck", good: false };
  if (r.made) return { word: r.stat.ast && !r.stat.pts ? "Assist" : r.stat.tpm ? "Splash" : "Bucket", good: true };
  return { word: r.stat.tov ? "Turnover" : "Miss", good: false };
}

export function KeyGamePreview({ index }: { index: PackIndex }) {
  const [prefs, setPrefs] = useState<Prefs>(() => (typeof window === "undefined" ? { name: "Rookie", number: "1", arch: "scorer" } : loadPrefs()));
  const [seed, setSeed] = useState(() => freshSeed());
  const [phase, setPhase] = useState<"setup" | "play" | "done">("setup");
  const matchup = useMemo<Matchup>(() => randomMatchup(index, seed), [index, seed]);
  const arch = ARCHETYPES.find((a) => a.key === prefs.arch) ?? ARCHETYPES[0]!;

  useEffect(() => savePrefs(prefs), [prefs]);

  const playing = phase !== "setup";
  const game = useMemo<KeyGame | null>(
    () => (playing ? buildKeyGame(index, { skills: arch.skills, name: prefs.name || "Rookie", number: prefs.number || "1", matchup, seed }) : null),
    [playing, index, arch, prefs.name, prefs.number, matchup, seed],
  );

  if (phase === "setup" || !game)
    return (
      <Setup
        index={index}
        prefs={prefs}
        setPrefs={setPrefs}
        matchup={matchup}
        reroll={() => {
          sfx("spin");
          setSeed(freshSeed());
        }}
        start={() => {
          sfx("horn");
          setPhase("play");
        }}
      />
    );

  return (
    <Play
      key={seed}
      index={index}
      game={game}
      prefs={prefs}
      onAgain={() => {
        setSeed(freshSeed());
        setPhase("play");
      }}
      onSetup={() => {
        setSeed(freshSeed());
        setPhase("setup");
      }}
      onDone={() => setPhase("done")}
    />
  );
}

// ---------------------------------------------------------------- setup

function TeamPlate({ index, ts, tag }: { index: PackIndex; ts: number; tag: string }) {
  const t = teamLabel(index, ts);
  return (
    <div className="min-w-0 flex-1 rounded-xl p-3" style={{ background: `linear-gradient(150deg, ${t.color}, color-mix(in oklch, ${t.color} 40%, black))` }}>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">{tag}</p>
      <p className="truncate g-title text-2xl text-white">
        {t.season} {t.name}
      </p>
      <p className="text-[12px] font-semibold text-white/80">{t.record}</p>
    </div>
  );
}

function Setup({
  index,
  prefs,
  setPrefs,
  matchup,
  reroll,
  start,
}: {
  index: PackIndex;
  prefs: Prefs;
  setPrefs: (f: (p: Prefs) => Prefs) => void;
  matchup: Matchup;
  reroll: () => void;
  start: () => void;
}) {
  const arch = ARCHETYPES.find((a) => a.key === prefs.arch) ?? ARCHETYPES[0]!;
  const top = (Object.keys(arch.skills) as SkillKey[]).sort((a, b) => arch.skills[b] - arch.skills[a]).slice(0, 3);
  return (
    <div className="space-y-4 pb-6">
      <section className="g-panel overflow-hidden p-4 g-rise">
        <span className="g-chip">Preview</span>
        <h1 className="mt-2 g-title g-title-xl g-chrome">Becoming a Baller</h1>
        <p className="mt-2 text-[13px] leading-snug g-dim">
          This is the key game, the part of every season you play by hand. Six big moments in a close game against a real team. Real defenders, odds from your skills, and your timing decides the roll.
        </p>
      </section>

      <section className="g-panel p-4 g-rise" style={{ animationDelay: "40ms" }}>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] g-dim">Your player</p>
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Name</span>
            <input
              value={prefs.name}
              maxLength={24}
              onChange={(e) => setPrefs((p) => ({ ...p, name: e.target.value }))}
              placeholder="Name"
              className="h-11 w-full rounded-xl border border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] px-3 text-[16px] font-semibold outline-none"
            />
          </label>
          <label className="w-20">
            <span className="sr-only">Number</span>
            <input
              value={prefs.number}
              inputMode="numeric"
              maxLength={2}
              onChange={(e) => setPrefs((p) => ({ ...p, number: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
              placeholder="#"
              className="h-11 w-full rounded-xl border border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] px-3 text-center font-display text-2xl outline-none"
            />
          </label>
        </div>

        <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.16em] g-dim">Style</p>
        <div className="grid grid-cols-1 gap-2">
          {ARCHETYPES.map((a) => {
            const on = a.key === prefs.arch;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => {
                  sfx("tap");
                  setPrefs((p) => ({ ...p, arch: a.key }));
                }}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${on ? "border-[color:var(--ga)] bg-[color:color-mix(in_oklch,var(--ga)_14%,transparent)]" : "border-[color:var(--g-line)] bg-[color:var(--g-panel-2)]"}`}
              >
                <span className="w-10 text-center font-display text-3xl leading-none" style={{ color: on ? "var(--ga)" : undefined }}>
                  {overallOf(a.skills)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block g-title text-xl">{a.label}</span>
                  <span className="block truncate text-[12px] g-dim">{a.blurb}</span>
                </span>
                {on && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--ga)" }} />}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] g-dim">
          Best skills: {top.map((k) => `${SKILL_LABEL[k]} ${arch.skills[k]}`).join(" · ")}
        </p>
        <p className="mt-1 text-[11px] g-dim">In the full mode these come from your wheel spins and grow every season.</p>
      </section>

      <section className="g-panel p-4 g-rise" style={{ animationDelay: "80ms" }}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] g-dim">Tonight</p>
          <button type="button" onClick={reroll} className="g-btn-ghost min-h-0 px-3 py-1.5 text-[11px]">
            <Shuffle className="h-3.5 w-3.5" /> New matchup
          </button>
        </div>
        <div className="flex items-stretch gap-2">
          <TeamPlate index={index} ts={matchup.myTs} tag="Your team" />
          <span className="self-center g-title text-xl g-dim">vs</span>
          <TeamPlate index={index} ts={matchup.oppTs} tag={matchup.home ? "Visiting" : "At their place"} />
        </div>
      </section>

      <button type="button" className="g-btn w-full" onClick={start}>
        Tip off
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- play

function Scoreboard({ index, game, me, opp, quarter, clock, step }: { index: PackIndex; game: KeyGame; me: number; opp: number; quarter: number; clock: string; step: number }) {
  const a = teamLabel(index, game.config.matchup.myTs);
  const b = teamLabel(index, game.config.matchup.oppTs);
  const side = (t: typeof a, score: number, lead: boolean) => (
    <div className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(160deg, ${t.color}, color-mix(in oklch, ${t.color} 35%, black))` }}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">{t.season}</span>
        <span className="block truncate font-display text-xl leading-none text-white">{t.abbr}</span>
      </span>
      <Roll value={score} ms={600} className={`font-display text-4xl leading-none ${lead ? "text-white" : "text-white/70"}`} />
    </div>
  );
  return (
    <div className="sticky top-[calc(var(--safe-top)+6.5rem)] z-20 overflow-hidden rounded-2xl border border-[color:var(--g-line)] shadow-xl">
      <div className="flex">
        {side(a, me, me >= opp)}
        <div className="flex w-16 shrink-0 flex-col items-center justify-center bg-black/80 text-white">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">{quarter > 4 ? "OT" : `Q${quarter}`}</span>
          <span className="font-display text-xl leading-none tabular-nums">{clock}</span>
        </div>
        {side(b, opp, opp > me)}
      </div>
      <div className="flex gap-1 bg-black/70 px-3 py-1.5">
        {game.spots.map((s, i) => (
          <span key={s.id} className="h-1.5 flex-1 rounded-full" style={{ background: i < step ? "var(--ga)" : i === step ? "color-mix(in oklch, var(--ga) 55%, white)" : "rgb(255 255 255 / 0.18)" }} />
        ))}
      </div>
    </div>
  );
}

function OptionCard({ option, onPick, disabled, chosen }: { option: SpotOption; onPick: () => void; disabled: boolean; chosen: boolean }) {
  const lo = Math.round(option.lo * 100);
  const hi = Math.round(option.hi * 100);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-transform active:scale-[0.98] ${chosen ? "border-[color:var(--ga)] bg-[color:color-mix(in_oklch,var(--ga)_16%,transparent)]" : "border-[color:var(--g-line)] bg-[color:var(--g-panel-2)]"} ${disabled && !chosen ? "opacity-40" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block g-title text-xl leading-tight">{option.label}</span>
        <span className="block truncate text-[11.5px] g-dim">{option.detail}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-display text-2xl leading-none tabular-nums">
          {lo}–{hi}
          <span className="text-sm">%</span>
        </span>
        {option.value > 0 && <span className="block text-[10px] font-bold uppercase tracking-wide g-dim">{option.value} pts</span>}
      </span>
    </button>
  );
}

/** The timing meter: a needle sweeps back and forth; stop it in the middle. */
function Meter({ speed, onStop }: { speed: number; onStop: (needle: number) => void }) {
  const needle = useRef<HTMLDivElement | null>(null);
  const t0 = useRef(0);
  const stopped = useRef(false);
  useEffect(() => {
    t0.current = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      if (stopped.current) return;
      const x = posAt(t);
      if (needle.current) needle.current.style.left = `${x * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function posAt(t: number) {
    const phase = (((t - t0.current) / 1000) * speed) % 2;
    return phase <= 1 ? phase : 2 - phase;
  }
  const stop = () => {
    if (stopped.current) return;
    stopped.current = true;
    const x = posAt(performance.now());
    if (needle.current) needle.current.style.left = `${x * 100}%`;
    onStop(x);
  };
  return (
    <button type="button" onClick={stop} className="block w-full select-none rounded-2xl border border-[color:var(--g-line)] bg-black/50 p-4 text-left [-webkit-tap-highlight-color:transparent]" aria-label="Stop the meter">
      <div className="relative h-10 overflow-hidden rounded-lg" style={{ background: "linear-gradient(90deg, oklch(0.55 0.2 25) 0%, oklch(0.75 0.17 75) 32%, oklch(0.8 0.2 145) 44%, oklch(0.85 0.22 145) 50%, oklch(0.8 0.2 145) 56%, oklch(0.75 0.17 75) 68%, oklch(0.55 0.2 25) 100%)" }}>
        <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white/80" />
        <div ref={needle} className="absolute inset-y-[-4px] w-[6px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_white]" style={{ left: "0%" }} />
      </div>
      <p className="mt-3 text-center g-title text-2xl">Tap to release</p>
    </button>
  );
}

function Play({ index, game, prefs, onAgain, onSetup, onDone }: { index: PackIndex; game: KeyGame; prefs: Prefs; onAgain: () => void; onSetup: () => void; onDone: () => void }) {
  const [results, setResults] = useState<SpotResult[]>([]);
  const [chosen, setChosen] = useState<SpotOption | null>(null);
  const [reveal, setReveal] = useState<SpotResult | null>(null);
  const step = results.length;
  const finished = step >= game.spots.length && !reveal;
  const spot = game.spots[Math.min(step, game.spots.length - 1)]!;
  const score = finished ? null : scoreBefore(game, step, results);
  const final = useMemo(() => (step >= game.spots.length ? finishKeyGame(game, results) : null), [game, results, step]);

  useEffect(() => {
    if (finished && final) {
      onDone();
      if (final.won) {
        sfx("win");
        confetti(90);
      } else sfx("lose");
    }
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  if (finished && final) return <Final index={index} game={game} prefs={prefs} results={results} final={final} onAgain={onAgain} onSetup={onSetup} />;

  const shown = reveal
    ? (() => {
        const d = scoreBefore(game, step, results);
        return { me: d.me + reveal.pts, opp: d.opp + reveal.oppPts };
      })()
    : score!;
  const speed = spot.kind === "clutch" ? 1.35 : 0.95 + step * 0.04;
  const v = reveal ? verdict(spot, reveal) : null;

  return (
    <div className="space-y-3 pb-6">
      <Scoreboard index={index} game={game} me={shown.me} opp={shown.opp} quarter={spot.quarter} clock={spot.clock} step={step} />

      <section key={spot.id} className="g-panel p-4 g-rise">
        <div className="flex items-center gap-3">
          <Face index={index} p={spot.rival.p} color={teamLabel(index, game.config.matchup.oppTs).color} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] g-dim">{spot.kind === "defense" ? "You're guarding" : spot.kind === "board" ? "Battling" : "Guarded by"}</p>
            <p className="truncate g-title text-2xl">{spot.rival.name}</p>
            <p className="text-[11.5px] g-dim">
              {spot.rival.pos} · {spot.rival.ppg.toFixed(1)} PPG · {spot.kind === "defense" ? `Shooting ${spot.rival.shooting}` : spot.kind === "pnr" || spot.kind === "board" ? `Rim D ${spot.rival.interiorD}` : `Perimeter D ${spot.rival.perimD}`}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[16px] font-semibold leading-snug">{spotLine(spot, shown.me, shown.opp)}</p>
        {spot.mate && (
          <p className="mt-1 text-[12px] g-dim">
            On the floor with you: {spot.mate.name} ({spot.mate.ppg.toFixed(1)} PPG{spot.mate.tpPct > 0.3 ? `, ${(spot.mate.tpPct * 100).toFixed(0)}% from three` : ""})
          </p>
        )}
      </section>

      {!chosen && !reveal && (
        <div className="space-y-2">
          {spot.options.map((o) => (
            <OptionCard
              key={o.key}
              option={o}
              chosen={false}
              disabled={false}
              onPick={() => {
                sfx("lock");
                setChosen(o);
              }}
            />
          ))}
        </div>
      )}

      {chosen && !reveal && (
        <div className="space-y-2 g-rise">
          <OptionCard option={chosen} chosen disabled onPick={() => undefined} />
          <Meter
            speed={speed}
            onStop={(needle) => {
              const timing = timingQuality(needle);
              const r = resolveSpot(game, step, chosen.key, timing);
              const good = verdict(spot, r).good;
              sfx(good ? "stamp" : "buzz");
              setReveal(r);
            }}
          />
          <button type="button" className="w-full text-center text-[12px] g-dim" onClick={() => setChosen(null)}>
            Change my mind
          </button>
        </div>
      )}

      {reveal && v && (
        <section className="g-panel overflow-hidden p-4 text-center">
          <p className="g-title text-5xl" style={{ color: v.good ? "oklch(0.85 0.2 145)" : "oklch(0.7 0.2 25)", animation: "g-stamp .45s cubic-bezier(.2,.8,.2,1) both" }}>
            {v.word}
          </p>
          <p className="mt-2 text-[15px] font-semibold leading-snug">{reveal.line}</p>
          <p className="mt-2 text-[11.5px] g-dim">
            Timing {Math.round(reveal.timing * 100)}% · {Math.round(reveal.chance * 100)}% chance
          </p>
          <button
            type="button"
            className="g-btn mt-4 w-full"
            onClick={() => {
              sfx("tap");
              const next = [...results, reveal];
              setReveal(null);
              setChosen(null);
              setResults(next);
            }}
          >
            {step + 1 >= game.spots.length ? "Final buzzer" : "Next moment"}
          </button>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- result

function Final({
  index,
  game,
  prefs,
  results,
  final,
  onAgain,
  onSetup,
}: {
  index: PackIndex;
  game: KeyGame;
  prefs: Prefs;
  results: SpotResult[];
  final: ReturnType<typeof finishKeyGame>;
  onAgain: () => void;
  onSetup: () => void;
}) {
  const a = teamLabel(index, game.config.matchup.myTs);
  const b = teamLabel(index, game.config.matchup.oppTs);
  const l = final.line;
  const box: Array<[string, string]> = [
    ["PTS", String(l.pts)],
    ["REB", String(l.reb)],
    ["AST", String(l.ast)],
    ["STL", String(l.stl)],
    ["BLK", String(l.blk)],
    ["TOV", String(l.tov)],
    ["FG", `${l.fgm}-${l.fga}`],
    ["3P", `${l.tpm}-${l.tpa}`],
    ["FT", `${l.ftm}-${l.fta}`],
  ];
  const clutch = results[results.length - 1];
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel overflow-hidden p-0 g-rise">
        <div className="p-4 text-center" style={{ background: `linear-gradient(160deg, color-mix(in oklch, ${a.color} 70%, transparent), transparent)` }}>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] g-dim">
            Final{final.overtime ? " · OT" : ""} · {a.season} {a.name} vs {b.name}
          </p>
          <p className="mt-1 g-title g-title-xl" style={{ color: final.won ? "oklch(0.85 0.2 145)" : "oklch(0.72 0.2 25)" }}>
            {final.won ? "W" : "L"} {final.me}–{final.opp}
          </p>
          <p className="mt-1 text-[14px] font-semibold">{final.headline}</p>
        </div>
        <div className="flex items-center gap-4 border-t border-[color:var(--g-line)] p-4">
          <div className="g-ring grid h-20 w-20 shrink-0 place-items-center" style={{ "--p": final.grade / 10 } as CSSProperties}>
            <div className="grid h-[66px] w-[66px] place-items-center rounded-full bg-[color:var(--g-bg)]">
              <span className="font-display text-3xl leading-none">{final.grade.toFixed(1)}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="g-title text-2xl">
              #{prefs.number || "1"} {prefs.name || "Rookie"}
            </p>
            <p className="text-[12px] g-dim">Key game grade, out of 10</p>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1.5 px-4 pb-4 sm:grid-cols-9">
          {box.map(([k, val]) => (
            <div key={k} className="rounded-lg bg-[color:var(--g-panel-2)] px-1 py-1.5 text-center">
              <p className="font-display text-xl leading-none tabular-nums">{val}</p>
              <p className="text-[9.5px] font-bold uppercase tracking-wide g-dim">{k}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="g-panel p-4">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] g-dim">Your moments</p>
        <ol className="space-y-2">
          {results.map((r, i) => {
            const spot = game.spots[i]!;
            const opt = spot.options.find((o) => o.key === r.option);
            const v = verdict(spot, r);
            return (
              <li key={spot.id} className="flex items-start gap-2.5">
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${v.good ? "bg-[oklch(0.7_0.18_145)]" : "bg-[oklch(0.6_0.2_25)]"}`}>
                  {v.good ? <Check className="h-3 w-3 text-black" strokeWidth={3} /> : <X className="h-3 w-3 text-black" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold uppercase tracking-wide g-dim">
                    Q{spot.quarter} {spot.clock} · {opt?.label} vs {short(spot.rival.name)}
                  </span>
                  <span className="block text-[13.5px] leading-snug">{r.line}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="g-btn col-span-2" onClick={onAgain}>
          <RefreshCw className="h-5 w-5" /> Next game
        </button>
        <button type="button" className="g-btn-ghost" onClick={onSetup}>
          <Trophy className="h-4 w-4" /> Change style
        </button>
        <ShareButton
          label="Send"
          className="g-btn-ghost"
          share={() => ({
            kind: "games",
            path: "/games/career",
            kicker: "Becoming a Baller · Key game",
            title: `${final.won ? "W" : "L"} ${final.me}–${final.opp}${final.overtime ? " (OT)" : ""} vs the ${b.season} ${b.name}`,
            subtitle: `#${prefs.number || "1"} ${prefs.name || "Rookie"} · ${l.pts} PTS, ${l.reb} REB, ${l.ast} AST · Grade ${final.grade.toFixed(1)}`,
            badge: final.won ? "Win" : "Loss",
            accent: a.color,
            rows: clutch ? [{ label: "Last shot", value: verdict(game.spots[game.spots.length - 1]!, clutch).word, sub: clutch.line }] : [],
          })}
        />
      </div>
      <p className="px-1 text-center text-[11px] g-dim">Preview: results aren't saved and don't pay BB Points yet.</p>
    </div>
  );
}

