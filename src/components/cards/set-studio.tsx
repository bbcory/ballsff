import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Pause, Play, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { setStudioQuery } from "@/lib/packs-queries";
import { saveCardSet, setCardRotation } from "@/lib/packs.functions";
import { FINISHES, FINISH_LABEL, FINISH_ODDS, MULTIPLIER_STRENGTH, ROTATION_DAYS, SET_DESIGNS, SET_DESIGN_LABEL, activeSet, isHeld, isQueued, rotationPaused, normalizeMultiplierFinish, type CardSetInfo, type Finish, type SetDesign } from "@/lib/packs";
import type { SetCardArtSpec } from "@/lib/card-art";
import { MultiplierArt, PackArt, SetCardArt, packSpec } from "./set-card-art";

function sample(set: CardSetInfo, finish: Finish): SetCardArtSpec {
  return {
    design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, sport: "nba", name: "Sample Player", position: "G", team: "BB",
    opponent: "OPP", jersey: "7", gameDate: set.startsOn, finalScore: "W 118-110 vs OPP", statLine: { pts: 41, reb: 8, ast: 9, fg3m: 6 }, bbScore: 94.2, finish,
    serial: finish === "goldfoil" ? 12 : finish === "moment" ? 7 : finish === "ice" ? 88 : finish === "super" ? 3 : null, printRun: finish === "goldfoil" ? 50 : finish === "moment" ? 10 : finish === "ice" ? 250 : finish === "super" ? 10 : null, stamps: finish === "base" ? [] : ["pts40"],
  };
}

function addDays(day: string, n: number) {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function SetEditor({ initial, onDone }: { initial: Omit<CardSetInfo, "legacy">; onDone: () => void }) {
  const qc = useQueryClient();
  const [s, setS] = useState(initial);
  const [preview, setPreview] = useState<Finish>("goldfoil");
  const save = useMutation({
    mutationFn: () => saveCardSet({ data: s }),
    onSuccess: () => { toast.success(s.approved ? `${s.name} is scheduled.` : `${s.name} saved as a draft.`); void qc.invalidateQueries({ queryKey: ["cards"] }); onDone(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const set: CardSetInfo = { ...s, legacy: false };
  const field = "h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm";
  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="space-y-2 text-[12px]">
          <label className="block">Name<input className={field} value={s.name} maxLength={24} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
          <label className="block">Tagline<input className={field} value={s.tagline} maxLength={120} onChange={(e) => setS({ ...s, tagline: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">Design
              <select className={field} value={s.design} onChange={(e) => setS({ ...s, design: e.target.value as SetDesign })}>
                {SET_DESIGNS.map((d) => <option key={d} value={d}>{SET_DESIGN_LABEL[d]}</option>)}
              </select>
            </label>
            <label className="block">Color<input type="color" className={`${field} p-1`} value={s.color} onChange={(e) => setS({ ...s, color: e.target.value })} /></label>
            <label className="block">Starts<input type="date" className={field} value={s.startsOn} onChange={(e) => setS({ ...s, startsOn: e.target.value })} /></label>
            <label className="block">Ends<input type="date" className={field} value={s.endsOn} onChange={(e) => setS({ ...s, endsOn: e.target.value })} /></label>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.approved} onChange={(e) => setS({ ...s, approved: e.target.checked })} /> Approved (goes live on its start date)</label>
        </div>
        <div className="w-28"><PackArt spec={packSpec(set, "nba")} width={112} interactive={false} /></div>
      </div>
      <div className="flex gap-1 text-[11px] font-semibold uppercase">
        {FINISHES.map((f) => <button key={f} type="button" onClick={() => setPreview(f)} className={`h-7 flex-1 rounded-md ${preview === f ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{FINISH_LABEL[f]}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <SetCardArt spec={sample(set, preview)} width={240} interactive />
        <MultiplierArt spec={{ sport: "nba", stat: "blk", finish: normalizeMultiplierFinish(preview), strength: MULTIPLIER_STRENGTH[normalizeMultiplierFinish(preview)], setColor: s.color }} width={240} interactive={false} />
      </div>
      <div className="flex gap-2">
        <Button type="button" className="flex-1" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button>
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}

function RotationSwitch({ sets, day }: { sets: CardSetInfo[]; day: string }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const live = activeSet(sets, day);
  const paused = rotationPaused(sets, day);
  const queued = sets.filter((s) => s.approved && isQueued(s)).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const upcoming = sets.filter((s) => s.approved && !isQueued(s) && s.startsOn > day).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const next = paused ? queued[0] : upcoming[0];
  const go = useMutation({
    mutationFn: () => setCardRotation({ data: { on: paused } }),
    onSuccess: () => { toast.success(paused ? "Rotation is on." : `Rotation paused. ${live?.name ?? "The live set"} stays live.`); setConfirm(false); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!live) return null;
  const startDay = new Date(Date.parse(`${day}T12:00:00Z`) + ROTATION_DAYS * 86_400_000).toISOString().slice(0, 10);
  return (
    <div className={`rounded-xl border p-3 ${paused ? "border-border bg-surface-2" : "border-primary/40 bg-primary/5"}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Set rotation: {paused ? "paused" : "on"}</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{paused
            ? `${live.name} stays live until you turn rotation on.${next ? ` ${next.name} is next in line.` : ""}`
            : `${live.name} is live until ${live.endsOn}.${next ? ` ${next.name} starts ${next.startsOn}.` : " Nothing is scheduled after it yet."}`}</p>
        </div>
        <Button type="button" size="sm" variant={paused ? "default" : "outline"} onClick={() => setConfirm(true)}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{paused ? "Turn on" : "Pause"}</Button>
      </div>
      {confirm && <div className="mt-3 space-y-2 border-t border-border pt-3 text-[12px]">
        <p>{paused
          ? `Turning rotation on keeps ${live.name} live for ${ROTATION_DAYS} more days. ${next ? `${next.name} starts ${startDay}, and each set after it follows back to back.` : "Add the next set in Set Studio so there's something to rotate to."}`
          : `Pausing keeps ${live.name} live with no end date. Every scheduled set after it waits in line, in order, until you turn rotation back on.`}</p>
        <div className="flex gap-2"><Button type="button" size="sm" disabled={go.isPending} onClick={() => go.mutate()}>{go.isPending ? "Saving…" : paused ? "Turn rotation on" : "Pause rotation"}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button></div>
      </div>}
    </div>
  );
}

/** Site Admin: preview, schedule and approve card sets; check real pull rates. */
export function SetStudio() {
  const q = useQuery(setStudioQuery());
  const [editing, setEditing] = useState<Omit<CardSetInfo, "legacy"> | null>(null);
  const data = q.data;
  const sets = (data?.sets ?? []).filter((s) => !s.legacy);
  const live = data ? activeSet(sets, data.day) : null;
  const last = sets[sets.length - 1];

  const blank = (): Omit<CardSetInfo, "legacy"> => {
    const start = last ? addDays(last.endsOn, 1) : data?.day ?? new Date().toISOString().slice(0, 10);
    const n = (last?.number ?? 0) + 1;
    return { id: `set-${n}`, number: n, name: "", design: SET_DESIGNS[n % SET_DESIGNS.length]!, color: "#d4a32a", tagline: "", startsOn: start, endsOn: addDays(start, 13), approved: false };
  };

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Layers className="h-4.5 w-4.5 text-primary" />
        <p className="font-bold">Set Studio</p>
      </div>
      {data && <RotationSwitch sets={sets} day={data.day} />}
      <p className="text-xs text-muted-foreground">Every set needs approval before it goes live. Live windows can't overlap.{last && !isQueued(last) && !isHeld(last) ? ` The last scheduled set ends ${last.endsOn} — add the next one before then.` : ""}</p>
      {data && (
        <div className="rounded-lg bg-surface-2 p-2.5 text-[12px]">
          <p className="font-semibold">Pull rates · last {data.audit.packs.toLocaleString()} packs ({data.audit.cards.toLocaleString()} cards)</p>
          <div className="mt-1 grid grid-cols-4 gap-1 text-center">
            {FINISHES.map((f) => (
              <div key={f}>
                <p className="text-[10px] uppercase text-muted-foreground">{FINISH_LABEL[f]}</p>
                <p className="font-display text-lg">{data.audit.cards ? `${((data.audit.counts[f] / data.audit.cards) * 100).toFixed(1)}%` : "—"}</p>
                <p className="text-[10px] text-muted-foreground">published {(FINISH_ODDS[f] * 100).toFixed(1)}%</p>
              </div>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Real rates include guarantees and sold-out drops, so Foil/Gold run slightly above published.</p>
        </div>
      )}
      {editing ? <SetEditor initial={editing} onDone={() => setEditing(null)} /> : (
        <Button type="button" variant="secondary" className="w-full" onClick={() => setEditing(blank())}><Plus className="h-4 w-4" /> New set</Button>
      )}
      <div className="space-y-2">
        {[...sets].reverse().map((s) => (
          <button key={s.id} type="button" onClick={() => setEditing({ id: s.id, number: s.number, name: s.name, design: s.design, color: s.color, tagline: s.tagline, startsOn: s.startsOn, endsOn: s.endsOn, approved: s.approved })} className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-2/60 p-2 text-left">
            <div className="w-10 shrink-0"><PackArt spec={packSpec(s, "nba")} width={40} interactive={false} /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{String(s.number).padStart(2, "0")} · {s.name} <span className="text-[11px] font-normal text-muted-foreground">{SET_DESIGN_LABEL[s.design]}</span></p>
              <p className="text-[11px] text-muted-foreground">{isQueued(s) ? "Waiting in line · dates set when rotation turns on" : isHeld(s) ? `${s.startsOn} → held (rotation paused)` : `${s.startsOn} → ${s.endsOn}`}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${live?.id === s.id ? "bg-primary text-primary-foreground" : s.approved ? "bg-surface-2 text-foreground" : "bg-muted text-muted-foreground"}`}>
              {live?.id === s.id ? "Live" : s.approved ? (data && s.endsOn < data.day ? "Retired" : isQueued(s) ? "Queued" : "Scheduled") : "Draft"}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
