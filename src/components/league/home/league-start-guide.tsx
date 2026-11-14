import { Link } from "@tanstack/react-router";
import { Check, Circle } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";

type Team = { id: string; owner_user_id: string | null; draft_slot: number | null };

type Step = { label: string; detail: string; done: boolean; to?: string; cta?: string };

/** Guided path for a brand-new league: seats → order → settings → draft → Week 1. */
export function LeagueStartGuide({
  teams,
  isCommish,
  myTeamId,
  draftLive,
  queueSize,
}: {
  teams: Team[];
  isCommish: boolean;
  myTeamId: string | null;
  draftLive: boolean;
  queueSize: number;
}) {
  const claimed = teams.filter((t) => t.owner_user_id).length;
  const dynasty = !!useActiveLeague().activeLeague?.isDynasty;
  const mockTo = dynasty ? "/dynasty-mock" : "/mock-draft";
  const allSeated = teams.length > 0 && claimed === teams.length;
  const ordered = teams.length > 0 && teams.every((t) => t.draft_slot != null);

  const steps: Step[] = isCommish
    ? [
        { label: "Fill every team", detail: `${claimed} of ${teams.length} teams have a manager. Share the invite code below.`, done: allSeated },
        { label: "Set the draft order", detail: ordered ? "Every team has a draft slot." : "Pick or shuffle each team's slot.", done: ordered, to: "/draft-order", cta: "Draft order" },
        ...(dynasty ? [{ label: "Practice your startup", detail: "Mock the startup off the live dynasty rankings.", done: false, to: mockTo, cta: "Mock draft" }] : []),
        { label: "Check league settings", detail: "Scoring, roster spots and playoffs — lock these in before the draft.", done: false, to: "/league-settings", cta: "Settings" },
        { label: "Start the draft", detail: "Choose rounds and pick timer, then start. Everyone gets pulled into the draft room.", done: draftLive },
        { label: "Week 1", detail: "Drafted players fill lineups automatically. Matchups and standings appear once games start.", done: false },
      ]
    : [
        { label: "Grab your team", detail: myTeamId ? "You have a seat." : "Pick an open team below.", done: !!myTeamId },
        { label: "Practice with a mock draft", detail: dynasty ? "Mock your startup off the live dynasty rankings." : "Try a quick mock against computer drafters.", done: false, to: mockTo, cta: "Mock draft" },
        { label: "Build your queue", detail: queueSize > 0 ? `${queueSize} players queued.` : "Queue players below — if your clock runs out, your top pick is taken for you.", done: queueSize > 0 },
        { label: "Draft day", detail: "When the commissioner starts the draft, the draft room opens here.", done: draftLive },
        { label: "Week 1", detail: "Your drafted players fill your lineup. Matchups appear once games start.", done: false },
      ];

  const current = steps.findIndex((s) => !s.done);

  return (
    <SectionCard title="Getting your league going" eyebrow="Step by step" icon={Check}>
      <ol className="space-y-2">
        {steps.map((s, i) => {
          const active = i === current;
          return (
            <li
              key={s.label}
              className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 ${active ? "border-primary/50 bg-primary/10" : "border-border bg-surface-2"}`}
            >
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${s.done ? "bg-success text-background" : active ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground"}`}>
                {s.done ? <Check className="h-3 w-3" /> : active ? i + 1 : <Circle className="h-2 w-2" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${s.done ? "text-muted-foreground line-through" : ""}`}>{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.detail}</p>
              </div>
              {s.to && !s.done && (
                <Link to={s.to} className="shrink-0 self-center rounded-md border border-border px-2.5 py-1 text-[11px] font-bold uppercase text-primary">
                  {s.cta}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </SectionCard>
  );
}
