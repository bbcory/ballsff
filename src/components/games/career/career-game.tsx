/**
 * Becoming a Baller: your Build-a-Baller player's career. Draft night, then a
 * season at a time on a real team, an offseason to train, free agency when a
 * contract ends, and a Hall of Fame verdict at the end. Saved on the device.
 * Variety stays inside the same loop: season stories on the season card, one
 * event and the training roll in the offseason, offer types and counters in
 * free agency.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, ChevronRight, Crown, Dumbbell, Flag, Medal, Sparkles, Trophy } from "lucide-react";

import { player, row, type PackIndex } from "@/lib/games/pack";
import { buildersFor, builderVersion, finishBuild, replayBuild, type BuilderAction, type BuilderConfig } from "@/lib/games/builder";
import { ratingCache } from "@/lib/games/ratings";
import { freshSeed } from "@/lib/games/rng";
import { SPORT_GAMES, type GameSport } from "@/lib/games/sports";
import {
  CAREER_SPORTS,
  currentTeam,
  applyCareer,
  draftClasses,
  money,
  nextSeasonRating,
  potentialShown,
  replayCareerCounted,
  skillRatings,
  summarize,
  trainingPreview,
  type CareerAction,
  type CareerConfig,
  type CareerState,
  type Offer,
  type SeasonRecord,
  type TrainMode,
} from "@/lib/games/career/career";
import { askConfirm } from "@/components/confirm-host";
import { ShareButton } from "@/components/chat/share-button";
import { Roll, confetti, sfx } from "@/components/games/kit";
import { rowLabel } from "@/components/games/stat-lines";

// ---------------------------------------------------------------- saves

type Build = { config: BuilderConfig; actions: BuilderAction[] };
type Save = { config: CareerConfig; actions: CareerAction[]; draftSeen: boolean };

const saveKey = (sport: GameSport, version: string) => `bb-career:${sport}:${version}`;
const PENDING = "bb-career-pending";

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or private mode */
  }
}

/** Called from Build-a-Baller's result: hand the finished build to the career screen. */
export function startCareerFromBuild(sport: GameSport, version: string, build: Build) {
  writeJson(PENDING, { sport, version, build });
}

function readPending(sport: GameSport): { version: string; build: Build } | null {
  const p = readJson<{ sport: GameSport; version: string; build: Build }>(PENDING);
  return p && p.sport === sport ? { version: p.version, build: p.build } : null;
}

// ---------------------------------------------------------------- shared bits

function tone(r: number) {
  return r >= 90 ? "g-good" : r >= 80 ? "g-accent" : r >= 70 ? "" : "g-dim";
}

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">{children}</p>;
}

function Plate({ color, children, className = "" }: { color: string; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[1.2rem] border border-[color:var(--g-line)] ${className}`} style={{ background: `linear-gradient(150deg, color-mix(in oklch, ${color} 85%, black), color-mix(in oklch, ${color} 25%, var(--g-bg)) 75%)` }}>
      {children}
    </div>
  );
}

function AwardChips({ awards }: { awards: string[] }) {
  if (!awards.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {awards.map((a) => (
        <span key={a} className={`g-chip ${a === "Champion" ? "!bg-[oklch(0.8_0.15_85)] !text-black" : ""}`}>
          {a === "Champion" ? <Trophy className="h-3.5 w-3.5" /> : <Medal className="h-3.5 w-3.5" />}
          {a}
        </span>
      ))}
    </div>
  );
}

function StatGrid({ line }: { line: Array<{ label: string; value: string }> }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {line.map((x) => (
        <div key={x.label} className="g-panel-2 p-2 text-center">
          <p className="font-display text-xl leading-none tabular-nums">{x.value}</p>
          <p className="text-[9.5px] font-bold uppercase g-dim">{x.label}</p>
        </div>
      ))}
    </div>
  );
}

function SeasonTable({ seasons }: { seasons: SeasonRecord[] }) {
  if (!seasons.length) return null;
  return (
    <div className="g-panel overflow-hidden p-3">
      <Label>Career</Label>
      <div className="mt-2 max-h-96 overflow-y-auto">
        <table className="w-full text-[12px]">
          <tbody>
            {[...seasons].reverse().map((s) => (
              <tr key={s.n} className="border-b border-[color:var(--g-line)] align-top">
                <td className="py-1.5 pr-2">
                  <span className="block font-display text-base leading-none">{s.label}</span>
                  <span className="text-[10px] g-dim">Age {s.age}</span>
                </td>
                <td className="py-1.5 pr-2">
                  <span className="inline-block rounded px-1.5 py-0.5 font-display text-sm text-white" style={{ background: s.color }}>
                    {s.abbr}
                  </span>
                </td>
                <td className={`py-1.5 pr-2 font-display text-lg leading-none ${tone(s.rating)}`}>{s.rating}</td>
                <td className="py-1.5 g-dim">
                  {s.line.slice(0, 3).map((x) => `${x.value} ${x.label}`).join(" · ")}
                  <span className="block text-[10.5px]">
                    {s.wins}-{s.losses} · {s.champion ? <span className="font-bold text-[oklch(0.82_0.15_85)]">Champion</span> : s.result}
                  </span>
                  {s.awards.filter((a) => a !== "Champion").length > 0 && <span className="block text-[10.5px] g-accent">{s.awards.filter((a) => a !== "Champion").join(" · ")}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** What happened this offseason (growth, event outcomes, training, trades). */
function News({ items, title = "This offseason" }: { items: string[]; title?: string }) {
  if (!items.length) return null;
  return (
    <div className="g-panel p-3">
      <Label>{title}</Label>
      <ul className="mt-1.5 space-y-1">
        {items.map((n, i) => (
          <li key={i} className="flex gap-2 text-[13px]">
            <span className="g-accent">•</span>
            <span>{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- entry

export function CareerGame({ index, sport, version: wanted }: { index: PackIndex; sport: GameSport; version: string | undefined }) {
  const versions = buildersFor(sport);
  const [version, setVersion] = useState(() => {
    const pending = typeof window === "undefined" ? null : readPending(sport);
    if (pending && builderVersion(sport, pending.version)) return pending.version;
    return wanted && builderVersion(sport, wanted) ? wanted : (versions[0]?.key ?? "baller");
  });
  const [save, setSaveState] = useState<Save | null>(() => (typeof window === "undefined" ? null : readJson<Save>(saveKey(sport, version))));
  const [pending, setPending] = useState(() => (typeof window === "undefined" ? null : readPending(sport)));

  useEffect(() => {
    setSaveState(readJson<Save>(saveKey(sport, version)));
  }, [sport, version]);

  const setSave = (next: Save | null) => {
    writeJson(saveKey(sport, version), next);
    setSaveState(next);
  };

  const v = builderVersion(sport, version);
  if (!CAREER_SPORTS.includes(sport) || !v) return <Intro sport={sport} version={version} setVersion={setVersion} />;

  if (save) return <Career key={`${sport}-${version}-${save.config.seed}`} index={index} save={save} setSave={setSave} />;

  if (pending && pending.version === version)
    return (
      <NewCareer
        index={index}
        sport={sport}
        version={version}
        build={pending.build}
        onStart={(config) => {
          writeJson(PENDING, null);
          setPending(null);
          sfx("horn");
          setSave({ config, actions: [], draftSeen: false });
        }}
        onDiscard={() => {
          writeJson(PENDING, null);
          setPending(null);
        }}
      />
    );

  return <Intro sport={sport} version={version} setVersion={setVersion} />;
}

function Intro({ sport, version, setVersion }: { sport: GameSport; version: string; setVersion: (v: string) => void }) {
  const versions = buildersFor(sport);
  const ok = CAREER_SPORTS.includes(sport);
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel p-5 text-center g-rise">
        <p className="g-title g-title-xl g-chrome">Becoming a Baller</p>
        <p className="mt-2 text-[13.5px] leading-snug g-dim">
          Build your player on the wheel, get drafted by a real team based on how good you made him, play out your seasons, pick a new team when your contract runs out, and find out if you make the Hall of Fame.
        </p>
      </section>
      {!ok ? (
        <p className="g-panel p-4 text-center text-sm g-dim">Career mode is for the NBA, WNBA, NFL, MLB and NHL. Pick one of those sports above.</p>
      ) : (
        <>
          {versions.length > 1 && (
            <div className="flex gap-1">
              {versions.map((x) => (
                <button key={x.key} type="button" onClick={() => setVersion(x.key)} className={`h-9 flex-1 rounded-full text-[12px] font-extrabold uppercase ${version === x.key ? "g-btn !min-h-9 !rounded-full !text-base" : "g-panel-2"}`}>
                  {x.label.replace("Build a ", "").replace("Build an ", "")}
                </button>
              ))}
            </div>
          )}
          <ol className="g-panel space-y-2 p-4 text-[13.5px]">
            {[
              "Spin 10 real players and take one attribute from each.",
              "Your overall decides where you go in the draft.",
              "Play each season on a real team, against the real league.",
              "When your contract ends, pick from the teams that want you.",
              "Retire and get your Hall of Fame verdict.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full font-display text-sm" style={{ background: "var(--ga)", color: "var(--games-foreground)" }}>
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
          <Link to="/games/$sport/$game" params={{ sport, game: "builder" }} search={{ mode: "unlimited", v: version }} onClick={() => sfx("spin")} className="g-btn w-full">
            Build your player <ChevronRight className="h-5 w-5" />
          </Link>
          <p className="text-center text-[11.5px] g-dim">When your build is done, tap "Become a Baller" on the result.</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- new career

function NewCareer({ index, sport, version, build, onStart, onDiscard }: { index: PackIndex; sport: GameSport; version: string; build: Build; onStart: (c: CareerConfig) => void; onDiscard: () => void }) {
  const values = ratingCache(index).value;
  const result = useMemo(() => {
    try {
      const st = replayBuild(index, build.config, build.actions);
      return st.done ? finishBuild(index, st, values) : null;
    } catch {
      return null;
    }
  }, [index, build, values]);
  const classes = useMemo(() => draftClasses(index, sport), [index, sport]);
  const [season, setSeason] = useState(() => classes.find((c) => !c.projected)?.season ?? classes[0]?.season ?? index.lastFull);
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  if (!result) return <p className="g-panel p-4 text-center">That build didn't load. Build a new player.</p>;
  const v = builderVersion(sport, version)!;
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel p-4 g-rise">
        <Label>Your build</Label>
        <div className="mt-1 flex items-end justify-between">
          <p className="g-title text-3xl">{v.label.replace("Build a ", "").replace("Build an ", "")}</p>
          <p className={`g-title text-5xl leading-none ${tone(result.overall)}`}>{result.overall}</p>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1">
          {result.skills.map((s) => (
            <div key={s.key} className="flex items-center justify-between rounded-lg bg-[color:var(--g-panel-2)] px-2 py-1 text-[12px]">
              <span>{s.label}</span>
              <span className={`font-display text-lg ${tone(s.rating)}`}>{s.rating}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="g-panel space-y-3 p-4">
        <Label>Who are you</Label>
        <div className="flex gap-2">
          <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Player name" className="h-11 min-w-0 flex-1 rounded-xl border border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] px-3 text-[16px] font-semibold outline-none" />
          <input value={number} inputMode="numeric" maxLength={2} onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="#" className="h-11 w-16 rounded-xl border border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] text-center font-display text-2xl outline-none" />
        </div>
        <Label>Draft class</Label>
        <select value={season} onChange={(e) => setSeason(Number(e.target.value))} className="h-11 w-full rounded-xl border border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] px-3 text-[16px] font-semibold outline-none">
          {classes.map((c) => (
            <option key={c.season} value={c.season}>
              {c.label}
              {c.projected ? " (today: future seasons are projected)" : ""}
            </option>
          ))}
        </select>
        <p className="text-[11.5px] g-dim">You join the real league from that draft on: real teams, real teammates, real rivals.</p>
      </section>
      <button
        type="button"
        className="g-btn w-full"
        onClick={() =>
          onStart({
            sport,
            version,
            build,
            rookieSeason: season,
            name: name.trim() || "Rookie",
            number: number || "0",
            seed: freshSeed(),
          })
        }
      >
        Go to the draft
      </button>
      <button type="button" className="w-full text-center text-[12px] g-dim" onClick={onDiscard}>
        Use a different build
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- the career

function Career({ index, save, setSave }: { index: PackIndex; save: Save; setSave: (s: Save | null) => void }) {
  const values = ratingCache(index).value;
  const replay = useMemo(() => {
    try {
      return replayCareerCounted(index, save.config, save.actions, values);
    } catch {
      return null;
    }
  }, [index, save, values]);
  const state = replay?.state ?? null;
  // An older save can hold a step the current engine doesn't accept: keep the career up to there.
  useEffect(() => {
    if (replay && replay.applied < save.actions.length) setSave({ ...save, actions: save.actions.slice(0, replay.applied) });
  }, [replay]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state)
    return (
      <div className="g-panel p-5 text-center">
        <p className="g-title text-3xl">Career didn't load</p>
        <p className="mt-1 text-sm g-dim">The player data changed since this save.</p>
        <button type="button" className="g-btn mt-4" onClick={() => setSave(null)}>
          Start over
        </button>
      </div>
    );

  const act = (a: CareerAction) => {
    try {
      const next = applyCareer(index, state, a, values);
      setSave({ ...save, actions: [...save.actions, a] });
      return next;
    } catch {
      return null;
    }
  };

  if (!save.draftSeen) return <DraftNight index={index} state={state} onDone={() => setSave({ ...save, draftSeen: true })} />;
  if (state.phase === "retired") return <Retired index={index} state={state} onNew={() => setSave(null)} />;
  if (state.phase === "freeAgency") return <FreeAgency state={state} onSign={(o, years) => act({ t: "sign", team: o.team, years })} onCounter={(o) => act({ t: "counter", team: o.team })} onRetire={() => act({ t: "retire" })} />;
  if (state.phase === "offseason")
    return (
      <Offseason
        index={index}
        state={state}
        onTrain={(skill, mode) => act({ t: "train", skill, mode })}
        onEvent={(choice) => act({ t: "event", choice })}
        onRequestTrade={() => act({ t: "requestTrade" })}
        onTradeTo={(team) => act({ t: "tradeTo", team })}
        onRetire={() => act({ t: "retire" })}
      />
    );
  return (
    <Hub
      index={index}
      state={state}
      onSim={() => {
        sfx("horn");
        const next = act({ t: "sim" });
        const last = next?.seasons[next.seasons.length - 1];
        if (last?.champion) {
          sfx("win");
          confetti(110);
        }
      }}
      onRetire={() => act({ t: "retire" })}
    />
  );
}

function PlayerHeader({ index, state }: { index: PackIndex; state: CareerState }) {
  const values = ratingCache(index).value;
  const ovr = nextSeasonRating(index, state, values);
  const team = currentTeam(index, state);
  const color = team.color;
  const teamName = team.name;
  return (
    <Plate color={color} className="p-4">
      <div className="flex items-center gap-3">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-black/30 font-display text-4xl text-white">{state.config.number}</span>
        <div className="min-w-0 flex-1 text-white">
          <p className="truncate g-title text-3xl leading-none">{state.config.name}</p>
          <p className="mt-1 truncate text-[12.5px] text-white/80">
            {teamName ? `${teamName} · ` : ""}Age {state.age}
          </p>
          <p className="text-[11.5px] text-white/70">
            {state.contractLeft > 0 ? `Contract: ${state.contractLeft} of ${state.contractYears} years left · ${money(state.salary)}/yr` : "Contract up"}
          </p>
          <p className="text-[11.5px] text-white/70">
            {potentialShown(state).label}: <span className="font-bold text-white">{potentialShown(state).grade}</span>
            {state.injuries.length ? ` · ${state.injuries.length} ${state.injuries.length === 1 ? "injury" : "injuries"}` : ""}
          </p>
        </div>
        <div className="text-right text-white">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">OVR</p>
          <p className="g-title text-5xl leading-none">
            <Roll value={ovr} />
          </p>
        </div>
      </div>
    </Plate>
  );
}

function DraftNight({ index, state, onDone }: { index: PackIndex; state: CareerState; onDone: () => void }) {
  const d = state.draft;
  const youAt = d.board.findIndex((p) => p.you);
  const [shown, setShown] = useState(0);
  const total = d.undrafted ? 0 : youAt + 1;
  useEffect(() => {
    if (shown >= total) {
      if (total > 0) {
        sfx("win");
        if (d.overall <= 5) confetti(90);
      }
      return;
    }
    const t = setTimeout(() => {
      sfx(shown + 1 === total ? "stamp" : "tick");
      setShown((n) => n + 1);
    }, shown + 1 === total ? 1300 : 750);
    return () => clearTimeout(t);
  }, [shown, total]); // eslint-disable-line react-hooks/exhaustive-deps
  const team = currentTeam(index, state);
  const done = shown >= total;
  const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel p-4 text-center">
        <Label>Draft night</Label>
        <p className="mt-1 g-title text-4xl g-chrome">{d.label}</p>
        <p className="text-[12px] g-dim">
          Your overall going in: {d.rating} · Scouts grade your potential <span className="font-bold g-accent">{state.scoutGrade}</span>
        </p>
      </section>
      {!d.undrafted && (
        <div className="space-y-1.5">
          {d.board.slice(0, Math.min(shown, youAt + 1)).map((p) => (
            <div key={p.overall} className={`flex items-center gap-3 rounded-xl border px-3 py-2 g-rise ${p.you ? "border-[color:var(--ga)]" : "border-[color:var(--g-line)] bg-[color:var(--g-panel-2)]"}`} style={p.you ? { background: `linear-gradient(120deg, ${p.color}, color-mix(in oklch, ${p.color} 30%, var(--g-bg)))` } : undefined}>
              <span className="w-10 text-center">
                <span className="block font-display text-xl leading-none">{p.overall}</span>
                <span className="block text-[9px] font-bold uppercase g-dim">R{p.round}</span>
              </span>
              <span className="inline-block min-w-11 rounded px-1.5 py-0.5 text-center font-display text-sm text-white" style={{ background: p.color }}>
                {p.abbr}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{p.you ? `${state.config.name}` : (p.name ?? p.teamName)}</span>
              {p.pos && !p.you && <span className="text-[11px] g-dim">{p.pos}</span>}
            </div>
          ))}
        </div>
      )}
      {done && (
        <Plate color={team.color} className="p-5 text-center text-white g-rise">
          {d.undrafted ? (
            <>
              <p className="g-title text-4xl">Undrafted</p>
              <p className="mt-2 text-[14px] text-white/85">Nobody called your name. The {team.name} gave you a one-year deal to prove it.</p>
            </>
          ) : (
            <>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/75">
                With the {ord(d.pick)} pick{d.round > 1 ? ` of round ${d.round}` : ""}
              </p>
              <p className="mt-1 g-title text-4xl leading-tight">The {team.name} select</p>
              <p className="mt-2 g-title text-5xl leading-none">
                #{state.config.number} {state.config.name}
              </p>
              <p className="mt-2 text-[12.5px] text-white/80">
                Pick {d.overall} overall · {state.contractYears}-year rookie deal at {money(state.salary)}/yr
              </p>
            </>
          )}
        </Plate>
      )}
      {done ? (
        <>
          <button type="button" className="g-btn w-full" onClick={onDone}>
            Start your rookie season
          </button>
          <ShareButton
            label="Send to a chat"
            className="g-btn-ghost w-full"
            share={() => ({
              kind: "games",
              path: "/games/career",
              kicker: `Becoming a Baller · ${d.label}`,
              title: d.undrafted ? `#${state.config.number} ${state.config.name} went undrafted, signed by the ${team.name}` : `#${state.config.number} ${state.config.name}: pick ${d.overall} to the ${team.name}`,
              subtitle: `${d.rating} overall going in`,
              accent: team.color.startsWith("#") ? team.color : null,
            })}
          />
        </>
      ) : (
        <button type="button" className="w-full text-center text-[12px] g-dim" onClick={() => setShown(total)}>
          Skip to my pick
        </button>
      )}
    </div>
  );
}

function Hub({ index, state, onSim, onRetire }: { index: PackIndex; state: CareerState; onSim: () => void; onRetire: () => void }) {
  const sport = state.config.sport;
  const label = SPORT_GAMES[sport].splitYear ? `${state.season - 1}-${String(state.season).slice(-2)}` : String(state.season);
  return (
    <div className="space-y-3 pb-6">
      <PlayerHeader index={index} state={state} />
      <News items={state.news} />
      <button type="button" className="g-btn w-full" onClick={onSim}>
        Play the {label} season
      </button>
      <Skills state={state} />
      <SeasonTable seasons={state.seasons} />
      {state.seasons.length > 0 && <RetireButton onRetire={onRetire} />}
    </div>
  );
}

function Skills({ state, pick, onPick, gain, chip }: { state: CareerState; pick?: string | null; onPick?: (k: string) => void; gain?: number; chip?: string }) {
  return (
    <div className="g-panel p-3">
      <Label>{onPick ? "Train one attribute" : "Attributes"}</Label>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {skillRatings(state).map((s) => {
          const on = pick === s.key;
          const body = (
            <>
              <span className="text-[12px] font-bold">{s.label}</span>
              <span className="flex items-baseline gap-1">
                {onPick && chip ? <span className="text-[11px] font-bold g-good">{chip}</span> : onPick && gain ? <span className="text-[11px] font-bold g-good">+{Math.min(gain, 99 - s.rating)}</span> : null}
                <span className={`font-display text-xl leading-none ${tone(s.rating)}`}>{s.rating}</span>
              </span>
            </>
          );
          return onPick ? (
            <button key={s.key} type="button" disabled={s.rating >= 99} onClick={() => onPick(s.key)} className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-left active:scale-[.97] ${on ? "border border-[color:var(--ga)] bg-[color:color-mix(in_oklch,var(--ga)_18%,transparent)]" : "g-panel-2"}`}>
              {body}
            </button>
          ) : (
            <div key={s.key} className="flex items-center justify-between rounded-xl bg-[color:var(--g-panel-2)] px-2.5 py-2">
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RetireButton({ onRetire }: { onRetire: () => void }) {
  return (
    <button
      type="button"
      className="mx-auto flex items-center gap-1.5 text-[12px] g-dim"
      onClick={async () => {
        if (await askConfirm({ title: "Retire now?", description: "Your career ends here and you get your Hall of Fame verdict.", confirmLabel: "Retire" })) onRetire();
      }}
    >
      <Flag className="h-3.5 w-3.5" /> Retire
    </button>
  );
}

function SeasonCard({ state, s }: { state: CareerState; s: SeasonRecord }) {
  return (
    <Plate color={s.color} className="p-4 text-white g-rise">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">
            {s.label} season · Age {s.age}
            {s.projected ? " · projected" : ""}
          </p>
          <p className="g-title text-3xl leading-tight">{s.teamName}</p>
          <p className="text-[13px] text-white/85">
            {s.wins}-{s.losses} · {s.champion ? "Champions" : s.result}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">Rating</p>
          <p className="g-title text-5xl leading-none">{s.rating}</p>
        </div>
      </div>
      <div className="mt-3">
        <StatGrid line={s.line} />
      </div>
      {s.awards.length > 0 && (
        <div className="mt-3">
          <AwardChips awards={s.awards} />
        </div>
      )}
      {(s.notes?.length ?? 0) > 0 && (
        <ul className="mt-3 space-y-1 rounded-xl bg-black/25 p-2.5">
          {s.notes.map((n, i) => (
            <li key={i} className="flex gap-2 text-[12.5px] text-white/90">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/60" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex justify-end">
        <ShareButton
          size="sm"
          label="Send"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-black/30 px-3 text-[12px] font-bold text-white"
          share={() => ({
            kind: "games",
            path: "/games/career",
            kicker: `Becoming a Baller · ${s.label}`,
            title: `#${state.config.number} ${state.config.name}, ${s.teamName}`,
            subtitle: `${s.wins}-${s.losses} · ${s.champion ? "Champions" : s.result}${s.awards.filter((a) => a !== "Champion").length ? ` · ${s.awards.filter((a) => a !== "Champion").join(", ")}` : ""}`,
            badge: s.champion ? "Champion" : `${s.rating} OVR`,
            accent: s.color.startsWith("#") ? s.color : null,
            stats: s.line.slice(0, 3).map((x) => ({ label: x.label, value: x.value })),
          })}
        />
      </div>
    </Plate>
  );
}

function Offseason({
  index,
  state,
  onTrain,
  onEvent,
  onRequestTrade,
  onTradeTo,
  onRetire,
}: {
  index: PackIndex;
  state: CareerState;
  onTrain: (skill: string, mode: TrainMode) => void;
  onEvent: (choice: string) => void;
  onRequestTrade: () => void;
  onTradeTo: (team: number) => void;
  onRetire: () => void;
}) {
  const last = state.seasons[state.seasons.length - 1]!;
  const [pick, setPick] = useState<string | null>(null);
  const [mode, setMode] = useState<TrainMode>("safe");
  const preview = trainingPreview(state);
  const e = state.event;
  const choosingTeam = state.tradeOffers.length > 0;
  const canAskTrade = state.contractLeft > 0 && !state.tradeAsked && !state.tradedThisOffseason && !e && !choosingTeam;
  void index;
  return (
    <div className="space-y-3 pb-6">
      <SeasonCard state={state} s={last} />
      <News items={state.news} />
      {e && (
        <section className="g-panel border border-[color:var(--ga)] p-4 g-rise">
          <Label>{e.title}</Label>
          <p className="mt-1 text-[14px] leading-snug">{e.text}</p>
          <div className="mt-3 grid gap-2">
            {e.choices.map((c) => (
              <button
                key={c.key}
                type="button"
                className="g-panel-2 rounded-xl px-3 py-2.5 text-left active:scale-[.98]"
                onClick={() => {
                  sfx("lock");
                  onEvent(c.key);
                }}
              >
                <span className="block text-[14px] font-bold">{c.label}</span>
                <span className="block text-[12px] g-dim">{c.detail}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {choosingTeam && (
        <section className="space-y-2">
          <Label>Pick your next team</Label>
          {state.tradeOffers.map((o) => (
            <Plate key={o.team} color={o.color} className="p-3 text-white">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="g-title text-2xl leading-tight">{o.teamName}</p>
                  <p className="text-[12px] text-white/80">
                    Last season {o.lastRecord} · Proj. {o.projWins} wins with you
                  </p>
                </div>
                <button
                  type="button"
                  className="h-9 rounded-full bg-white px-4 font-display text-lg text-black active:scale-95"
                  onClick={() => {
                    sfx("stamp");
                    onTradeTo(o.team);
                  }}
                >
                  Go
                </button>
              </div>
            </Plate>
          ))}
        </section>
      )}
      {!e && !choosingTeam && (
        <>
          {state.skipTraining ? (
            <div className="g-panel flex items-center gap-2 p-3">
              <Dumbbell className="h-5 w-5 g-accent" />
              <p className="text-[13px]">Your summer went to camp, so there's no regular training this year.</p>
            </div>
          ) : (
            <>
              <div className="g-panel p-3">
                <div className="flex items-center gap-2">
                  <Dumbbell className="h-5 w-5 g-accent" />
                  <p className="text-[13px]">
                    <span className="font-bold">Offseason.</span>
                    {state.contractLeft <= 0 ? " Your contract is up: free agency is next." : ` ${state.contractLeft} ${state.contractLeft === 1 ? "year" : "years"} left on your deal.`}
                  </p>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ["safe", "Safe drills", `+${preview.safe} for sure`],
                      ["push", "Push it", `0 to +${preview.high} · breakthrough or setback`],
                    ] as const
                  ).map(([k, label, sub]) => (
                    <button key={k} type="button" onClick={() => setMode(k)} className={`rounded-xl px-2.5 py-2 text-left ${mode === k ? "border border-[color:var(--ga)] bg-[color:color-mix(in_oklch,var(--ga)_18%,transparent)]" : "g-panel-2"}`}>
                      <span className="block text-[13px] font-bold">{label}</span>
                      <span className="block text-[11px] g-dim">{sub}</span>
                    </button>
                  ))}
                </div>
              </div>
              <Skills state={state} pick={pick} onPick={setPick} chip={mode === "safe" ? `+${preview.safe}` : "+?"} />
            </>
          )}
          <button
            type="button"
            className="g-btn w-full"
            disabled={!state.skipTraining && !pick}
            onClick={() => {
              const skill = state.skipTraining ? state.version.skills[0]!.key : pick;
              if (!skill) return;
              sfx("lock");
              onTrain(skill, mode);
            }}
          >
            {state.contractLeft <= 0 ? (state.skipTraining ? "Hit free agency" : "Train and hit free agency") : state.skipTraining ? "Start next season" : "Train and start next season"}
          </button>
          {canAskTrade && (
            <button
              type="button"
              className="mx-auto flex items-center gap-1.5 text-[12px] g-dim"
              onClick={async () => {
                if (await askConfirm({ title: "Request a trade?", description: "The front office can say no. If they say yes, you pick from the teams that want you.", confirmLabel: "Request" })) onRequestTrade();
              }}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> Request a trade
            </button>
          )}
        </>
      )}
      <SeasonTable seasons={state.seasons} />
      <RetireButton onRetire={onRetire} />
    </div>
  );
}

const KIND_LABEL: Record<Offer["kind"], string> = { home: "Your team", contender: "Contender", max: "Max offer", role: "Fair deal" };

function FreeAgency({ state, onSign, onCounter, onRetire }: { state: CareerState; onSign: (o: Offer, years: number) => void; onCounter: (o: Offer) => void; onRetire: () => void }) {
  const [years, setYears] = useState<Record<number, number>>({});
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel p-4 text-center">
        <Label>Free agency · Age {state.age}</Label>
        <p className="mt-1 g-title text-4xl g-chrome">{state.offers.length} {state.offers.length === 1 ? "team wants" : "teams want"} you</p>
        <p className="text-[12px] g-dim">Projected wins include you on the roster. Counter once per team — they might raise it or walk away.</p>
      </section>
      <News items={state.news} title="This summer" />
      {state.offers.map((o) => {
        const y = Math.min(years[o.team] ?? Math.min(3, o.maxYears), o.maxYears);
        return (
          <Plate key={o.team} color={o.color} className="p-4 text-white g-rise">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/70">
                  {KIND_LABEL[o.kind ?? "role"]} · {o.current ? "Re-sign" : `Last season ${o.lastRecord}`}
                </p>
                <p className="g-title text-3xl leading-tight">{o.teamName}</p>
                <p className="text-[12.5px] text-white/85">
                  {o.role} · {money(o.salary)}/yr
                </p>
                {o.pitch && <p className="text-[11.5px] text-white/70">{o.pitch}</p>}
                {o.incentive && <p className="text-[11.5px] font-bold text-white/90">+ {money(o.incentive.amount)} {o.incentive.label}</p>}
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">Proj. wins</p>
                <p className="g-title text-4xl leading-none">{o.projWins}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-white/70">Years</span>
              {Array.from({ length: o.maxYears }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" onClick={() => setYears((m) => ({ ...m, [o.team]: n }))} className={`h-8 w-8 rounded-full font-display text-lg ${n === y ? "bg-white text-black" : "bg-black/30 text-white"}`}>
                  {n}
                </button>
              ))}
              <span className="flex-1" />
              {!o.countered && (
                <button
                  type="button"
                  className="h-9 rounded-full bg-black/30 px-3 font-display text-lg text-white active:scale-95"
                  onClick={async () => {
                    if (await askConfirm({ title: `Counter the ${o.teamName}?`, description: "They might raise their offer — or pull it.", confirmLabel: "Counter" })) onCounter(o);
                  }}
                >
                  Counter
                </button>
              )}
              <button
                type="button"
                className="h-9 rounded-full bg-white px-4 font-display text-lg text-black active:scale-95"
                onClick={() => {
                  sfx("stamp");
                  onSign(o, y);
                }}
              >
                {o.current ? "Re-sign" : "Sign"}
              </button>
            </div>
          </Plate>
        );
      })}
      <RetireButton onRetire={onRetire} />
    </div>
  );
}

function Retired({ index, state, onNew }: { index: PackIndex; state: CareerState; onNew: () => void }) {
  const sum = useMemo(() => summarize(index, state), [index, state]);
  const comp = sum.comp >= 0 ? `${rowLabel(index, sum.comp)} ${player(index, row(index, sum.comp).p).n}` : "";
  const hof = /Hall of Famer/.test(sum.verdict);
  useEffect(() => {
    if (hof) {
      sfx("win");
      confetti(120);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3 pb-6">
      <section className="g-panel p-5 text-center g-rise">
        {hof ? <Crown className="mx-auto h-9 w-9 g-accent" /> : null}
        <Label>
          #{state.config.number} {state.config.name} · {sum.seasons} seasons
        </Label>
        <p className="mt-1 g-title g-title-xl g-chrome">{sum.verdict}</p>
        <p className="mt-1 text-[12.5px] g-dim">{state.retiredReason}</p>
        {comp && <p className="mt-2 text-[13px]">Career closest to {comp}</p>}
      </section>
      {sum.honors.length > 0 && (
        <section className="g-panel p-3">
          <Label>Honors</Label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sum.honors.map((h) => (
              <span key={h.label} className={`g-chip ${h.label === "Champion" ? "!bg-[oklch(0.8_0.15_85)] !text-black" : ""}`}>
                {h.count > 1 ? `${h.count}× ` : ""}
                {h.label}
              </span>
            ))}
          </div>
        </section>
      )}
      <section className="g-panel p-3">
        <Label>Career numbers</Label>
        <div className="mt-2">
          <StatGrid line={sum.totals} />
        </div>
        <p className="mt-2 text-[11.5px] g-dim">
          Drafted {state.draft.undrafted ? "undrafted" : `#${state.draft.overall} in the ${state.draft.label}`} · Career earnings {money(sum.earnings)}
        </p>
        <p className="mt-1 text-[11.5px] g-dim">
          Potential {sum.potential.real} (scouts said {sum.potential.scout}) · {sum.injuries ? `${sum.injuries} ${sum.injuries === 1 ? "injury" : "injuries"}, ${sum.gamesMissed} games missed` : "Never injured"} · {sum.trades ? `Traded ${sum.trades}×` : "Never traded"}
        </p>
      </section>
      <section className="g-panel p-3">
        <Label>Teams</Label>
        <div className="mt-2 space-y-1.5">
          {sum.teams.map((t, i) => (
            <div key={`${t.team}-${i}`} className="flex items-center gap-2 text-[13px]">
              <span className="inline-block min-w-11 rounded px-1.5 py-0.5 text-center font-display text-sm text-white" style={{ background: t.color }}>
                {t.abbr}
              </span>
              <span className="min-w-0 flex-1 truncate">{t.name}</span>
              <span className="g-dim">{t.from === t.to ? t.from : `${t.from}–${t.to}`}</span>
            </div>
          ))}
        </div>
      </section>
      <SeasonTable seasons={state.seasons} />
      <ShareButton
        label="Send my career to a chat"
        className="g-btn-ghost w-full"
        share={() => ({
          kind: "games",
          path: "/games/career",
          kicker: "Becoming a Baller · Career",
          title: `#${state.config.number} ${state.config.name}: ${sum.verdict}`,
          subtitle: `${sum.seasons} seasons · ${sum.teams.map((t) => t.abbr).join(", ")}${comp ? ` · closest to ${comp}` : ""}`,
          badge: sum.titles ? `${sum.titles}× Champion` : null,
          stats: sum.totals.slice(0, 3).map((x) => ({ label: x.label, value: x.value })),
          rows: sum.honors.slice(0, 5).map((h) => ({ label: h.label, value: `${h.count}×` })),
        })}
      />
      <Link to="/games/$sport/$game" params={{ sport: state.config.sport, game: "builder" }} search={{ mode: "unlimited", v: state.config.version }} onClick={onNew} className="g-btn w-full">
        Build a new player
      </Link>
    </div>
  );
}
