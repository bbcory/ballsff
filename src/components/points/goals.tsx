/** BB Points, Goals: lifetime milestones, a few steps each, collected with a tap. */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { announcePoints } from "@/components/points-pill";
import { haptic } from "@/lib/haptics";
import { claimMilestones } from "@/lib/points.functions";
import { MILESTONES, milestoneGoal, type MilestoneKey } from "@/lib/points-goals";
import { GoLink, Head, type Hub } from "./today";

const fmt = (n: number) => n.toLocaleString("en-US");
const GROUPS = [...new Set(MILESTONES.map((m) => m.group))];

export function GoalsTab({ d }: { d: Hub }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<MilestoneKey | "all" | null>(null);
  if (!d.milestones) return <p className="rx-note mt-4">Milestones aren't switched on yet. They start with the app's next update.</p>;
  const by = new Map(d.milestones.map((m) => [m.key, m]));
  const owed = d.milestones.reduce((n, m) => n + m.owed, 0);
  const got = d.milestones.reduce((n, m) => n + m.collected, 0);
  const all = MILESTONES.reduce((n, m) => n + m.steps.length, 0);
  const collect = async (key?: MilestoneKey) => {
    setBusy(key ?? "all");
    try {
      const r = await claimMilestones({ data: key ? { key } : {} });
      haptic("success");
      if (r.amount) toast.success(`+${fmt(r.amount)} BB Points`);
      announcePoints(r.events);
      await qc.invalidateQueries({ queryKey: ["points"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't collect it. Try again.");
    }
    setBusy(null);
  };
  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        <img src="/gameday/trophy.webp" alt="" className="rx-obj h-28 w-28 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2.6rem] leading-[0.9]">Milestones</h1>
          <p className="mt-1.5 text-[15px] leading-snug text-muted-foreground">
            {got} of {all} collected. They count everything you've ever done here, and never reset.
          </p>
        </div>
      </div>
      {owed > 0 && (
        <button type="button" disabled={busy !== null} onClick={() => void collect()} className="rx-cta mt-4">
          {busy === "all" ? "Collecting" : `Collect ${fmt(owed)} BB Points`}
        </button>
      )}
      {GROUPS.map((g) => (
        <section key={g}>
          <Head title={g} />
          <ul className="rx-panel rx-rows">
            {MILESTONES.filter((m) => m.group === g).map((m) => {
              const s = by.get(m.key);
              const have = s?.have ?? 0;
              const at = m.steps.findIndex(([n]) => have < n);
              const step = m.steps[at === -1 ? m.steps.length - 1 : at]!;
              return (
                <li key={m.key} className="px-3.5 py-3.5">
                  <div className="flex items-center gap-3">
                    <GoLink to={m.to} className="min-w-0 flex-1">
                      <span className="block font-display text-xl leading-none">{m.name}</span>
                      <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">{at === -1 ? `${milestoneGoal(m, step[0])}. All done.` : milestoneGoal(m, step[0])}</span>
                    </GoLink>
                    {s && s.owed > 0 ? (
                      <button type="button" disabled={busy !== null} onClick={() => void collect(m.key)} className="rx-alt rx-alt-sm shrink-0 !text-success">
                        Collect +{fmt(s.owed)}
                      </button>
                    ) : (
                      <span className={`shrink-0 font-display text-xl leading-none ${at === -1 ? "text-muted-foreground" : "text-primary"}`}>+{fmt(step[1])}</span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="pt-steps flex-1" role="img" aria-label={`${s?.collected ?? 0} of ${m.steps.length} steps collected`}>
                      {m.steps.map(([n], i) => (
                        <i key={n} data-s={s?.waiting.includes(i) ? "ready" : have >= n ? "got" : undefined}>
                          {i === at && <u style={{ width: `${Math.round((have / n) * 100)}%` }} />}
                        </i>
                      ))}
                    </div>
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-muted-foreground">{at === -1 ? fmt(have) : `${fmt(have)} of ${fmt(step[0])}`}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
