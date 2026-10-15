import { loadPlayerValues } from "./src/lib/player-value.server";
import { DEFAULT_SCORING, DEFAULT_SLOTS } from "./src/lib/league-settings";
const DEFAULT_LEAGUE_SETTINGS = { scoring: DEFAULT_SCORING, slots: DEFAULT_SLOTS, schedule: { regular_season_weeks: 14, playoff_weeks: [15,16,17] }, teamCount: 10, projectionSource: "app" };
import { supabaseAdmin } from "./src/integrations/supabase/client.server";
const v = await loadPlayerValues(DEFAULT_LEAGUE_SETTINGS as any);
const names = ["Ja'Marr Chase","Garrett Wilson","Ashton Jeanty","Jayden Daniels","Jaxon Smith-Njigba","Puka Nacua","Amon-Ra St. Brown","Bijan Robinson"];
const { data } = await supabaseAdmin.from("nfl_players").select("id, full_name, position").in("full_name", names);
for (const p of data ?? []) { const c = v.contextRates.get(p.id); console.log(p.full_name, p.position, "rate", c?.rate, "ros", v.ros.get(p.id), "fl/ce", c?.floor, c?.ceiling, JSON.stringify(c?.factors)); }
