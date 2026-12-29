/**
 * Career, the new story — whoever speaks is live: one small stage for a scene, laid over his still picture in the same frame, everybody else stays a picture.
 * It comes when all the pictures are there, one person at a time, and goes with the scene. A phone that can't keep up, or that would rather have less moving,
 * keeps the pictures: nothing waits for this, and nothing is missing without it.
 */
import { showOf } from "@/lib/career/tale/feel";
import { useCallback, useEffect, useRef, useState } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { movesFor, saying } from "@/lib/career/tale/moves";
import type { PlayerView, ViewOf } from "../player3d-view";
import type { modelOf, Near } from "./people";

type Person = ReturnType<typeof modelOf>;
export interface LiveLine {
  /** Who says it: somebody's id, "me", or nobody who is in the picture. */
  id: string | null;
  t: string;
  mood: string | undefined;
  /** The narrator's lines move no face. */
  who?: string | undefined;
  /** Changes with every line. */
  key: string;
}
/** Dots across: his picture is square. */
const SIZE = 840, CLOSE = 1000;
/** This phone was too slow for it once: not tried again while the app is open. */
let slow = false;
/** So many pictures are timed, after the first few; the middle one may take this long (ms). */
const [TIMED, LONGEST] = [45, 30];
/** The first person may take this long to be made (ms): longer, and the taps would wait for the others. */
const MADE = 900;

export function useLive({ list, pics, line, order, turns: facing = {}, near = "body" }: { list: Person[]; pics: Record<string, string | null>; line: LiveLine | null; order: string[]; /** How far each is turned to who he talks with. */ turns?: Record<string, number>; near?: Near }) {
  const root = useRef<HTMLDivElement | null>(null);
  const stage = useRef<{ view: PlayerView; canvas: HTMLCanvasElement; here: Set<string>; on: string | null } | null>(null);
  const [there, setThere] = useState(0);
  const all = list.every((x) => typeof pics[x.id] === "string");
  const who = list.map((x) => x.id).join("|");

  // The stage, once every picture is there: whoever speaks first is made first.
  useEffect(() => {
    if (!all || slow || !arcadeOn() || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    const drop = () => {
      const s = stage.current;
      stage.current = null;
      if (!s) return;
      root.current?.querySelectorAll("[data-on]").forEach((e) => e.removeAttribute("data-on"));
      s.canvas.remove();
      s.view.dispose();
    };
    void (async () => {
      const [{ PlayerView: View, lookPatch }, { want }] = await Promise.all([import("../player3d-view"), import("@/components/rebuild/athlete/packs")]);
      if (!(await want("nba-talk")) || gone) return;
      const view = new View(near === "bust" ? CLOSE : SIZE, true);
      const canvas = view.canvas;
      stage.current = { view, canvas, here: new Set(), on: null };
      const turns = [...new Set([...order, ...list.map((x) => x.id)])].map((id) => list.find((x) => x.id === id)).filter((x) => !!x);
      for (const x of turns) {
        // (Between two people a moment for the page.)
        await new Promise((ok) => setTimeout(ok, 30));
        if (gone) return;
        const p = x.model, gear = p.gear["home"] ?? {};
        const v: ViewOf = { id: p.id, last: p.last, num: p.num, ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), colors: x.colors, sport: p.sport, wear: gear };
        const began = performance.now();
        const made = await view.bring(x.id, v, (turns.indexOf(x) * 0.37) % 1);
        if (gone) return;
        if (x === turns[0] && performance.now() - began > MADE) return (slow = true), drop();
        if (!made) continue;
        stage.current?.here.add(x.id);
        setThere((n) => n + 1);
      }
    })().catch(drop);
    return () => {
      gone = true;
      drop();
    };
    // (Who is in it doesn't change while a scene is open.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, who]);

  // Every line: he who says it is the live one, stands as he feels, and does what goes with the words.
  useEffect(() => {
    const s = stage.current, el = root.current;
    if (!s || !el) return;
    // (Nobody in the picture speaks: whoever spoke last stays, and is quiet.)
    const id = line?.id && s.here.has(line.id) ? line.id : null;
    const talk = s.view.turnOf(id ?? s.on ?? "", facing[id ?? s.on ?? ""], near);
    if (!id) {
      // (Somebody else is talking: whoever is still live here listens to it.)
      if (talk) s.view.feel(showOf(line, false), false);
      return void talk?.speaks(false);
    }
    if (talk) s.view.feel(showOf(line, true));
    const at = [...el.querySelectorAll<HTMLElement>("[data-live]")].find((e) => e.dataset["live"] === id);
    if (!at || !talk) return;
    if (s.on !== id || s.canvas.parentElement !== at) {
      el.querySelectorAll("[data-on]").forEach((e) => e.removeAttribute("data-on"));
      at.append(s.canvas);
      at.dataset["on"] = "1";
      if (!s.on) {
        const times: number[] = [];
        s.view.run((ms) => {
          if (times.length > TIMED + 10 || times.push(ms) !== TIMED + 10) return;
          const mid = times.slice(10).sort((a, b) => a - b)[Math.floor(TIMED / 2)]!;
          if (mid <= LONGEST) return;
          // (Too slow here: back to the pictures, for good.)
          slow = true;
          stage.current = null;
          el.querySelectorAll("[data-on]").forEach((e) => e.removeAttribute("data-on"));
          s.canvas.remove();
          s.view.dispose();
        });
      }
      s.on = id;
    }
    const { stands, does } = movesFor(line!.t, line!.mood, list.find((x) => x.id === id)?.model.sport === "nfl");
    talk.does(stands);
    talk.speaks(true);
    const timers = [window.setTimeout(() => talk.speaks(false), saying(line!.t) * 1000)];
    if (does) timers.push(window.setTimeout(() => talk.does(does), 250));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line?.key, line?.id, there]);

  return useCallback((e: HTMLDivElement | null) => void (root.current = e), []);
}
