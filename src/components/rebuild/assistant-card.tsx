/**
 * Rebuild — Assistant GM: pick the jobs it handles, see what it did, and
 * sim to the next thing that needs you.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useState } from "react";
import { Bot, ChevronRight, FastForward } from "lucide-react";
import { toast } from "sonner";
import { ASSIST_JOBS, ASSIST_LABEL, ASSIST_NOTE, PRESETS, setAssist, setPreset, simToDecision, type AssistJob } from "@/lib/rebuild/assistant";
import type { RebuildSave } from "@/lib/rebuild/season";
import { Panel, Sheet, Toggle } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;
type Work = (label: string, fn: (s: RebuildSave) => void) => void;

const when = (s: number, w: number) => (w === 0 ? `${s} offseason` : w >= 19 ? `${s} playoffs` : `Wk ${w}`);

export function AssistantCard({ save, update, work, busy }: { save: RebuildSave; update: Update; work: Work; busy: string | null }) {
  const [open, setOpen] = useState<"jobs" | "log" | null>(null);
  const on = ASSIST_JOBS.filter((j) => save.assist?.on[j]);
  const log = save.assist?.log ?? [];
  const recent = log.slice(-3).reverse();
  const next = () =>
    work("next", (s) => {
      const r = simToDecision(s);
      // (New look: out of the way after two seconds; the step it names is on the screen.)
      toast(r.why, r.moved ? { description: `Moved ahead ${r.moved} ${s.off || r.why.includes("season is ready") ? "step" : "week"}${r.moved === 1 ? "" : "s"}.`, ...(arcadeOn() ? { duration: 2000 } : {}) } : arcadeOn() ? { duration: 2000 } : undefined);
    });
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" /> Assistant GM
        </span>
      }
      action={
        <button type="button" onClick={() => setOpen("jobs")} className="text-xs font-semibold text-primary">
          {on.length ? "Change" : "Set up"}
        </button>
      }
    >
      <p className="text-sm text-muted-foreground">
        {on.length === 0
          ? "Hand routine jobs to your assistant: roster spots, the depth chart, scouting, re-signing, free agency, the draft and more. It never trades."
          : on.length === ASSIST_JOBS.length
            ? "Handling everything except trades, firing, holdouts and trade requests."
            : `Handling: ${on.map((j) => ASSIST_LABEL[j].toLowerCase()).join(", ")}.`}
      </p>
      <button type="button" disabled={!!busy} onClick={next} className="rb-ghost mt-3 w-full disabled:opacity-50">
        <FastForward className="h-4 w-4 text-primary" />
        {busy === "next" ? "Simming…" : "Sim to my next decision"}
      </button>
      <p className="mt-1.5 text-[11px] text-muted-foreground">Stops when something needs you: a job you kept, a holdout or trade request, an injured starter, the trade deadline, the playoffs.</p>
      {recent.length > 0 && (
        <button type="button" onClick={() => setOpen("log")} className="rb-edge mt-3 w-full bg-surface px-3 py-2 text-left">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>What your assistant did</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </div>
          {recent.map((x, i) => (
            <div key={i} className="mt-0.5 truncate text-sm">
              {x.txt}
            </div>
          ))}
        </button>
      )}
      {open === "jobs" && <JobsSheet save={save} update={update} onClose={() => setOpen(null)} />}
      {open === "log" && (
        <Sheet title="What your assistant did" onClose={() => setOpen(null)}>
          <div className="space-y-1">
            {[...log].reverse().map((x, i) => (
              <div key={i} className="bg-surface-2 px-3 py-2 text-sm">
                <div className="text-[11px] font-semibold text-muted-foreground">
                  {ASSIST_LABEL[x.job]} · {when(x.s, x.w)}
                </div>
                {x.txt}
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </Panel>
  );
}

function JobsSheet({ save, update, onClose }: { save: RebuildSave; update: Update; onClose: () => void }) {
  const isOn = (j: AssistJob) => !!save.assist?.on[j];
  return (
    <Sheet title="Assistant GM" onClose={onClose}>
      <div className="grid grid-cols-1 gap-2">
        {PRESETS.map((p) => {
          const active = ASSIST_JOBS.every((j) => isOn(j) === p.jobs.includes(j));
          return (
            <button
              key={p.k}
              type="button"
              onClick={() =>
                update((s) => {
                  setPreset(s, p.jobs);
                })
              }
              className={`p-3 text-left ${active ? "rb-edge bg-surface" : "bg-surface-2"}`}
            >
              <span className="block text-sm font-semibold">{p.label}</span>
              <span className="block text-xs text-muted-foreground">{p.note}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 mb-1 text-[11px] font-semibold text-muted-foreground">Or pick jobs one by one</div>
      <div className="space-y-2">
        {ASSIST_JOBS.map((j) => (
          <Toggle
            key={j}
            on={isOn(j)}
            onChange={(v) =>
              update((s) => {
                setAssist(s, j, v);
              })
            }
            label={ASSIST_LABEL[j]}
            note={ASSIST_NOTE[j]}
          />
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Your assistant never trades, never makes a cut that costs cap space, never fires a coach and never makes promises to players. Holdouts and trade requests always come to you. You can still make any move yourself.</p>
    </Sheet>
  );
}
