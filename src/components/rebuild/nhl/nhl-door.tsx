/**
 * Rebuild NHL — the front door: your three saves, a new franchise, and the site admin's realism check.
 * `begin` means "start a new franchise now, with this team open" (from the walkthrough).
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { useAuth } from "@/lib/auth";
import { stepDay } from "@/lib/rebuild/nhl/assistant";
import { capSheet } from "@/lib/rebuild/nhl/office";
import { goalFor, GOAL_TEXT, strengthRanks } from "@/lib/rebuild/nhl/owner";
import { createFranchise } from "@/lib/rebuild/nhl/flow";
import type { HPack } from "@/lib/rebuild/nhl/pack";
import { compare, measure, resetSeason, type RealismRow } from "@/lib/rebuild/nhl/realism";
import { advanceDay } from "@/lib/rebuild/nhl/flow";
import { dayText, NHL_SLOT0, NHL_SLOTS, standings, type Difficulty, type HSave } from "@/lib/rebuild/nhl/season";
import { deleteNhlSave, listNhlSaves, loadNhlPack, nhlSlotParam, shortDay, writeNhlSave, type NhlSaveMeta } from "@/lib/rebuild/nhl/store";
import { money } from "@/lib/rebuild/nhl/types";
import { dealText, ordinal } from "@/lib/rebuild/nhl/view";
import { readableOn } from "../kit";
import { Chips, Cta, Mark, Plate, PlayerRow, Rule, Section, Sheet, StatRow, Toggle } from "./nhl-ui";

export function NhlDoor({ begin }: { begin?: { team?: number | undefined } | undefined }) {
  const { isSiteAdmin } = useAuth();
  const navigate = useNavigate();
  const [saves, setSaves] = useState<(NhlSaveMeta | null)[] | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [pack, setPack] = useState<HPack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = () => void listNhlSaves().then(setSaves).catch(() => setSaves(Array.from({ length: NHL_SLOTS }, () => null)));
  const fetchPack = () => { setErr(null); void loadNhlPack().then(setPack).catch((e: Error) => setErr(e.message)); };
  useEffect(reload, []);
  useEffect(fetchPack, []);
  const [first, setFirst] = useState<number | undefined>(undefined);
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    if (!begin || begun || !saves || !pack) return;
    setBegun(true);
    const free = saves.findIndex((x) => !x);
    if (free < 0) return;
    setFirst(begin.team);
    setSlot(free);
  }, [begin, begun, pack, saves]);
  const open = (i: number) => void navigate({ to: "/rebuild/$slot", params: { slot: nhlSlotParam(i) }, search: { tab: "hub" } });
  return (
    <div className="nh">
      <Section title="Hockey franchise">
        <p className="text-sm text-muted-foreground">Run any team: four lines, a hard cap, waivers, trades, the draft and all 84 games. Real rosters, contracts and results so far.</p>
        {err && <div className="mt-2 flex items-center gap-3"><p className="min-w-0 flex-1 text-sm text-destructive">{err}</p><button type="button" onClick={fetchPack} className="min-h-9 border border-border px-3 text-xs font-semibold">Try again</button></div>}
      </Section>
      <Section title="Your saves">
        <div className="space-y-2">
          {Array.from({ length: NHL_SLOTS }, (_, i) => {
            const m = saves?.[i];
            if (!saves) return <div key={i} className="h-16 animate-pulse bg-surface" />;
            if (!m)
              return (
                <button key={i} type="button" disabled={!pack} onClick={() => setSlot(i)} className="flex min-h-14 w-full items-center gap-3 border border-dashed border-border px-3 text-left active:bg-surface disabled:opacity-60">
                  <Plus className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                  <span><span className="block text-sm font-semibold">Start a new franchise</span><span className="block text-xs text-muted-foreground">{pack || err ? `Save slot ${i + 1} is empty` : "Loading the league…"}</span></span>
                </button>
              );
            return (
              <div key={i} className="nh-box flex items-stretch">
                <button type="button" onClick={() => open(i)} className="flex min-w-0 flex-1 items-stretch text-left active:opacity-80">
                  <span className="flex w-20 shrink-0 items-center justify-center font-display text-[1.9rem] leading-none" style={{ background: m.color, color: readableOn(m.color), boxShadow: `inset 0 -6px 0 ${m.color2}` }}>{m.teamAb}</span>
                  <span className="min-w-0 flex-1 px-3 py-2.5"><span className="block truncate font-display text-lg leading-tight">{m.teamName}</span><span className="block text-xs text-muted-foreground">{m.when}</span><span className="nh-num mt-1.5 block text-xl">{m.record}</span></span>
                  <ChevronRight className="mr-1 h-5 w-5 shrink-0 self-center text-muted-foreground" aria-hidden />
                </button>
                <button type="button" aria-label={`Delete the ${m.teamName} save`} onClick={() => void (async () => { if (await askConfirm({ title: `Delete the ${m.teamName} save?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true })) { await deleteNhlSave(i); reload(); } })()} className="flex w-11 shrink-0 items-center justify-center border-l border-border text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Saves live on this device.{pack ? ` ${pack.credit}` : ""}</p>
      </Section>
      {isSiteAdmin && pack && <Realism pack={pack} />}
      {pack && slot != null && <NewFranchise pack={pack} slot={slot} first={first} onClose={() => { setSlot(null); setFirst(undefined); }} onReady={() => open(slot)} />}
    </div>
  );
}

const DIFF: { v: Difficulty; label: string; note: string }[] = [
  { v: "casual", label: "Casual", note: "Teams take a little less than full value in trades, and your team plays a touch better." },
  { v: "realistic", label: "Realistic", note: "Teams want a fair deal and a bit more." },
  { v: "shark", label: "Shark", note: "Every team has to clearly win the trade, and every game is harder." },
  { v: "sandbox", label: "Sandbox", note: "Any trade inside the rules goes through, every hidden trait is shown, and you can't be fired." },
];

function NewFranchise({ pack, slot, first, onClose, onReady }: { pack: HPack; slot: number; first?: number | undefined; onClose: () => void; onReady: () => void }) {
  const [sort, setSort] = useState<"best" | "worst" | "cap" | "az">("best");
  const [team, setTeam] = useState<number | null>(first ?? null);
  const [diff, setDiff] = useState<Difficulty>("realistic");
  const [firing, setFiring] = useState(true);
  const [from, setFrom] = useState<"now" | "summer">("now");
  const [busy, setBusy] = useState<string | null>(null);
  const base = useMemo(() => createFranchise(pack, { slot: NHL_SLOT0, team: 0, seed: 1 }), [pack]);
  const ranks = useMemo(() => strengthRanks(base), [base]);
  const room = useMemo(() => base.teams.map((_, t) => capSheet(base, t).canAdd), [base]);
  const table = standings(base);
  const rows = base.teams.map((t, i) => ({ t, i, r: ranks[i]!, s: table[i]! })).sort((a, b) => (sort === "best" ? a.r - b.r : sort === "worst" ? b.r - a.r : sort === "cap" ? room[b.i]! - room[a.i]! : a.t.n.localeCompare(b.t.n)));
  const save = (s: HSave) => {
    s.created = s.updated = Date.now();
    void writeNhlSave(s).then(onReady).catch(() => {
      setBusy(null);
      toast.error("Couldn't save on this device. Free up some space and try again.");
    });
  };
  const start = () => {
    if (team == null) return;
    setBusy("Setting up…");
    setTimeout(() => {
      const s = createFranchise(pack, { slot: NHL_SLOT0 + slot, team, seed: (Math.random() * 2 ** 32) >>> 0, diff, firing });
      if (from === "now") return save(s);
      // Play the season out in small steps so the phone stays awake to it.
      const next = () => {
        for (let i = 0; i < 3 && s.phase !== "offseason"; i++) stepDay(s);
        if (s.phase === "offseason") {
          if (s.owner) { s.owner.job = 60; s.owner.since = s.season; delete s.owner.fired; delete s.owner.offers; }
          return save(s);
        }
        setBusy(s.phase === "playoffs" ? "Playing the playoffs…" : `Playing the season… ${shortDay(s, s.day)}`);
        setTimeout(next, 0);
      };
      next();
    }, 40);
  };
  if (team != null) {
    const t = base.teams[team]!;
    const r = table[team]!;
    const s = capSheet(base, team);
    const stars = base.players.filter((p) => p.t === team && (p.st === "nhl" || p.st === "ir" || p.st === "ltir")).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
    const kids = base.players.filter((p) => p.t === team && p.age <= 21 && (p.st === "out" || p.st === "ahl")).sort((a, b) => b.pot - a.pot).slice(0, 3);
    return (
      <Sheet open onClose={() => (busy ? undefined : setTeam(null))} title={t.n} team={t} footer={<Cta disabled={!!busy} onClick={start}>{busy ?? "Take the job"}</Cta>}>
        <StatRow cells={[{ label: "Record", v: `${r.w}-${r.l}-${r.otl}`, sub: dayText(base, base.day) }, { label: "Lineup", v: ordinal(ranks[team]!), sub: `${t.div}` }, { label: "Can add", v: money(Math.max(0, s.canAdd)), sub: "of cap today", tone: s.canAdd <= 0 ? "bad" : undefined }]} />
        <p className="mt-3 text-sm">The owner will want you to <b>{GOAL_TEXT[goalFor(ranks[team]!)].toLowerCase()}</b>.</p>
        <Section title="Your best players"><div className="nh-list">{stars.map((p) => <PlayerRow key={p.id} save={base} p={p} sub={`${p.age} · ${dealText(base, p)}`} right={<Plate v={p.ovr} />} />)}</div></Section>
        {kids.length > 0 && <Section title="On the way"><div className="nh-list">{kids.map((p) => <PlayerRow key={p.id} save={base} p={p} sub={`${p.age} · ${p.club ?? t.ahl}`} right={<Plate v={p.ovr} />} />)}</div></Section>}
        <Section title="Where it starts">
          <Chips value={from} onChange={setFrom} options={[{ v: "now", label: `Today, ${dayText(base, base.day)}` }, { v: "summer", label: "This summer" }]} />
          <p className="mt-1.5 text-xs text-muted-foreground">{from === "now" ? "Real records and stats so far, and the trade deadline still ahead." : "The rest of this season is played for you. You take over the day after the Cup, with the draft and free agency next. Takes a few seconds."}</p>
        </Section>
        <Section title="Difficulty">
          <Chips value={diff} onChange={setDiff} options={DIFF.map((d) => ({ v: d.v, label: d.label }))} />
          <p className="mt-1.5 text-xs text-muted-foreground">{DIFF.find((d) => d.v === diff)?.note}</p>
          {diff !== "sandbox" && <Toggle on={firing} onChange={setFiring} label="The owner can fire you" note="Never in your first season." />}
        </Section>
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={onClose} title="Pick your team">
      <Chips value={sort} onChange={setSort} options={[{ v: "best", label: "Best lineup" }, { v: "worst", label: "Biggest rebuild" }, { v: "cap", label: "Most cap room" }, { v: "az", label: "A to Z" }]} />
      <div className="nh-list">
        {rows.map(({ t, i, r, s }) => (
          <button key={i} type="button" onClick={() => setTeam(i)} className="flex w-full items-center gap-3 py-2.5 text-left">
            <Mark team={t} size={34} />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{t.n}</span><span className="block text-xs text-muted-foreground">{s.w}-{s.l}-{s.otl} · can add {money(Math.max(0, room[i]!))}</span></span>
            <span className="text-right"><span className="nh-num block text-xl">{ordinal(r)}</span><span className="block text-[10px] text-muted-foreground">lineup</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Realism({ pack }: { pack: HPack }) {
  const [rows, setRows] = useState<RealismRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const run = () => {
    setBusy("Starting…");
    setTimeout(() => {
      const s = createFranchise(pack, { slot: NHL_SLOT0, team: 0, seed: (Math.random() * 1e6) >>> 0 });
      resetSeason(s);
      const next = () => {
        for (let i = 0; i < 3 && s.phase === "season"; i++) advanceDay(s, { upkeepMine: () => true });
        if (s.phase !== "season") {
          setRows(compare(measure(s), pack.targets));
          return setBusy(null);
        }
        setBusy(`Simming… ${shortDay(s, s.day)}`);
        setTimeout(next, 0);
      };
      next();
    }, 40);
  };
  return (
    <Section title="Realism check" action={<span className="text-[11px] text-muted-foreground">Admin</span>}>
      <p className="text-xs text-muted-foreground">Plays a full season from opening night and compares the league with the real one.</p>
      <button type="button" disabled={!!busy} onClick={run} className="mt-2 min-h-11 w-full border border-border text-sm font-semibold disabled:opacity-50">{busy ?? "Run it"}</button>
      {rows && <div className="nh-list mt-3 text-sm"><div className="flex pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" /><span className="w-16 text-right">Sim</span><span className="w-16 text-right">Real</span></div>{rows.map((r) => <div key={r.key} className="flex py-1.5 tabular-nums"><span className="min-w-0 flex-1 pr-2">{r.label}</span><span className={`w-16 text-right font-semibold ${r.ok ? "text-success" : "text-destructive"}`}>{r.sim.toFixed(r.digits)}</span><span className="w-16 text-right text-muted-foreground">{r.real.toFixed(r.digits)}</span></div>)}</div>}
      <Rule>One season swings more than an average of many, so a red number or two here is normal.</Rule>
    </Section>
  );
}
