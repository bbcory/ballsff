import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useLab } from "@/components/lab/lab-context";
import { Chip, Empty, Loading, PlayerLine, ToolPage } from "@/components/lab/lab-ui";

export const Route = createFileRoute("/lab/kickers")({
  head: () => ({ meta: [
    { title: "Kicker Streams — Lab | BB Sports" },
    { name: "description", content: "Compare current-week kicker projections, league availability and playoff opponents in the shared Lab streaming workspace." },
    { property: "og:title", content: "Kicker Streams — BB Sports" },
    { property: "og:description", content: "Weekly kicker options and their weeks 15–17 playoff schedules." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: KickersPage,
});

function KickersPage() {
  const { pool, poolLoading, rostered, roster, league } = useLab();
  const [available, setAvailable] = useState(false);
  if (!pool || poolLoading) return <Loading />;
  const mine = new Set(roster.map((p) => p.id));
  const list = pool.players.filter((p) => p.pos === "K" && p.opp && (!available || !rostered.has(p.id))).sort((a, b) => b.week - a.week || a.id.localeCompare(b.id));
  return <ToolPage title="Kicker streams" blurb={`Week ${pool.week} projections · Selected scoring`} chips={league ? <Chip active={available} onClick={() => setAvailable(!available)}>Available</Chip> : undefined}>
    <div className="divide-y divide-border border-y border-border">{list.map((p, i) => <div key={p.id} className="py-2"><PlayerLine p={p} sub={`${i + 1}. ${p.team} · vs ${p.opp}${mine.has(p.id) ? " · Yours" : ""}`} right={<span className="font-mono text-base text-lab">{p.week}</span>} /><div className="ml-11 mt-1 flex flex-wrap gap-2 text-[10px] text-muted-foreground">{p.playoff.map((c) => <span key={c.week}>W{c.week} {c.opp ? `${c.home ? "vs" : "@"} ${c.opp} · ${c.proj} pts` : "BYE"}</span>)}</div></div>)}</div>
    {!list.length && <Empty>No kickers match this selection.</Empty>}
    <Link to="/lab/playoffs" className="mt-3 block text-xs font-semibold text-lab">Open weekly playoff stream plan →</Link>
  </ToolPage>;
}