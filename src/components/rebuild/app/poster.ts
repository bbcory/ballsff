/**
 * The menus' Poster look (the arcade switch), the same as career home: team color bursting behind, cream paper cards with an
 * ink edge, one gold button. A screen that wears it calls usePoster(); the styles are all in poster.css and only match while
 * <html> carries data-poster, so with the switch off nothing changes at all.
 *
 * Shared pieces other screens build on (all plain classes, no new markup needed):
 *   header .rx-head · bottom bar .rx-nav · team card .rx-card / .rx-save · buttons .rx-cta .rb-cta (gold), .rx-alt .rb-ghost (white)
 *   tabs .rb-tabs · section title .rb-sec-h · paper card .rb-board .rx-panel .rx-choice · list rows .rb-list .rx-rows
 *   .ps-paper on anything else that should be paper (its text colors turn to ink inside).
 */
import { useEffect } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./poster.css";
import "./poster-franchise.css";

let worn = 0;
export function usePoster(): void {
  useEffect(() => {
    if (!arcadeOn()) return;
    worn++;
    document.documentElement.dataset["poster"] = "1";
    return () => {
      if (--worn === 0) delete document.documentElement.dataset["poster"];
    };
  }, []);
}
