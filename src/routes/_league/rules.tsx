import { createFileRoute } from "@tanstack/react-router";

import { useLeague } from "@/lib/league-hooks";
import { PageHeader } from "@/components/league/page-header";

export const Route = createFileRoute("/_league/rules")({
  head: () => ({
    meta: [
      { title: "League Rules — Balls League" },
      {
        name: "description",
        content: "The official rulebook for our private fantasy football league: format, fees, trades and draft picks.",
      },
      { property: "og:title", content: "League Rules — Balls League" },
      { property: "og:description", content: "Format, entry fee, trade rules and draft pick rules in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RulesPage,
});

function RulesPage() {
  const data = useLeague();

  return (
    <>
      <PageHeader
        eyebrow="Rulebook"
        title="League Rules"
        description="The commissioner keeps this up to date. If it isn't written here, it isn't a rule."
      />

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
