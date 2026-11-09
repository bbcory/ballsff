/** "You've seen them 4 times · 3-1 in person" on a team page, from your Stubs. */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Ticket } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export function InPersonRecord({ sport, code }: { sport: string; code: string }) {
  const { user, ready } = useAuth();
  const q = useQuery({
    queryKey: ["stubs", "team", sport, code, user?.id],
    enabled: ready && !!user && !!code,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const up = code.toUpperCase();
      const { data } = await supabase.from("attendance").select("home_code, away_code, home_score, away_score, status").eq("user_id", user!.id).eq("sport", sport).or(`home_code.eq.${up},away_code.eq.${up}`).limit(500);
      const rows = (data ?? []) as { home_code: string; away_code: string; home_score: number | null; away_score: number | null; status: string }[];
      let w = 0, l = 0, t = 0;
      for (const r of rows) {
        if (r.status !== "post" || r.home_score == null || r.away_score == null) continue;
        const mine = r.home_code === up ? r.home_score : r.away_score;
        const theirs = r.home_code === up ? r.away_score : r.home_score;
        if (mine > theirs) w++; else if (mine < theirs) l++; else t++;
      }
      return { games: rows.length, w, l, t };
    },
  });
  if (!q.data?.games) return null;
  const d = q.data;
  return (
    <Link to="/stubs" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
      <Ticket className="h-3.5 w-3.5" />
      You've seen them {d.games === 1 ? "once" : `${d.games} times`}{d.w + d.l + d.t ? ` · ${d.w}-${d.l}${d.t ? `-${d.t}` : ""} in person` : ""}
    </Link>
  );
}
