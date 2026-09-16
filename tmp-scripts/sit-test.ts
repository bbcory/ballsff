import { buildSituation } from "../src/lib/live-situation.server";
import { supabaseAdmin } from "../src/integrations/supabase/client.server";

const sports = ["mlb", "nfl", "ncaaf", "nba", "nhl"] as const;
for (const sport of sports) {
  for (const kind of ["in", "post"] as const) {
    const { data } = await supabaseAdmin
      .from("sport_games")
      .select("external_id,status,start_time,home_code,away_code,feed_id")
      .eq("sport", sport)
      .eq("status", kind)
      .order("start_time", { ascending: false })
      .limit(1);
    const row = data?.[0];
    if (!row) { console.log(`\n== ${sport} ${kind}: none in db`); continue; }
    const t0 = Date.now();
    const card = await buildSituation(sport, row.external_id, kind);
    console.log(`\n== ${sport} ${kind} ${row.away_code}@${row.home_code} id=${row.external_id} feed=${row.feed_id} ${Date.now()-t0}ms`);
    console.log(card ? JSON.stringify(card).slice(0, 700) : "NULL");
  }
}
