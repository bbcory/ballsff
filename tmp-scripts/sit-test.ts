import { buildSituation } from "../src/lib/live-situation.server";
import { supabaseAdmin } from "../src/integrations/supabase/client.server";

const sports = ["mlb", "nfl", "ncaaf", "nba", "nhl"] as const;
for (const sport of sports) {
  const { data } = await supabaseAdmin
    .from("sport_games")
    .select("external_id, status, start_time, home_code, away_code, feed_id")
    .eq("sport", sport)
    .order("start_time", { ascending: false })
    .limit(40);
  const rows = data ?? [];
  const live = rows.find((r) => r.status === "in");
  const post = rows.find((r) => r.status === "post");
  for (const [kind, row] of [["in", live], ["post", post]] as const) {
    if (!row) { console.log(`${sport} ${kind}: no game in db`); continue; }
    const t0 = Date.now();
    const card = await buildSituation(sport, row.external_id, kind);
    const ms = Date.now() - t0;
    console.log(`\n== ${sport} ${kind} ${row.away_code}@${row.home_code} id=${row.external_id} feed=${row.feed_id} ${ms}ms`);
    console.log(card ? JSON.stringify(card).slice(0, 900) : "NULL");
  }
}
