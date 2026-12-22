/** Rebuild MLB — the front door: your three saves, a new franchise, and the site admin's realism check. */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { useAuth } from "@/lib/auth";
import { fmtMoney, payrollOf } from "@/lib/rebuild/mlb/money";
import { ensureWinter, simWinter } from "@/lib/rebuild/mlb/offseason";
import { loadMlbPack, type MlbPack } from "@/lib/rebuild/mlb/pack";
import { strengthRanks } from "@/lib/rebuild/mlb/people";
import { MLB_TARGETS, simSeasons, type MlbRealismKey, type MlbRealismReport } from "@/lib/rebuild/mlb/realism";
import { orgOf } from "@/lib/rebuild/mlb/roster";
import { MLB_SLOT0, MLB_SLOTS, newSave, type MlbSave, type Settings } from "@/lib/rebuild/mlb/season";
import { deleteMlbSave, listMlbSaves, mlbSlotParam, writeMlbSave, type MlbSaveMeta } from "@/lib/rebuild/mlb/store";
import { teamMode } from "@/lib/rebuild/mlb/trade";
import { DIV_NAME, LG, ordinal } from "@/lib/rebuild/mlb/view";
import { readableOn } from "../kit";
import { Chips, Cta, Mark, Plate, PlayerRow, Rule, Section, Sheet, Slots, StatRow, Toggle } from "./mlb-ui";

/** `begin`: go straight into starting a franchise, with this club open (from the walkthrough). */
export function MlbDoor({ begin }: { begin?: { team?: number | undefined } | undefined }) {
  const { isSiteAdmin } = useAuth();
  const navigate = useNavigate();
  const [saves, setSaves] = useState<(MlbSaveMeta | null)[] | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [pack, setPack] = useState<MlbPack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = () => void listMlbSaves().then(setSaves).catch(() => setSaves(Array.from({ length: MLB_SLOTS }, () => null)));
  useEffect(reload, []);
  useEffect(() => void loadMlbPack().then(setPack).catch((e: Error) => setErr(e.message)), []);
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
  const open = (i: number) => void navigate({ to: "/rebuild/$slot", params: { slot: mlbSlotParam(i) }, search: { tab: "hub" } });
  return (
    <div className="mb">
      <Section title="Baseball franchise">
        <p className="text-sm text-muted-foreground">Run any club: the 40-man, trades, free agency, the farm, the draft and all 162 games. Real rosters, contracts and schedule.</p>
        {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      </Section>
      <Section title="Your saves">
        <div className="space-y-2">
          {Array.from({ length: MLB_SLOTS }, (_, i) => {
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
              <div key={i} className="mb-box flex items-stretch">
                <button type="button" onClick={() => open(i)} className="flex min-w-0 flex-1 items-stretch text-left active:opacity-80">
                  <span className="flex w-20 shrink-0 items-center justify-center font-display text-[1.9rem] leading-none" style={{ background: m.color, color: readableOn(m.color), boxShadow: `inset -4px 0 0 ${m.color2}`, paddingTop: ".1em" }}>{m.teamAb}</span>
                  <span className="min-w-0 flex-1 px-3 py-2.5"><span className="block truncate font-display text-lg leading-tight">{m.teamName}</span><span className="block text-xs text-muted-foreground">{m.season} · {m.when}</span><span className="mt-1 block"><Slots v={m.record} size="1.15rem" /></span></span>
                  <ChevronRight className="mr-1 h-5 w-5 shrink-0 self-center text-muted-foreground" aria-hidden />
                </button>
                <button type="button" aria-label={`Delete the ${m.teamName} save`} onClick={async () => { if (await askConfirm({ title: `Delete the ${m.teamName} save?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true })) { await deleteMlbSave(i); reload(); } }} className="flex w-11 shrink-0 items-center justify-center border-l border-border text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Saves live on this device.{pack ? ` League data from ${pack.built}. ${pack.credit}` : ""}</p>
      </Section>
      {isSiteAdmin && pack && <Realism pack={pack} />}
      {pack && slot != null && <NewFranchise pack={pack} slot={slot} first={first} onClose={() => (setSlot(null), setFirst(undefined))} onReady={() => open(slot)} />}
    </div>
  );
}

const DIFF: { v: Settings["difficulty"]; label: string; note: string }[] = [
  { v: "casual", label: "Casual", note: "Clubs take a little less than full value in trades." },
  { v: "realistic", label: "Realistic", note: "Clubs want a fair deal and a bit more." },
  { v: "shark", label: "Shark", note: "Every club has to clearly win the trade." },
  { v: "sandbox", label: "Sandbox", note: "Any trade goes through, every hidden trait is shown, and you can't be fired." },
];

function NewFranchise({ pack, slot, first, onClose, onReady }: { pack: MlbPack; slot: number; first?: number | undefined; onClose: () => void; onReady: () => void }) {
  const [sort, setSort] = useState<"best" | "worst" | "rich" | "az">("best");
  const [team, setTeam] = useState<number | null>(first ?? null);
  const [diff, setDiff] = useState<Settings["difficulty"]>("realistic");
  const [firing, setFiring] = useState(true);
  const [from, setFrom] = useState<"winter" | "open">("winter");
  const [busy, setBusy] = useState(false);
  const base = useMemo(() => newSave(pack, 0, MLB_SLOT0, 1), [pack]);
  const ranks = useMemo(() => strengthRanks(base), [base]);
  const rows = base.teams.map((t, i) => ({ t, i, r: ranks[i]! })).sort((a, b) => (sort === "best" ? a.r - b.r : sort === "worst" ? b.r - a.r : sort === "rich" ? b.t.budget - a.t.budget : a.t.n.localeCompare(b.t.n)));
  const start = () => {
    if (team == null) return;
    setBusy(true);
    setTimeout(() => {
      const s: MlbSave = newSave(pack, team, MLB_SLOT0 + slot, (Math.random() * 2 ** 32) >>> 0, { difficulty: diff, firing });
      s.assist["roster"] = true;
      ensureWinter(s);
      if (from === "open") simWinter(s);
      void writeMlbSave(s).then(onReady).catch(() => { setBusy(false); toast.error("Couldn't save on this device. Free up some space and try again."); });
    }, 40);
  };
  if (team != null) {
    const t = base.teams[team]!;
    const stars = orgOf(base, team).filter((p) => p.r40).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
    const pay = payrollOf(base, team);
    return (
      <Sheet open onClose={() => setTeam(null)} title={t.n} team={t} footer={<Cta disabled={busy} onClick={start}>{busy ? (from === "open" ? "Simming the winter…" : "Setting up…") : "Take the job"}</Cta>}>
        <StatRow cells={[{ label: "Last season", v: `${t.w}-${t.l}` }, { label: "Roster rank", v: ordinal(ranks[team]!), sub: `${LG[t.lg]} ${DIV_NAME[t.div]}` }, { label: "Budget", v: fmtMoney(t.budget), sub: `${fmtMoney(Math.abs(pay.room))} ${pay.room >= 0 ? "to spend" : "over"}` }]} />
        <p className="mt-2 text-sm">{teamMode(base, team).why}</p>
        <Section title="Your best players"><div className="mb-list">{stars.map((p) => <PlayerRow key={p.id} save={base} p={p} right={<Plate v={p.ovr} />} />)}</div></Section>
        <Section title="Where it starts">
          <Chips value={from} onChange={setFrom} options={[{ v: "winter", label: "This winter" }, { v: "open", label: "Opening Day" }]} />
          <p className="mt-1.5 text-xs text-muted-foreground">{from === "winter" ? "The Rule 5 draft is first, then the lottery, free agency and arbitration." : "The winter is simmed for you, and you start with 162 games ahead."}</p>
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
    <Sheet open onClose={onClose} title="Pick your club">
      <Chips value={sort} onChange={setSort} options={[{ v: "best", label: "Best roster" }, { v: "worst", label: "Biggest rebuild" }, { v: "rich", label: "Biggest budget" }, { v: "az", label: "A to Z" }]} />
      <div className="mb-list">
        {rows.map(({ t, i, r }) => (
          <button key={i} type="button" onClick={() => setTeam(i)} className="flex w-full items-center gap-3 py-2.5 text-left">
            <Mark team={t} size={36} />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{t.n}</span><span className="block text-xs text-muted-foreground">{t.w}-{t.l} · budget {fmtMoney(t.budget)}</span></span>
            <span className="text-right"><span className="mb-num block text-xl">{ordinal(r)}</span><span className="block text-[10px] text-muted-foreground">roster</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Realism({ pack }: { pack: MlbPack }) {
  const [rep, setRep] = useState<MlbRealismReport | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Section title="Realism check" action={<span className="text-[11px] text-muted-foreground">Admin</span>}>
      <p className="text-xs text-muted-foreground">Sims two full seasons and compares the league with real MLB.</p>
      <button type="button" disabled={busy} onClick={() => { setBusy(true); setTimeout(() => { setRep(simSeasons(pack, 2, (Math.random() * 1e6) >>> 0)); setBusy(false); }, 40); }} className="mt-2 min-h-11 w-full border border-border text-sm font-semibold disabled:opacity-50">{busy ? "Simming…" : "Run it"}</button>
      {rep && (
        <div className="mb-list mt-3 text-sm">
          <div className="flex pb-1 text-[11px] font-semibold text-muted-foreground"><span className="flex-1" /><span className="w-16 text-right">Sim</span><span className="w-16 text-right">Real</span></div>
          {(Object.keys(MLB_TARGETS) as MlbRealismKey[]).map((k) => <div key={k} className="flex py-1.5 tabular-nums"><span className="min-w-0 flex-1 pr-2">{MLB_TARGETS[k].label}</span><span className={`w-16 text-right font-semibold ${rep.misses.includes(k) ? "text-destructive" : "text-success"}`}>{rep.values[k]}</span><span className="w-16 text-right text-muted-foreground">{MLB_TARGETS[k].real}</span></div>)}
        </div>
      )}
      <Rule>Two seasons swing more than the ten-year average, so a red number or two here is normal.</Rule>
    </Section>
  );
}
