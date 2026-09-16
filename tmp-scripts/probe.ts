import { supabaseAdmin } from "../src/integrations/supabase/client.server";
const r = await supabaseAdmin.from("sport_games").select("sport,status,external_id").limit(5);
console.log(JSON.stringify(r.error), r.data?.length, JSON.stringify(r.data?.[0]));
