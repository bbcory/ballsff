import { arcadeOn } from "@/lib/rebuild/arcade";
import "./wide-watch.css";

/** Class for the watch/coach screen's outer box (new look only; wide-watch.css). */
export const wideWatch = (over: boolean) => (arcadeOn() ? `nb-watch${over ? " nb-final" : ""}` : "");
