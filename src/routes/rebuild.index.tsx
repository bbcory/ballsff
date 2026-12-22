import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarClock, ChevronRight, Plus, Sparkles, Trash2 } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { askConfirm } from "@/components/confirm-host";
import { Chips, Ovr, Panel, readableOn, RebuildShell, TeamMark, recordText } from "@/components/rebuild/kit";
import { StartScreen } from "@/components/rebuild/start-screen";
import { MlbDoor } from "@/components/rebuild/mlb/mlb-door";
import { useAuth } from "@/lib/auth";
import { Difficulty, TeamPreview } from "@/components/rebuild/team-preview";
import { recordOf } from "@/components/rebuild/use-save";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rebuildDifficulty, SEASON_OVER, simWeek, standings, starterAge, teamOverall, weekLabel, SAVE_SLOTS, type RebuildSave } from "@/lib/rebuild/season";
import { aiRosterUpkeep } from "@/lib/rebuild/office";
import { beginOffseason } from "@/lib/rebuild/offseason";
import { deleteSave, listSaves, loadPack, writeSave, type SaveMeta } from "@/lib/rebuild/store";
import { measure, NFL_TARGETS, simSeasons, type RealismKey, type RealismReport } from "@/lib/rebuild/realism";

export const Route = createFileRoute("/rebuild/")({
  head: () => ({
    meta: [
      { title: `Rebuild · NFL front office sim | ${APP_NAME}` },
      { name: "description", content: "Take over any NFL team and rebuild it: set the depth chart, sim the season and chase a Super Bowl." },
    ],
  }),
  // `?do=game` opens a full game against the computer straight away (the Games front page's button).
  validateSearch: (s: Record<string, unknown>): { do?: "game" } => (s["do"] === "game" ? { do: "game" } : {}),
  component: RebuildHome,
});

type Step = { kind: "home" } | { kind: "start"; slot: number } | { kind: "team"; slot: number; at: "today" | "offseason" };

type Sport = "nfl" | "mlb";
const SPORTS: { v: Sport; label: string }[] = [
  { v: "nfl", label: "Football" },
  { v: "mlb", label: "Baseball" },
];

function RebuildHome() {
  const { isSiteAdmin } = useAuth();
  const search = Route.useSearch();
  const [saves, setSaves] = useState<(SaveMeta | null)[] | null>(null);
  const [step, setStep] = useState<Step>({ kind: "home" });
  // Which sport's front door is showing (remembered on the device).
  const [sport, setSport] = useState<Sport>("nfl");
  useEffect(() => {
    try {
      const v = localStorage.getItem("bb-rebuild-sport") as Sport | null;
      if (v && SPORTS.some((x) => x.v === v) && !search.do) setSport(v);
    } catch {
      /* private mode */
    }
  }, [search.do]);
  const pickSport = (v: Sport) => {
    setSport(v);
    try {
      localStorage.setItem("bb-rebuild-sport", v);
    } catch {
      /* private mode */
    }
  };
  const reload = () => void listSaves().then(setSaves).catch(() => setSaves([null, null, null]));
  useEffect(reload, []);
  const [pack, setPack] = useState<RebuildPack | null>(null);
  useEffect(() => void loadPack().then(setPack).catch(() => undefined), []);

  if (step.kind === "start") return <StartChoice onBack={() => setStep({ kind: "home" })} onPick={(at) => setStep({ kind: "team", slot: step.slot, at })} />;
  if (step.kind === "team") return <TeamSelect slot={step.slot} at={step.at} onBack={() => setStep({ kind: "start", slot: step.slot })} />;

  return (
    <RebuildShell title="Rebuild" back={false}>
      <div className="mb-4">
        <Chips value={sport} onChange={pickSport} options={SPORTS} />
      </div>
      {sport === "mlb" ? (
        <MlbDoor />
      ) : (
        <>
      <StartScreen pack={pack} open={search.do}>
        <div className="space-y-2">
          {Array.from({ length: SAVE_SLOTS }, (_, slot) => {
            const m = saves?.[slot] ?? null;
            if (saves == null) return <div key={slot} className="h-16 animate-pulse bg-surface" />;
            return m ? <SaveCard key={slot} meta={m} onDeleted={reload} /> : <EmptySlot key={slot} slot={slot} onNew={() => setStep({ kind: "start", slot })} />;
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Pick any team and run it: cap, trades, free agency, scouting, the draft. Saves live on this device.</p>
      </StartScreen>
      {isSiteAdmin && <RealismCheck />}
        </>
      )}
    </RebuildShell>
  );
}

/** When a save was left: "2027 offseason", "2026 · Week 12", "2026 season over". */
const whenOf = (m: SaveMeta) => (m.week <= 0 ? `${m.season} offseason` : m.week >= SEASON_OVER ? `${m.season} season over` : `${m.season} · ${weekLabel(m.week)}`);

/** A franchise on the shelf: the team's color and letters, where you left it, and the record. */
function SaveCard({ meta, onDeleted }: { meta: SaveMeta; onDeleted: () => void }) {
  const navigate = useNavigate();
  const remove = async () => {
    const ok = await askConfirm({ title: `Delete the ${meta.teamName} save?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true });
    if (!ok) return;
    await deleteSave(meta.slot);
    onDeleted();
  };
  return (
    <div className="rb-board flex items-stretch overflow-hidden">
      <button type="button" onClick={() => void navigate({ to: "/rebuild/$slot", params: { slot: String(meta.slot) }, search: { tab: "hub" } })} className="flex min-w-0 flex-1 items-stretch text-left active:opacity-80">
        <span className="flex w-[5.2rem] shrink-0 items-end px-2.5 pb-2 pt-4 font-display text-[2.4rem] leading-none" style={{ background: meta.color, color: readableOn(meta.color), clipPath: "polygon(0 0, 100% 0, 82% 100%, 0 100%)" }}>
          {meta.teamAb}
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center py-2.5 pl-1 pr-2">
          <span className="truncate font-display text-xl leading-none">{meta.teamName}</span>
          <span className="mt-1 truncate text-xs text-muted-foreground">{whenOf(meta)}</span>
          <span className="mt-1.5 text-xs font-semibold text-primary">Continue</span>
        </span>
        <span className="rb-num flex shrink-0 items-center pr-2 text-[2rem]">{meta.record}</span>
      </button>
      <button type="button" aria-label={`Delete the ${meta.teamName} save`} onClick={() => void remove()} className="flex w-10 shrink-0 items-center justify-center border-l border-border/70 text-muted-foreground active:text-destructive">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function EmptySlot({ slot, onNew }: { slot: number; onNew: () => void }) {
  return (
    <button type="button" onClick={onNew} className="flex min-h-14 w-full items-center gap-3 border border-dashed border-border px-3 text-left active:bg-surface">
      <Plus className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      <span>
        <span className="block text-sm font-semibold">Start a new franchise</span>
        <span className="block text-xs text-muted-foreground">Save slot {slot + 1} is empty</span>
      </span>
    </button>
  );
}

function StartChoice({ onBack, onPick }: { onBack: () => void; onPick: (at: "today" | "offseason") => void }) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  useEffect(() => void loadPack().then(setPack).catch(() => undefined), []);
  const row = "flex w-full items-start gap-3 border-t border-border/70 py-4 text-left active:bg-surface-2/60";
  return (
    <RebuildShell title="New franchise" back={false}>
      <button type="button" onClick={onBack} className="mb-3 flex min-h-9 items-center text-sm text-muted-foreground">
        ‹ Saves
      </button>
      <div className="text-xs font-semibold text-muted-foreground">Step 1 of 2</div>
      <h1 className="mt-1 font-display text-3xl leading-none">Where does it start?</h1>
      <div className="mt-4 border-b border-border/70">
        <button type="button" onClick={() => onPick("today")} className={row}>
          <CalendarClock className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-xl leading-none">Today{pack ? ` · ${pack.season} ${weekLabel(pack.week)}` : ""}</span>
            <span className="mt-1.5 block text-sm text-muted-foreground">Real rosters, real standings and every real result so far. You take over mid-season and play the rest.</span>
          </span>
          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        <button type="button" onClick={() => onPick("offseason")} className={row}>
          <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-xl leading-none">The {pack ? pack.season + 1 : ""} offseason</span>
            <span className="mt-1.5 block text-sm text-muted-foreground">
              The rest of the {pack?.season ?? ""} season is simmed for you. You start with the recap, then re-signing, free agency and the real {pack ? pack.season + 1 : ""} draft class.
            </span>
          </span>
          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </div>
      {pack && (
        <p className="mt-4 text-xs text-muted-foreground">
          League data from {pack.built}. {pack.credit}
        </p>
      )}
    </RebuildShell>
  );
}

type Sort = "ovr" | "record" | "hard" | "age";

function TeamSelect({ slot, at, onBack }: { slot: number; at: "today" | "offseason"; onBack: () => void }) {
  const navigate = useNavigate();
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("ovr");
  const [pick, setPick] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => void loadPack().then(setPack).catch((e: Error) => setErr(e.message)), []);
  const base = useMemo(() => (pack ? newSave(pack, 0, slot, 1) : null), [pack, slot]);
  const rows = useMemo(() => {
    if (!base) return [];
    const st = standings(base);
    return base.teams.map((t, i) => {
      const o = teamOverall(base, i);
      const r = st[i];
      return { i, t, ...o, age: starterAge(base, i), hard: rebuildDifficulty(base, i), w: r?.w ?? 0, l: r?.l ?? 0, ties: r?.ties ?? 0, pct: r?.pct ?? 0 };
    });
  }, [base]);
  const sorted = [...rows].sort((a, b) => (sort === "ovr" ? b.ovr - a.ovr : sort === "record" ? b.pct - a.pct : sort === "hard" ? b.hard - a.hard : a.age - b.age));

  const start = async (team: number) => {
    if (!pack) return;
    setSaving(true);
    try {
      const save = newSave(pack, team, slot, (Math.random() * 2 ** 32) >>> 0);
      if (at === "offseason") {
        // Let the screen show "Setting up" before the sim blocks the thread.
        await new Promise((r) => setTimeout(r, 30));
        let guard = 0;
        while (save.week < SEASON_OVER && guard++ < 40) {
          aiRosterUpkeep(save, -1);
          simWeek(save);
        }
        beginOffseason(save);
      }
      await writeSave(save, recordOf(save));
      void navigate({ to: "/rebuild/$slot", params: { slot: String(slot) }, search: { tab: "hub" } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <RebuildShell title="Pick your team" back={false}>
      <button type="button" onClick={onBack} className="mb-3 flex min-h-9 items-center text-sm text-muted-foreground">
        ‹ Back
      </button>
      {err && <div className="rb-alert text-sm" data-tone="bad">{err}</div>}
      {!base && !err && <div className="py-16 text-center text-sm text-muted-foreground">Loading the league…</div>}
      {base && (
        <>
          <div className="text-xs font-semibold text-muted-foreground">Step 2 of 2</div>
          <h1 className="mb-3 mt-1 font-display text-3xl leading-none">Whose job do you take?</h1>
          <Chips
            value={sort}
            onChange={setSort}
            options={[
              { v: "ovr", label: "Best roster" },
              { v: "record", label: "Best record" },
              { v: "hard", label: "Hardest rebuild" },
              { v: "age", label: "Youngest" },
            ]}
          />
          <div className="rb-list">
            {sorted.map((r, i) => (
              <button key={r.i} type="button" onClick={() => setPick(r.i)} className="flex w-full items-center gap-2.5 py-2.5 text-left active:bg-surface-2/60">
                <span className="rb-num w-6 shrink-0 text-center text-lg text-muted-foreground">{i + 1}</span>
                <TeamMark team={r.t} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.t.n}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {recordText(r.w, r.l, r.ties)} · offense {r.off} · defense {r.def} · age {r.age.toFixed(1)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <Ovr v={r.ovr} />
                  <Difficulty n={r.hard} />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {base && pick != null && <TeamPreview save={base} team={pick} saving={saving} onClose={() => setPick(null)} onStart={() => void start(pick)} />}
    </RebuildShell>
  );
}

function RealismCheck() {
  const [report, setReport] = useState<RealismReport | null>(null);
  const [running, setRunning] = useState(false);
  const [seasons, setSeasons] = useState(5);
  const run = () => {
    setRunning(true);
    void loadPack()
      .then(
        (pack) =>
          new Promise<void>((resolve) =>
            setTimeout(() => {
              setReport(measure(simSeasons(pack, seasons, (Math.random() * 1e6) >>> 0)));
              resolve();
            }, 30),
          ),
      )
      .finally(() => setRunning(false));
  };
  return (
    <Panel className="mt-6" title="Realism check" action={<span className="text-xs text-muted-foreground">Admin</span>}>
      <p className="text-sm text-muted-foreground">Sims full seasons from today's rosters and compares league averages with the real NFL. Every number should sit inside its band.</p>
      <div className="mt-2 flex items-center gap-2">
        {[5, 20].map((n) => (
          <button key={n} type="button" onClick={() => setSeasons(n)} className={`h-8 border px-3 text-xs font-semibold ${seasons === n ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
            {n} seasons
          </button>
        ))}
        <button type="button" disabled={running} onClick={run} className="ml-auto h-9 bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-60">
          {running ? "Simming…" : "Run"}
        </button>
      </div>
      {report && (
        <div className="mt-3 overflow-hidden border border-border text-sm">
          <div className="flex bg-surface-2 px-3 py-1 text-[11px] font-semibold text-muted-foreground">
            <span className="flex-1">{report.games.toLocaleString()} games</span>
            <span className="w-14 text-right">Sim</span>
            <span className="w-14 text-right">Real</span>
          </div>
          {(Object.keys(NFL_TARGETS) as RealismKey[]).map((k) => {
            const miss = report.misses.includes(k);
            return (
              <div key={k} className="flex border-t border-border px-3 py-1.5 tabular-nums">
                <span className="flex-1">{NFL_TARGETS[k].label}</span>
                <span className={`w-14 text-right font-semibold ${miss ? "text-destructive" : "text-success"}`}>{report.values[k].toFixed(1)}</span>
                <span className="w-14 text-right text-muted-foreground">{NFL_TARGETS[k].real}</span>
              </div>
            );
          })}
          <div className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
            Average season leaders: {Math.round(report.leaders.passYds).toLocaleString()} pass yds · {Math.round(report.leaders.rushYds).toLocaleString()} rush yds · {Math.round(report.leaders.recYds).toLocaleString()} rec yds · {report.leaders.sacks.toFixed(1)} sacks
          </div>
        </div>
      )}
    </Panel>
  );
}
