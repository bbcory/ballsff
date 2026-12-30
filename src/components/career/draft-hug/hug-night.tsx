/**
 * Draft night: the hug, over the draft screen, before he goes up. Built while the last names before his are read, played when his is, gone after
 * five seconds or one tap. Arcade look only. If the two can't be had in time, the night goes on without it.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf } from "@/components/park/clothes/wear";
import type { CareerSave } from "@/lib/career/contract";
import { clean } from "../bits";
import { modelOf, someone, type Colors } from "../tale/people";
import { ENDS, HOLDS, pose, ready, view as look, type Person } from "./hug";
import "./hug-night.css";

/** What he wears to the table: not a uniform. */
const SUIT = gearOfOutfit({ top: "ltee", topA: "#f6efdf", topB: "#ff6b4a", topP: "plain", low: "longs", lowA: "#23262f", lowB: "#23262f", shoes: "runner", shoe: "#23262f", shoeB: "#f6efdf", sole: "#f4f4f0", hat: "none", hatA: "#23262f", hatB: "#ffffff" });
const FILL = 2.8;
const FILL_ROOM = 1.7;
/** So long the draft waits for the two of them once his name is up (ms). */
const PATIENCE = 4000;

export function HugNight({ save, colors, go, line, onPlay, onDone }: { save: CareerSave; colors: Colors; /** His name has been read. */ go: boolean; line: { team: string; name: string }; /** The two are on the screen: the draft behind them steps back. */ onPlay: () => void; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [built, setBuilt] = useState<{ play: () => () => void } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let gone = false;
    let drop: (() => void) | undefined;
    void (async () => {
      const [{ PlayerView, lookPatch }, { want }] = await Promise.all([import("../player3d-view"), import("@/components/rebuild/athlete/packs")]);
      if (gone || !(await want("nba-talk"))) throw new Error("no moves");
      const parent = modelOf(someone(save, "parent", save.story.cast.parent ?? "Mom"), save.player, colors, true);
      const view = new PlayerView(8, true);
      drop = () => view.dispose();
      // (Street clothes are the basketball body's, in either sport: nobody sits at the table in pads.)
      const two = [
        { ...save.player, sport: "nba" as const, gear: { home: SUIT } },
        { ...parent.model, sport: "nba" as const },
      ];
      for (const [i, p] of two.entries()) {
        const gear = p.gear["home"] ?? {};
        if (gear["clTop"]) await Promise.all([loadPrints().catch(() => undefined), loadStreet(0, piecesOf({ top: gear["clTop"], low: gear["clLow"], chain: gear["clChain"], shoes: gear["clShoes"], bag: gear["clBag"] } as Parameters<typeof piecesOf>[0])).catch(() => undefined)]);
        if (gone || !(await view.bring(String(i), { id: p.id, last: p.last, num: p.num, ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), colors, sport: "nba", wear: gear }, i * 0.37))) throw new Error("not made");
      }
      const lent = view.lend("0", "1");
      if (gone || !lent) throw new Error("not made");
      const [him, them] = lent.people.map((p): Person => ({ at: p.root.parent!, ath: p.ath, face: p.face, H: p.H })) as [Person, Person];
      // Given back small: the surface is kept for whoever comes next, size and all, and a whole screen's worth of it stayed for good.
      drop = () => (lent.r.setSize(8, 8, false), view.dispose());
      for (const p of lent.people) p.root.visible = true;
      ready(him);
      ready(them);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
      // Alone and close his face came out a shade darker than in the hug: the stage's front lamp (the one out toward us)
      // and the light of the room round him are turned up for that shot.
      const front = lent.scene.children.find((o): o is THREE.DirectionalLight => (o as THREE.DirectionalLight).isDirectionalLight && o.position.z > 0);
      const own = front?.intensity ?? 0, room = lent.scene.environmentIntensity;
      const { r } = lent;
      const size = () => {
        const el = box.current!;
        r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        r.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight, false);
      };
      // Drawn once unseen, one of them at a time, while the names before his are still read: shapes, cloth, faces and the shadow's paint go to the
      // graphics now, and not in the first picture of the hug.
      const turn = () => new Promise<void>((ok) => window.setTimeout(ok, 0));
      for (const p of lent.people) p.root.visible = false;
      for (const p of lent.people) {
        await turn();
        if (gone) return;
        p.root.visible = true;
        size();
        pose(him, them, 0, 1 / 60);
        look(him, them, 0, (box.current!.clientWidth || window.innerWidth) / Math.max(1, box.current!.clientHeight || window.innerHeight), cam);
        r.render(lent.scene, cam);
      }
      const play = () => {
        const canvas = view.canvas, el = box.current!;
        el.append(canvas);
        size();
        const watch = new ResizeObserver(size);
        watch.observe(el);
        let raf = 0, start = 0, was = 0;
        const frame = (now: number) => {
          // (The clock the page can be filmed by.)
          now = performance.now();
          start ||= now;
          const t = (now - start) / 1000, dt = was ? Math.min(0.05, (now - was) / 1000) : 1 / 60;
          was = now;
          if (t >= ENDS) return done.current();
          raf = requestAnimationFrame(frame);
          pose(him, them, t, dt);
          if (front) front.intensity = t < HOLDS ? own * FILL : own;
          lent.scene.environmentIntensity = t < HOLDS ? room * FILL_ROOM : room;
          look(him, them, t, el.clientWidth / Math.max(1, el.clientHeight), cam);
          r.render(lent.scene, cam);
          if (root.current) root.current.dataset["beat"] = t < 0.4 ? "wait" : t > ENDS - 0.35 ? "out" : "in";
        };
        raf = requestAnimationFrame(frame);
        return () => (cancelAnimationFrame(raf), watch.disconnect(), canvas.remove());
      };
      setBuilt({ play });
    })().catch(() => {
      drop?.();
      drop = undefined;
      if (!gone) done.current();
    });
    return () => {
      gone = true;
      drop?.();
    };
    // (One night, one pair.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!go) return;
    if (built) return onPlay(), built.play();
    const t = window.setTimeout(() => done.current(), PATIENCE);
    return () => window.clearTimeout(t);
  }, [go, built]);

  return createPortal(
    <div ref={root} className="rebuild gmd cr-hug" data-go={go && built ? "1" : undefined} data-beat="wait" style={{ "--cr-a": clean(colors.c) } as React.CSSProperties} onClick={onDone} data-no-pull data-no-swipe-back>
      <div ref={box} className="cr-hug-box" aria-hidden />
      {go && built && (
        <>
          <p className="cr-hug-line" role="status">
            <small>{line.team} select</small>
            <b>{line.name}</b>
          </p>
          <button type="button" className="cr-hug-skip" onClick={onDone}>
            Skip
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}
