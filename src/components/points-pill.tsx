import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Coins } from "lucide-react";

import { myPoints } from "@/lib/points.functions";

export const myPointsQuery = () =>
  queryOptions({ queryKey: ["points", "me"], queryFn: () => myPoints(), staleTime: 30_000 });

function short(n: number) {
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

/** Small balance chip in the top bar; tap to open the shop. */
export function PointsPill() {
  const { data } = useQuery(myPointsQuery());
  return (
    <Link
      to="/shop"
      aria-label="BB Points and shop"
      className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-amber-300/30 bg-surface-2 px-2 text-[11px] font-bold tabular-nums text-amber-300"
    >
      <Coins className="h-3.5 w-3.5" />
      {data ? short(data.balance) : "–"}
    </Link>
  );
}
