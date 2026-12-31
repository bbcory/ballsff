import { arcadeOn } from "@/lib/rebuild/arcade";
import "./narrow-tables.css";

/** Class for the box around a column table (new look only; narrow-tables.css). */
export const narrowTable = (t: "stats" | "standings" | "box") => (arcadeOn() ? `nb-narrow-${t}` : "");
