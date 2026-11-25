import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CalendarClock, ChevronRight, Lock, Plus, Sparkles, Trash2 } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { askConfirm } from "@/components/confirm-host";
import { Face, Ovr, Panel, RebuildShell, TeamMark, recordText } from "@/components/rebuild/kit";
import { recordOf } from "@/components/rebuild/use-save";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { POS_LABEL } from "@/lib/rebuild/positions";
import { newSave, rebuildDifficulty, rosterOf, SEASON_OVER, simWeek, standings, starterAge, teamOverall, weekLabel, SAVE_SLOTS, type RebuildSave } from "@/lib/rebuild/season";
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
  component: RebuildHome,
});

type Step = { kind: "home" } | { kind: "start"; slot: number } | { kind: "team"; slot: number; at: "today" | "offseason" };

function RebuildHome() {
  const [saves, setSaves] = useState<(SaveMeta | null)[] | null>(null);
  const [step, setStep] = useState<Step>({ kind: "home" });
  const reload = () => void listSaves().then(setSaves).catch(() => setSaves([null, null, null]));
  useEffect(reload, []);

  if (step.kind === "start") return <StartChoice onBack={() => setStep({ kind: "home" })} onPick={(at) => setStep({ kind: "team", slot: step.slot, at })} />;
  if (step.kind === "team") return <TeamSelect slot={step.slot} at={step.at} onBack={() => setStep({ kind: "start", slot: step.slot })} />;

  return (
    <RebuildShell title="Rebuild" back={false}>
      <div className="mb-4 rounded-2xl border border-border bg-surface p-4">
        <div className="font-display text-2xl leading-tight">Run an NFL front office</div>
        <p className="mt-1 text-sm text-muted-foreground">Pick any team and run it year after year: the salary cap, trades, re-signing, free agency, scouting and the draft. Players grow, peak and retire.</p>
        <p className="mt-2 text-xs text-muted-foreground">Admin test · Phase 3 · saves live on this device</p>
      </div>
      <div className="space-y-2">
        {Array.from({ length: SAVE_SLOTS }, (_, slot) => {
          const m = saves?.[slot] ?? null;
          if (saves == null) return <div key={slot} className="h-20 animate-pulse rounded-2xl bg-surface" />;
          return m ? <SaveCard key={slot} meta={m} onDeleted={reload} /> : <EmptySlot key={slot} slot={slot} onNew={() => setStep({ kind: "start", slot })} />;
        })}
      </div>
      <RealismCheck />
    </RebuildShell>
  );
}

function SaveCard({ meta, onDeleted }: { meta: SaveMeta; onDeleted: () => void }) {
  const navigate = useNavigate();
  const remove = async () => {
    const ok = await askConfirm({ title: `Delete the ${meta.teamName} save?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true });
    if (!ok) return;
    await deleteSave(meta.slot);
    onDeleted();
  };
  return (
    <div className="flex items-stretch overflow-hidden rounded-2xl border border-border bg-surface">
      <span className="w-1.5 shrink-0" style={{ background: meta.color }} />
      <button type="button" onClick={() => void navigate({ to: "/rebuild/$slot", params: { slot: String(meta.slot) }, search: { tab: "hub" } })} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left active:bg-surface-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg leading-tight">{meta.teamName}</div>
          <div className="text-xs text-muted-foreground">
            {meta.season} · {weekLabel(meta.week)} · {meta.record}
          </div>
        </div>
        <span className="text-sm font-semibold text-primary">Continue</span>
        <ChevronRight className="h-4 w-4 text-primary" />
      </button>
      <button type="button" aria-label="Delete save" onClick={() => void remove()} className="px-3 text-muted-foreground active:text-destructive">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function EmptySlot({ slot, onNew }: { slot: number; onNew: () => void }) {
  return (
    <button type="button" onClick={onNew} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-border p-4 text-left active:bg-surface">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2">
        <Plus className="h-5 w-5" />
      </span>
      <div>
        <div className="font-semibold">New rebuild</div>
        <div className="text-xs text-muted-foreground">Save slot {slot + 1}</div>
      </div>
    </button>
  );
}

function StartChoice({ onBack, onPick }: { onBack: () => void; onPick: (at: "today" | "offseason") => void }) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  useEffect(() => void loadPack().then(setPack).catch(() => undefined), []);
  return (
    <RebuildShell title="New rebuild" back={false}>
      <button type="button" onClick={onBack} className="mb-3 text-sm text-muted-foreground">
        ‹ Saves
      </button>
      <div className="font-display text-xl">Where does your save start?</div>
      <div className="mt-3 space-y-2">
        <button type="button" onClick={() => onPick("today")} className="flex w-full items-center gap-3 rounded-2xl border border-primary/50 bg-surface p-4 text-left active:bg-surface-2">
          <CalendarClock className="h-6 w-6 shrink-0 text-primary" />
          <div className="flex-1">
            <div className="font-semibold">Today{pack ? ` · ${pack.season} ${weekLabel(pack.week)}` : ""}</div>
            <div className="text-sm text-muted-foreground">Real rosters, real standings and every real result so far. Sim the rest of the season from here.</div>
          </div>
          <ChevronRight className="h-4 w-4 text-primary" />
        </button>
        <button type="button" onClick={() => onPick("offseason")} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left active:bg-surface-2">
          <Sparkles className="h-6 w-6 shrink-0 text-primary" />
          <div className="flex-1">
            <div className="font-semibold">Start of the {pack ? pack.season + 1 : ""} offseason</div>
            <div className="text-sm text-muted-foreground">The rest of {pack?.season ?? "this"} season is simmed for you, then you start at the offseason: retirements, re-signing, free agency and the real {pack ? pack.season + 1 : ""} draft class.</div>
          </div>
          <ChevronRight className="h-4 w-4 text-primary" />
        </button>
      </div>
      {pack && <p className="mt-4 text-xs text-muted-foreground">League data from {pack.built}. {pack.credit}</p>}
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
      <button type="button" onClick={onBack} className="mb-3 text-sm text-muted-foreground">
        ‹ Back
      </button>
      {err && <div className="rounded-xl border border-destructive/50 p-3 text-sm">{err}</div>}
      {!base && !err && <div className="py-16 text-center text-sm text-muted-foreground">Loading the league…</div>}
      {base && (
        <>
          <div className="mb-3 flex gap-1 overflow-x-auto" data-no-pull>
            {(
              [
                ["ovr", "Best roster"],
                ["record", "Record"],
                ["hard", "Hardest rebuild"],
                ["age", "Youngest"],
              ] as [Sort, string][]
            ).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setSort(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${sort === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            {sorted.map((r) => (
              <button key={r.i} type="button" onClick={() => setPick(r.i)} className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-2.5 text-left active:bg-surface-2">
                <TeamMark team={r.t} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{r.t.n}</div>
                  <div className="text-xs text-muted-foreground">
                    {recordText(r.w, r.l, r.ties)} · Off {r.off} · Def {r.def} · Age {r.age.toFixed(1)}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Ovr v={r.ovr} size="sm" />
                  <Difficulty n={r.hard} />
                </div>
              </button>
            ))}
          </div>
        </>
      )}
      {base && pick != null && <TeamPreview save={base} team={pick} saving={saving} onClose={() => setPick(null)} onStart={() => void start(pick)} />}
    </RebuildShell>
  );
}

function Difficulty({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rebuild difficulty ${n} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`h-1.5 w-3 rounded-full ${i < n ? (n >= 4 ? "bg-destructive" : n >= 3 ? "bg-warning" : "bg-success") : "bg-surface-2"}`} />
      ))}
    </span>
  );
}

function TeamPreview({ save, team, saving, onClose, onStart }: { save: RebuildSave; team: number; saving: boolean; onClose: () => void; onStart: () => void }) {
  const t = save.teams[team];
  const roster = rosterOf(save, team).filter((p) => p.st === "act");
  const stars = [...roster].sort((a, b) => b.ovr - a.ovr).slice(0, 6);
  const qb = roster.filter((p) => p.p === "QB").sort((a, b) => b.ovr - a.ovr)[0];
  const young = [...roster].filter((p) => p.age <= 24).sort((a, b) => b.pot - a.pot).slice(0, 3);
  const o = teamOverall(save, team);
  const hard = rebuildDifficulty(save, team);
  if (!t) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <TeamMark team={t} size={48} />
          <div className="flex-1">
            <div className="font-display text-2xl leading-tight">{t.n}</div>
            <div className="text-sm text-muted-foreground">
              {t.conf} {t.div} · Off {o.off} · Def {o.def}
            </div>
          </div>
          <Ovr v={o.ovr} size="lg" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Rebuild difficulty</span>
          <Difficulty n={hard} />
        </div>
        {qb && (
          <Panel className="mt-3" title="Quarterback">
            <PlayerLine p={qb} team={t} />
          </Panel>
        )}
        <Panel className="mt-2" title="Best players">
          <div className="space-y-1.5">
            {stars.map((p) => (
              <PlayerLine key={p.id} p={p} team={t} />
            ))}
          </div>
        </Panel>
        {young.length > 0 && (
          <Panel className="mt-2" title="Young core">
            <div className="space-y-1.5">
              {young.map((p) => (
                <PlayerLine key={p.id} p={p} team={t} />
              ))}
            </div>
          </Panel>
        )}
        <button type="button" disabled={saving} onClick={onStart} className="mt-4 h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60">
          {saving ? "Setting up…" : `Take the ${t.nick} job`}
        </button>
      </div>
    </div>
  );
}

function PlayerLine({ p, team }: { p: RebuildSave["players"][number]; team: RebuildSave["teams"][number] }) {
  return (
    <div className="flex items-center gap-2.5">
      <Face p={p} team={team} size={34} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{p.n}</div>
        <div className="text-xs text-muted-foreground">
          {POS_LABEL[p.p]} · Age {p.age}
        </div>
      </div>
      <Ovr v={p.ovr} size="sm" />
    </div>
  );
}

/** Admin test bench: sim whole seasons from the starting rosters and compare league averages with the real NFL. */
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
          <button key={n} type="button" onClick={() => setSeasons(n)} className={`h-8 rounded-full border px-3 text-xs font-semibold ${seasons === n ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
            {n} seasons
          </button>
        ))}
        <button type="button" disabled={running} onClick={run} className="ml-auto h-9 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {running ? "Simming…" : "Run"}
        </button>
      </div>
      {report && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border text-sm">
          <div className="flex bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase text-muted-foreground">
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
