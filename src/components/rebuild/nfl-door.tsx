/**
 * Rebuild — football's front door: the franchises on this device and starting a new one. Shown
 * inside the Rebuild app's Franchise tab.
 */
import { aiDepth, youthWord } from "@/lib/rebuild/youth";
import { rosterOf } from "@/lib/rebuild/season";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { KICK_BLOCKS } from "@/lib/rebuild/kick-block";
import { startSeasonGoals } from "@/lib/rebuild/owner";
import { NOT_LOADED } from "@/lib/shown-error";
import { said } from "@/lib/shown-toasts";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarClock, Sparkles } from "lucide-react";
import { BigChoice, Page, Shelf } from "@/components/rebuild/app/frame";
import { whenOf } from "@/lib/rebuild/app";
import { Chips, Ovr, Panel, TeamMark, recordText } from "@/components/rebuild/kit";
import { Difficulty, TeamPreview } from "@/components/rebuild/team-preview";
import { recordOf } from "@/components/rebuild/use-save";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rebuildDifficulty, SEASON_OVER, simWeek, standings, starterAge, teamOverall, weekLabel, SAVE_SLOTS } from "@/lib/rebuild/season";
import { aiRosterUpkeep } from "@/lib/rebuild/office";
import { beginOffseason } from "@/lib/rebuild/offseason";
import { deleteSave, listSaves, loadNewFranchisePack, loadPack, writeSave, type SaveMeta } from "@/lib/rebuild/store";
import { measure, NFL_TARGETS, simSeasons, type RealismKey, type RealismReport } from "@/lib/rebuild/realism";
import { dayWords } from "@/lib/rebuild/day";

type Step = { kind: "home" } | { kind: "start"; slot: number } | { kind: "team"; slot: number; at: "today" | "offseason" };

/** `begin`: go straight into starting a franchise, with this team open (from the walkthrough). */
export function NflDoor({ begin }: { begin?: { team?: number | undefined } | undefined }) {
  const navigate = useNavigate();
  const [saves, setSaves] = useState<(SaveMeta | null)[] | null>(null);
  const [step, setStep] = useState<Step>({ kind: "home" });
  const [begun, setBegun] = useState(false);
  const reload = () => void listSaves().then(setSaves).catch(() => setSaves([null, null, null]));
  useEffect(reload, []);
  useEffect(() => {
    if (!begin || begun || !saves) return;
    setBegun(true);
    const free = saves.findIndex((x) => !x);
    if (free >= 0) setStep({ kind: "start", slot: free });
  }, [begin, begun, saves]);
  return (
    <>
      <Shelf
        sport="nfl"
        saves={saves && Array.from({ length: SAVE_SLOTS }, (_, i) => { const m = saves[i]; return m ? { slot: i, ab: m.teamAb, name: m.teamName, c: m.color, record: m.record, when: whenOf("nfl", m as unknown as Record<string, unknown>) } : null; })}
        onOpen={(slot) => void navigate({ to: "/rebuild/$slot", params: { slot: String(slot) }, search: { tab: "hub" } })}
        onDelete={async (slot) => {
          await deleteSave(slot);
          reload();
        }}
        onNew={(slot) => setStep({ kind: "start", slot })}
      />
      {step.kind === "start" && <StartChoice onBack={() => setStep({ kind: "home" })} onPick={(at) => setStep({ kind: "team", slot: step.slot, at })} />}
      {step.kind === "team" && <TeamSelect slot={step.slot} at={step.at} first={begin?.team} onBack={() => setStep({ kind: "start", slot: step.slot })} />}
    </>
  );
}

function StartChoice({ onBack, onPick }: { onBack: () => void; onPick: (at: "today" | "offseason") => void }) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  useEffect(() => void loadNewFranchisePack().then(setPack).catch(() => undefined), []);
  return (
    <Page title="Where does it start?" onBack={onBack}>
      <div className="grid gap-3">
        <BigChoice
          icon={<CalendarClock className="h-6 w-6" aria-hidden />}
          title={`Today${pack ? `, ${pack.season} ${weekLabel(pack.week)}` : ""}`}
          note="Real rosters, real standings and every real result so far. You take over mid-season and play the rest."
          onClick={() => onPick("today")}
        />
        <BigChoice
          icon={<Sparkles className="h-6 w-6" aria-hidden />}
          title={`The ${pack ? pack.season + 1 : ""} offseason`}
          note={`The rest of the ${pack?.season ?? ""} season is simmed for you. You start with the recap, then re-signing, free agency and the real ${pack ? pack.season + 1 : ""} draft class.`}
          onClick={() => onPick("offseason")}
        />
      </div>
      {pack && (
        <p className="mt-4 text-center text-[12px] leading-snug text-muted-foreground">
          League data from {dayWords(pack.built)}. {pack.credit}
        </p>
      )}
    </Page>
  );
}

type Sort = "ovr" | "record" | "hard" | "age";

function TeamSelect({ slot, at, onBack, first }: { slot: number; at: "today" | "offseason"; onBack: () => void; /** The team to open with (his team from the walkthrough). */ first?: number | undefined }) {
  const navigate = useNavigate();
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("ovr");
  const [pick, setPick] = useState<number | null>(first ?? null);
  const [saving, setSaving] = useState(false);
  useEffect(() => void loadNewFranchisePack().then(setPack).catch((e: Error) => setErr((said(e.message, NOT_LOADED) as string))), []);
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
      if (arcadeOn() && youthWord()) {
        save.youth = 1;
        for (let t = 0; t < save.teams.length; t++) if (t !== save.team) save.depth[t] = aiDepth(save, t, rosterOf(save, t));
      }
      if (arcadeOn()) {
        if (KICK_BLOCKS.on) save.blk = 1;
        save.goals2 = 1;
        startSeasonGoals(save);
      }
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
      // (New look: the hub says first that last season is over, offseason.tsx.)
      try {
        if (at === "offseason" && arcadeOn()) localStorage.setItem(`bb-took-over-${slot}`, "1");
      } catch {
        /* private mode */
      }
      void navigate({ to: "/rebuild/$slot", params: { slot: String(slot) }, search: { tab: "hub" } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title="Whose job do you take?" onBack={onBack}>
      {err && <div className="rb-alert text-sm" data-tone="bad">{err}</div>}
      {!base && !err && <div className="py-16 text-center text-sm text-muted-foreground">Loading the league…</div>}
      {base && (
        <>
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
      {base && pick != null && <TeamPreview save={base} team={pick} saving={saving} change={arcadeOn() && first != null && pick === first} onClose={() => setPick(null)} onStart={() => void start(pick)} />}
    </Page>
  );
}

/** Site admin: sims seasons and compares the league with the real one. */
export function RealismCheck() {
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
