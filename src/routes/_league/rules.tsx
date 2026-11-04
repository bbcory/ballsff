import { createFileRoute } from "@tanstack/react-router";

import { useLeague } from "@/lib/league-hooks";
import { PageHeader } from "@/components/league/page-header";
import { DynastyGuideButton } from "@/components/league/dynasty-guide";
import { KnockoutGuideButton } from "@/components/league/knockout-guide";
import { useActiveLeague } from "@/lib/active-league";
import { RuleVotesSection } from "@/components/league/rule-votes-section";

export const Route = createFileRoute("/_league/rules")({
  head: () => ({
    meta: [
      { title: "League Rules — BB Sports" },
      {
        name: "description",
        content: "The rulebook for your private fantasy league: format, rosters, trades and draft picks.",
      },
      { property: "og:title", content: "League Rules — BB Sports" },
      { property: "og:description", content: "Format, roster, trade and draft-pick rules in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RulesPage,
});

function RulesPage() {
  const data = useLeague();
  const { activeLeague } = useActiveLeague();

  return (
    <>
      <PageHeader
        eyebrow="Rulebook"
        title="League Rules"
        description="The commissioner keeps this up to date. If it isn't written here, it isn't a rule."
      />
      {activeLeague?.isDynasty && <div className="mb-3"><DynastyGuideButton /></div>}
      {activeLeague?.isKnockout && <div className="mb-3"><KnockoutGuideButton /></div>}
      <RuleVotesSection leagueId={activeLeague?.id ?? null} />

      {data.rules.length === 0 ? (
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">
          No rules posted yet.
        </p>
      ) : (
        <div className="grid gap-3">
          {data.rules.map((rule, index) => (
            <article key={rule.id} className="panel p-5">
              <div className="flex items-baseline gap-3">
                <span className="num text-xs font-semibold text-primary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="text-lg font-bold">{rule.title}</h2>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {rule.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
