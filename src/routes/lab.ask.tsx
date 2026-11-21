import { createFileRoute, Navigate } from "@tanstack/react-router";

import { useBallerOn } from "@/components/baller/use-baller-on";

import { AskAnswer, AskBox } from "@/components/lab/ask-box";
import { useLab } from "@/components/lab/lab-context";
import { Loading, PageTitle } from "@/components/lab/lab-ui";

export const Route = createFileRoute("/lab/ask")({
  validateSearch: (s: Record<string, unknown>) => ({ q: typeof s["q"] === "string" ? s["q"].slice(0, 200) : undefined }),
  head: () => ({
    meta: [
      { title: "Ask the Lab — Quick fantasy answers | BB Sports" },
      { name: "description", content: "Ask who to start, whether a trade is fair, or who to pick up and get an instant answer." },
      { property: "og:title", content: "Ask the Lab" },
      { property: "og:description", content: "Instant answers for start/sit, trades and pickups." },
    ],
  }),
  component: AskPage,
});

function AskPage() {
  const { q } = Route.useSearch();
  const { poolLoading } = useLab();
  // Big Baller replaced "Ask the Lab" (Nov 2026). This screen only answers while he's switched off.
  if (useBallerOn()) return <Navigate to="/baller" search={q ? { q, go: "1" } : {}} replace />;
  return (
    <div>
      <PageTitle title="Ask the Lab" sub="Start/sit, trades, pickups, drops, values and playoff schedules — answered from our numbers." />
      <AskBox key={q ?? ""} initial={q ?? ""} />
      {q && (poolLoading ? <Loading /> : <div className="mt-3"><AskAnswer question={q} /></div>)}
    </div>
  );
}
