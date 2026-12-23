/** BB Points, Board: who earned the most this week, and who's highest. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserAvatar } from "@/components/league/identity";
import { Pills } from "@/components/rebuild/app/stage";
import { getPointsBoard } from "@/lib/points.functions";
import { LevelBadge } from "./level-badge";

const fmt = (n: number) => n.toLocaleString("en-US");
type Board = NonNullable<Awaited<ReturnType<typeof getPointsBoard>>>;
type Row = Board["week"]["rows"][number];

export function BoardTab() {
  const [by, setBy] = useState<"week" | "level">("week");
  const q = useQuery({ queryKey: ["points", "board"], queryFn: () => getPointsBoard(), staleTime: 60_000 });
  const b = q.data?.[by];
  return (
    <>
      <div className="mt-3">
        <Pills label="Board" big value={by} options={[{ v: "week", label: "This week" }, { v: "level", label: "Highest level" }]} onPick={setBy} />
      </div>
      {q.isLoading ? (
        <div className="mt-4 h-72 animate-pulse rounded-2xl bg-surface" />
      ) : !b ? (
        <p className="rx-note mt-4">{q.isError ? "Couldn't load the board. Pull down to try again." : "The board isn't switched on yet. It starts with the app's next update."}</p>
      ) : b.rows.length === 0 ? (
        <p className="mt-6 px-1 text-[15px] text-muted-foreground">Nobody has earned anything yet this week. First one in goes on top.</p>
      ) : (
        <>
          <Podium rows={b.rows.slice(0, 3)} by={by} />
          {(b.rows.length > 3 || b.you) && (
            <ol className="rx-panel rx-rows mt-4">
              {b.rows.slice(3).map((r) => (
                <Line key={r.place} r={r} by={by} />
              ))}
              {b.you && <Line r={b.you} by={by} />}
            </ol>
          )}
        </>
      )}
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted-foreground">
        {by === "week" ? "Points earned by playing since Tuesday. Level rewards and gifts don't count." : "By points earned, so two people on one level are in the right order."} Set who sees your stats to friends or nobody in Settings to stay off it.
      </p>
    </>
  );
}
function Podium({ rows, by }: { rows: Row[]; by: "week" | "level" }) {
  // Second, first, third, the way they'd stand.
  const order = [rows[1], rows[0], rows[2]];
  return (
    <ol className="mt-6 grid grid-cols-3 items-end gap-2 text-center">
      {order.map((r, i) =>
        r ? (
          <li key={r.place} className={`flex min-w-0 flex-col items-center ${i === 1 ? "" : "pt-6"}`} style={{ order: i }}>
            <span className="relative">
              <UserAvatar name={r.name} path={r.avatar} size={i === 1 ? 92 : 70} className={i === 1 ? "ring-[3px] ring-primary" : "ring-2 ring-surface-3"} />
              <span className="absolute -bottom-3 -right-3">
                <LevelBadge level={r.level} px={i === 1 ? 50 : 42} />
              </span>
            </span>
            <span className={`mt-4 w-full truncate text-[14px] font-semibold ${r.you ? "text-primary" : ""}`}>{r.you ? "You" : r.name}</span>
            <span className="font-display text-2xl leading-none tabular-nums">{by === "week" ? fmt(r.week) : `Level ${r.level}`}</span>
            <span className={`rx-panel mt-2.5 flex w-full items-start justify-center rounded-b-none pt-2 font-display text-3xl leading-none ${i === 1 ? "h-20 text-primary" : i === 0 ? "h-14" : "h-10"}`}>{r.place}</span>
          </li>
        ) : (
          <li key={`x${i}`} style={{ order: i }} />
        ),
      )}
    </ol>
  );
}
function Line({ r, by }: { r: Row; by: "week" | "level" }) {
  return (
    <li className={`flex h-16 items-center gap-3 px-3.5 ${r.you ? "bg-primary/10" : ""}`}>
      <span className="w-7 text-right font-display text-xl leading-none tabular-nums text-muted-foreground">{r.place}</span>
      <UserAvatar name={r.name} path={r.avatar} size={36} />
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{r.you ? "You" : r.name}</span>
      {by === "week" && <span className="font-display text-xl leading-none tabular-nums">{fmt(r.week)}</span>}
      <LevelBadge level={r.level} px={44} className="-mr-1" />
    </li>
  );
}
