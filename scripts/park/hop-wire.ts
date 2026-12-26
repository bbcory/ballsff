// Stands in for the real line (src/lib/park/net/supabase-wire.ts) on the test pages: the app's own screens ask for
// that one by name, and here they get the browser's own instead. Nothing leaves this PC.
import { localWire } from "@/lib/park/net/local-wire";
export const REJOIN_AFTER = 3000;
export const supabaseWire = () => localWire({ ms: 75, lost: 0.05 });
