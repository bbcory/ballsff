import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { useLab } from "@/components/lab/lab-context";
import { Card, Loading, PlayerLine, PlayerPicker, ToolPage } from "@/components/lab/lab-ui";
import { QbSplitsPanel } from "@/components/qb-splits/qb-splits-panel";
import type { LabPlayer } from "@/lib/lab";

const POSITIONS = ["WR", "TE", "RB", "QB"];

export const Route = createFileRoute("/lab/qb-splits")({
  validateSearch: (s: Record<string, unknown>): { player?: string | undefined } => ({
    player: typeof s["player"] === "string" && s["player"].length <= 64 ? s["player"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "QB splits — Lab | BB Sports" },
      { name: "description", content: "How every receiver and back produced with each quarterback, and what to expect if the backup starts." },
      { property: "og:title", content: "QB splits — Lab" },
      { property: "og:description", content: "Player stats with each quarterback, plus an outlook for a QB he's never played with." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QbSplitsPage,
});

function QbSplitsPage() {
  const { pool, poolLoading, byId, teamRoster, scoring, leagueKey } = useLab();
  const { player } = Route.useSearch();
  const navigate = useNavigate();
  const pick = (p: LabPlayer | null) => void navigate({ to: "/lab/qb-splits", search: { player: p?.id } });
  const p = player ? byId.get(player) ?? null : null;
  const leagueId = leagueKey?.startsWith("app:") ? leagueKey.slice(4) : null;
  const quick = useMemo(() => {
    const mine = teamRoster.filter((x) => POSITIONS.slice(0, 3).includes(x.pos));
    if (mine.length) return { label: "Your team", list: mine.slice(0, 12) };
    const top = (pool?.players ?? []).filter((x) => POSITIONS.slice(0, 3).includes(x.pos)).sort((a, b) => b.value - a.value);
    return { label: "Top players", list: top.slice(0, 12) };
  }, [pool, teamRoster]);

  return (
    <ToolPage
      title="QB splits"
      blurb="Pick a receiver, tight end or back to see his numbers with every quarterback he's played with over the last five seasons. Tap his team's backup to see what happens if the starter goes down — and if they've never played together, you get an outlook built from both QBs' real starts."
    >
      {player && !p && poolLoading ? (
        <Loading />
      ) : p || player ? (
        <>
          <Card>
            {p ? <PlayerLine p={p} /> : null}
            <PlayerPicker label="Change player" positions={POSITIONS} onPick={pick} />
          </Card>
          {p && p.pos !== "QB" ? (
            <Link to="/lab/compare" search={{ ids: p.id, mode: "qb" }} className="share-hide mb-3 flex min-h-11 items-center justify-center rounded-xl border border-lab/40 bg-lab/10 text-[12px] font-semibold text-lab">
              Compare him with teammates by QB
            </Link>
          ) : null}
          <QbSplitsPanel key={player} playerId={player!} leagueId={leagueId} scoring={leagueId ? null : scoring} inLab />
        </>
      ) : (
        <>
          <PlayerPicker label="Pick a player" positions={POSITIONS} onPick={pick} />
          {poolLoading ? (
            <Loading />
          ) : (
            quick.list.length > 0 && (
              <Card title={quick.label} className="mt-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {quick.list.map((x) => (
                    <button key={x.id} type="button" onClick={() => pick(x)} className="flex min-h-11 items-center gap-2 rounded-lg bg-surface-2 px-2 text-left">
                      {x.headshot ? <img decoding="async" src={x.headshot} alt="" loading="lazy" className="h-7 w-7 shrink-0 rounded-full object-cover" /> : null}
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold">{x.name}</span>
                        <span className="block text-[10px] text-muted-foreground">{x.pos} · {x.team || "FA"}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            )
          )}
        </>
      )}
    </ToolPage>
  );
}
