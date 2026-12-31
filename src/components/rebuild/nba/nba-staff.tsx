/**
 * Rebuild NBA — Team, Staff: the owner and your job, the head coach and his system, who's
 * available to replace him, what the Assistant GM handles for you, and the save's settings.
 */
import { useState } from "react";
import { askConfirm } from "@/components/confirm-host";
import { Segmented, Sheet, Toggle } from "../kit";
import { celebrate, Flag, Ghost, Meter } from "../ui";
import { NbFace, NbLink, NbSection, SkillBar } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import { coachPool, coachScore, fireCost, goalText, hireCoach, jobWord, ownerBudget, setSystem, systemLock } from "@/lib/rebuild/nba/people";
import { payroll } from "@/lib/rebuild/nba/office";
import { rosterOf, type AssistSwitches, type NbaSave } from "@/lib/rebuild/nba/save";
import { fitWord, rosterFit, SYSTEMS, systemOf } from "@/lib/rebuild/nba/systems";
import { money, type NCoach } from "@/lib/rebuild/nba/types";

const JOBS: [keyof AssistSwitches, string, string][] = [
  ["rotation", "Rotation", "Your coach sets the minutes every night, rests veterans and covers injuries."],
  ["roster", "Roster spots", "Keeps you at 14 or 15 players and fills two-way slots with minimum deals."],
  ["gleague", "G League", "Sends young players down for minutes and brings them back when you're short."],
  ["scout", "Scouting", "Spends your scouting points each week on players near your picks."],
  ["resign", "Re-signing", "Extends your best young players before they reach the market and matches offer sheets."],
  ["draft", "The draft", "Picks from your board first, then from the rankings."],
  ["fa", "Free agency", "Makes offers for you during the summer signing period."],
];

export function StaffView({ save, update }: { save: NbaSave; update: NbaUpdate }) {
  const fo = save.fo[save.team]!;
  const c = fo.coach;
  const sys = systemOf(c.sys);
  const roster = rosterOf(save, save.team).filter((p) => p.r !== "tw");
  const fit = rosterFit(roster, c.sys);
  const [open, setOpen] = useState<"system" | "coaches" | null>(null);
  const goal = save.job.goal ?? fo.owner.goal;
  const pay = payroll(save, save.team);
  const budget = save.job.budget ?? ownerBudget(save);
  const lock = systemLock(save);
  const ranked = [...roster].sort((a, b) => b.ovr - a.ovr).slice(0, 10);
  return (
    <div>
      <NbSection title="The owner">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="nb-num text-3xl">{jobWord(save.job.trust)}</div>
            <div className="text-[11px] text-muted-foreground">
              Your job{save.season > save.job.since ? `, year ${save.season - save.job.since + 1}` : ", first year"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold">{goalText(save, goal)}</div>
            <div className="text-[11px] text-muted-foreground">what he wants this season</div>
          </div>
        </div>
        <div className="mt-2">
          <Meter v={save.job.trust} color={save.job.trust < 25 ? "var(--destructive)" : save.job.trust < 45 ? "var(--warning)" : "var(--success)"} />
        </div>
        <p className="mt-2 text-[13px] leading-snug">
          He'd like the payroll under <b>{money(budget)}</b>. You're at {money(pay)}
          {pay > budget ? `, ${money(pay - budget)} over. A deep playoff run would make up for it.` : "."} {fo.owner.patience >= 65 ? "He's patient." : fo.owner.patience <= 35 ? "He isn't patient." : ""}
        </p>
      </NbSection>

      <NbSection title="Head coach" action={<NbLink onClick={() => setOpen("coaches")}>Who's available</NbLink>}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-semibold">{c.n}</span>
          <span className="text-[11px] text-muted-foreground">
            {c.age} · {c.w}-{c.l} in this save · {Math.max(1, c.left)} yr{Math.max(1, c.left) === 1 ? "" : "s"} left
          </span>
        </div>
        <div className="mt-2 space-y-1.5">
          <CoachBars c={c} />
        </div>
      </NbSection>

      <NbSection title="System" action={<NbLink onClick={() => setOpen("system")}>Change</NbLink>}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl leading-none">{sys.name}</span>
          <Flag tone={fit >= 0.2 ? "good" : fit < -0.05 ? "bad" : undefined}>{fitWord(fit)}</Flag>
        </div>
        <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">{sys.note}</p>
        {c.nat && c.nat !== c.sys && <p className="mt-1 text-[12px] leading-snug">This isn't his system. He came up running {systemOf(c.nat).name}, so the team is a half step behind while he runs yours.</p>}
        <ul className="nb-list mt-2">
          {ranked.map((p) => {
            const v = sys.fit(p);
            return (
              <li key={p.id} className="flex items-center gap-2.5 py-1.5">
                <NbFace p={p} team={save.teams[save.team]} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm">{p.n}</span>
                <span className="relative h-1.5 w-20 rounded-full bg-surface-2">
                  <span className={`absolute top-0 h-full rounded-full ${v >= 0 ? "bg-success" : "bg-destructive"}`} style={v >= 0 ? { left: "50%", width: `${v * 50}%` } : { right: "50%", width: `${-v * 50}%` }} />
                </span>
                <span className="w-[4.6rem] text-right text-[11px] text-muted-foreground">{fitWord(v)}</span>
              </li>
            );
          })}
        </ul>
      </NbSection>

      <NbSection title="Assistant GM">
        <p className="mb-1 text-[12px] leading-snug text-muted-foreground">Hand off what you don't want to do. He never makes a trade, never fires a coach and never makes a promise to a player.</p>
        {JOBS.map(([k, label, note]) => (
          <Toggle key={k} on={save.assist[k]} label={label} note={note} onChange={(v) => update((s) => void (s.assist[k] = v), "desk")} />
        ))}
      </NbSection>

      {!save.league && <NbSection title="How hard is this">
        <div className="mb-1 text-[12px] text-muted-foreground">Trades: how much other teams ask for</div>
        <Segmented
          value={String(save.settings.diff) as "0" | "1" | "2"}
          onChange={(v) => update((s) => void (s.settings.diff = Number(v) as 0 | 1 | 2))}
          options={[
            { v: "0", label: "Friendly" },
            { v: "1", label: "Fair" },
            { v: "2", label: "Tough" },
          ]}
        />
        <div className="mt-2">
          <Toggle on={save.settings.keyStop} label="Stop on key nights" note="Simming ahead pauses for games worth watching." onChange={(v) => update((s) => void (s.settings.keyStop = v))} />
          <Toggle on={save.settings.inj} label="Injuries" onChange={(v) => update((s) => void (s.settings.inj = v))} />
          <Toggle on={save.settings.fire} label="You can be fired" onChange={(v) => update((s) => void (s.settings.fire = v))} />
          <Toggle on={!!save.settings.sandbox} label="No money rules for you" note="Your team ignores the cap, the aprons and salary matching. Everyone else still plays by them." onChange={(v) => update((s) => void (s.settings.sandbox = v))} />
        </div>
      </NbSection>}

      {open === "system" && (
        <Sheet title="Pick a system" onClose={() => setOpen(null)}>
          {lock && <p className="mb-3 border-l-2 border-warning py-0.5 pl-3 text-sm">{lock}</p>}
          {!lock && save.phase === "reg" && <p className="mb-3 text-[12px] text-muted-foreground">You can change once during a season. It takes effect tonight.</p>}
          <ul className="space-y-2">
            {SYSTEMS.map((s) => {
              const v = rosterFit(roster, s.k);
              const on = s.k === c.sys;
              const native = (c.nat ?? c.sys) === s.k;
              return (
                <li key={s.k}>
                  <button
                    type="button"
                    disabled={!!lock || on}
                    onClick={() => {
                      update((x) => setSystem(x, s.k), ["system", s.k]);
                      setOpen(null);
                    }}
                    className={`w-full rounded-md border p-3 text-left ${on ? "border-2 border-[var(--tm-ink)]" : "border-border"} ${lock && !on ? "opacity-50" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{s.name}</span>
                      <span className="flex gap-1.5">
                        {native && <Flag>His own</Flag>}
                        <Flag tone={v >= 0.2 ? "good" : v < -0.05 ? "bad" : undefined}>{fitWord(v)}</Flag>
                      </span>
                    </span>
                    <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{s.note}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
      {open === "coaches" && <CoachSheet save={save} update={update} onClose={() => setOpen(null)} />}
    </div>
  );
}

function CoachBars({ c }: { c: NCoach }) {
  return (
    <>
      <SkillBar label="Offense" v={c.off} />
      <SkillBar label="Defense" v={c.def} />
      <SkillBar label="Developing players" v={c.dev} />
      <SkillBar label="Handling people" v={c.ppl} />
    </>
  );
}

function CoachSheet({ save, update, onClose }: { save: NbaSave; update: NbaUpdate; onClose: () => void }) {
  // The pool is made on first look; work from a copy so opening the sheet doesn't change the save.
  const [pool] = useState(() => save.coaches ?? coachPool({ ...save }));
  const mine = save.fo[save.team]!.coach;
  const now = coachScore(save, save.team, mine);
  const roster = rosterOf(save, save.team).filter((p) => p.r !== "tw");
  const list = [...pool].sort((a, b) => coachScore(save, save.team, b) - coachScore(save, save.team, a));
  const cost = fireCost(save);
  const blocked = save.phase === "po" || save.phase === "playin";
  return (
    <Sheet title="Coaches looking for work" onClose={onClose}>
      <p className="mb-3 text-[12px] leading-snug text-muted-foreground">
        {blocked ? "You can't change coaches during the playoffs." : `Letting ${mine.n} go costs you some standing with the owner${mine.left > 1 ? `: he still has ${mine.left} years on his deal` : ""}.`}
      </p>
      <ul className="space-y-3">
        {list.map((c) => {
          const v = coachScore(save, save.team, c) - now;
          return (
            <li key={c.n} className="rounded-md border border-border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-semibold">{c.n}</span>
                <Flag tone={v > 2 ? "good" : v < -2 ? "bad" : undefined}>{v > 2 ? "Better for you" : v < -2 ? "A step down" : "About the same"}</Flag>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {c.age} · {systemOf(c.sys).name} · {fitWord(rosterFit(roster, c.sys)).toLowerCase()} with your roster
              </div>
              <div className="mt-2 space-y-1">
                <CoachBars c={c} />
              </div>
              {!blocked && (
                <Ghost
                  className="mt-2 w-full !min-h-10"
                  onClick={async () => {
                    const ok = await askConfirm({ title: `Replace ${mine.n} with ${c.n}?`, description: `It costs you ${cost} points of standing with the owner. ${c.n} brings ${systemOf(c.sys).name} with him.`, confirmLabel: "Make the change", cancelLabel: "Keep him" });
                    if (!ok) return;
                    update((s) => {
                      s.coaches ??= pool;
                      hireCoach(s, s.team, c.n);
                    }, ["coach", c.n]);
                    celebrate({ tag: "New coach", title: c.n, sub: systemOf(c.sys).name, tone: "team" });
                    onClose();
                  }}
                >
                  Hire him
                </Ghost>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
