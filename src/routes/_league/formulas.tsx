import { createFileRoute } from "@tanstack/react-router";
import { Calculator, Gauge, LineChart, ShieldQuestion, Sigma, Swords } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { useFormulasPublished } from "@/lib/site-settings";
import { PageHeader } from "@/components/league/page-header";
import { SectionCard } from "@/components/league/section-card";

export const Route = createFileRoute("/_league/formulas")({
  head: () => ({
    meta: [
      { title: "How the Numbers Work — BB Fantasy" },
      {
        name: "description",
        content:
          "The published math behind BB Fantasy: scoring, projections, player value, position room strength, matchup grades and the trade calculator.",
      },
      { property: "og:title", content: "How the Numbers Work — BB Fantasy" },
      {
        property: "og:description",
        content: "Every formula this league runs on, written out in plain language.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FormulasPage,
});

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="num text-right text-sm font-semibold">{value}</span>
    </div>
  );
}

function FormulasPage() {
  const { ready, isSiteAdmin } = useAuth();
  const published = useFormulasPublished();

  if (!ready) return null;
  if (!isSiteAdmin && !published) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <h1 className="text-xl font-extrabold">Not published yet</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The formula breakdown is still being worked on. It will open up once it is finished.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Transparency"
        title="How the numbers work"
        description="Every score, projection, grade and value on this site comes from the math below. Nothing is hidden."
      />


      <SectionCard title="Weekly scoring" icon={Sigma}>
        <p className="text-sm text-muted-foreground">
          Points come from raw stat lines in our cached NFL feed, multiplied by your league's own
          scoring settings. Nothing is copied from another site's point total, so what you see here
          always matches the rules your league actually chose.
        </p>
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
          <Row label="Passing" value="yards, TDs, interceptions, 2pt" />
          <Row label="Rushing / receiving" value="yards, TDs, receptions, 2pt" />
          <Row label="Reception value" value="league setting + TE bonus" />
          <Row label="Turnovers" value="fumbles lost" />
          <Row label="Kicking & defense" value="league setting per event" />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Reception scoring can be set to 0, 0.5, 1, 1.25, 1.5 or 2 per catch, with an optional
          tight-end premium added on top.
        </p>
      </SectionCard>

      <SectionCard title="Projections" icon={LineChart}>
        <p className="text-sm text-muted-foreground">
          We build our own projected stat line for every player each week, then run it through{" "}
          <strong>your league's scoring</strong> — the same math that scores real games — so a
          projection in a 1.5-point-per-catch league is not the same number as in a half-point league.
        </p>
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
          <Row label="Starting point" value="typical production for the player's role" />
          <Row label="Recent usage" value="snaps, targets, carries, red-zone work, air yards" />
          <Row label="Blend" value="small sample leans on the baseline, big sample on the player" />
          <Row label="Opponent" value="what that defense gives up to the position" />
          <Row label="Game script" value="betting total and spread for the game" />
          <Row label="Conditions" value="wind, rain, cold; domes are neutral" />
          <Row label="Availability" value="injury tag, bye week, inactive" />
        </div>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>• Every projection carries a confidence level based on how much real usage we have.</li>
          <li>• If an input is missing, that step is skipped rather than guessed.</li>
          <li>• Rest-of-season value is the weekly projection carried across the weeks that remain.</li>
          <li>• Live projections blend points already scored with the share of game clock left.</li>
          <li>• A league can opt back to the cached public feed instead; ours is the default.</li>
        </ul>
      </SectionCard>

      <SectionCard title="Player value" icon={Calculator}>
        <p className="text-sm text-muted-foreground">
          A player is worth his rest-of-season projected points <em>above a replacement-level player
          at his position</em> — not his ranking number. That keeps the gap between the 3rd and 5th
          receiver small and the gap between the 10th and 21st receiver large, which is how rosters
          actually feel.
        </p>
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
          <Row label="Player value" value="rest-of-season points − replacement" />
          <Row label="Replacement level" value="first genuinely free player at the position" />
          <Row label="Depth counted" value="starters + flex + realistic bench use" />
          <Row label="Floor" value="never below zero" />
        </div>
      </SectionCard>

      <SectionCard title="Position room strength" icon={Gauge}>
        <p className="text-sm text-muted-foreground">
          Rooms are scored by the lineup they actually produce: required starters at full value, the
          flex spot awarded to the best leftover, and remaining bench bodies worth only a sliver as
          insurance. Hoarding backups cannot inflate a room, and one weak backup cannot sink one.
        </p>
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
          <Row label="Group weights" value="QB 0.8 · RB 1 · WR 1 · TE 0.6" />
          <Row label="Overall roster score" value="weighted surplus, scaled 55–100" />
        </div>
      </SectionCard>

      <SectionCard title="Matchup grades" icon={Swords}>
        <p className="text-sm text-muted-foreground">
          Grades run 1 to 10, where <strong>1 is the easiest matchup</strong> and{" "}
          <strong>10 is the hardest</strong>. They are position-specific: a defense can be brutal
          against quarterbacks and generous to tight ends in the same week.
        </p>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>• Built only from completed games, never partial ones.</li>
          <li>• Current-season form is blended with prior-season baseline.</li>
          <li>• Small samples are pulled toward league average until the data earns trust.</li>
          <li>• Each grade carries a confidence level and the evidence behind it.</li>
        </ul>
      </SectionCard>

      <SectionCard title="Trade calculator" icon={ShieldQuestion}>
        <p className="text-sm text-muted-foreground">
          Trades are judged mostly on this league's own value model, with a public market value used
          as a sanity check so a widely-known stud can't be undervalued by our projections alone.
        </p>
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
          <Row label="Blend" value="75% league value · 25% market" />
          <Row label="Horizon" value="rest of season" />
          <Row label="Lineup impact" value="measured on the real rosters involved" />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          A calculator verdict is advice, not a rule. Commissioners still review and can veto.
        </p>
      </SectionCard>
    </>
  );
}
