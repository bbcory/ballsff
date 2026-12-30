/**
 * Jump In — at the line of scrimmage. The field is clear except for one bar along the bottom: the play you called,
 * the four things you can change before the snap (Audible, Hot route, Motion, Protection), Flip, and SNAP. Each one
 * opens a small tray above the bar. Every change goes through the down itself (sim.audible / sendMotion / coverage),
 * so nothing is rebuilt: the camera stays put, the players just move, and online the other phone gets the same thing.
 */
import { DEF_FORMS } from "@/lib/rebuild/formations";
import { ArrowLeftRight, ArrowRightLeft, BookOpen, Route as RouteIcon, Shield, Shuffle, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { keyOn, KEY_TEXT, type Pick } from "@/lib/rebuild/play/ai";
import { ALL_LOOKS, callCode, callFor, flipPlay, formOf, hotFor, motionsFor, PROTECTS, routesOf, SLOTS, type Call, type DefLook, type Play, type Protect, type Slot } from "@/lib/rebuild/play/design";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { LOOK_NOTE, LOOK_SHORT } from "./call-sheet";
import { defJob, lastOf } from "./calls";
import { LookArt, PlayArt, RouteGlyph } from "./play-art";
import { small } from "@/components/rebuild/gameday/small";
import { arcadeOn } from "@/lib/rebuild/arcade";

/** What can be changed at the line. */
export type LineTool = "audible" | "flip" | "motion" | "hot" | "protect";
export type Tray = "audible" | "hot" | "motion" | "protect" | null;

function BarButton({ icon, label, why, on, disabled, dot, onClick }: { icon: ReactNode; label: string; /** New look: what it does, in two words. */ why: string; on?: boolean; disabled?: boolean | undefined; dot?: boolean; onClick: () => void }) {
  const [arcade] = useState(arcadeOn);
  return (
    <button type="button" className="jp-tool" data-on={on || undefined} disabled={disabled} onClick={onClick}>
      {icon}
      <span>{label}</span>
      {arcade && <span className={`${small("text-[9px]")} font-semibold normal-case leading-none opacity-70`}>{why}</span>}
      {dot && <i />}
    </button>
  );
}

export function LineBar({
  sim,
  checks,
  history,
  tray,
  setTray,
  picked,
  setPicked,
  onChange,
  onBook,
  onSnap,
  clock,
  tools,
}: {
  sim: PlaySim;
  /** Four plays to check to, for the look in front of you. */
  checks: Pick[];
  history: readonly string[];
  tray: Tray;
  setTray: (t: Tray) => void;
  /** The player whose route is being changed (tapped on the field or picked here). */
  picked: Slot | null;
  setPicked: (s: Slot | null) => void;
  /** Something changed at the line: draw it. */
  onChange: () => void;
  /** Open the whole playbook. Left out (career), there is no book to open. */
  onBook?: (() => void) | undefined;
  onSnap: () => void;
  /** Seconds left to snap it (online). */
  clock?: number | undefined;
  /** Career: only these buttons are his to use (a coach's trust opens them). Left out, all of them. */
  tools?: readonly LineTool[] | undefined;
}) {
  const can = (t: LineTool) => !tools || tools.includes(t);
  const call = sim.call;
  const { play } = call;
  const run = play.kind === "run";
  const key = keyOn(history, play);
  const routes = routesOf(call);
  const put = (next: Partial<Call>) => {
    sim.audible(callCode({ ...call, ...next }));
    onChange();
  };
  const check = (p: Play) => {
    sim.audible(callCode(callFor(p)));
    setTray(null);
    onChange();
  };
  const motions = motionsFor(play).filter((m) => m.motion);
  const moving = sim.phase === "motion";
  const slot = picked ?? play.read ?? "WR1";
  const man = sim.skill.find((e) => e.role === slot);
  const nameOf = (s: Slot) => lastOf(sim.skill.find((e) => e.role === s)?.p.n ?? s);
  const toggle = (t: Exclude<Tray, null>) => {
    setTray(tray === t ? null : t);
    if (t === "hot" && !picked) setPicked(play.read ?? "WR1");
  };
  const hotOn = Object.keys(call.hot).length > 0;
  return (
    <div className="jp-line-ui">
      {tray === "audible" && (
        <div className="jp-tray">
          <div className="jp-checks">
            {checks.map((c) => (
              <button key={c.play.id} type="button" className="jp-card" data-why onClick={() => check(c.play)}>
                <span className="jp-card-art">
                  <PlayArt play={c.play} className="h-full w-full" />
                </span>
                <span className="jp-card-name">{c.play.name}</span>
                <span className="jp-card-why">{c.why}</span>
              </button>
            ))}
            {onBook && (
              <button type="button" className="jp-book" onClick={onBook}>
                <BookOpen className="h-5 w-5" />
                Whole playbook
              </button>
            )}
          </div>
        </div>
      )}
      {tray === "hot" && !run && (
        <div className="jp-tray">
          <div className="jp-hotmen">
            {SLOTS.map((s) => {
              const r = routes[s];
              return (
                <button key={s} type="button" aria-pressed={slot === s} data-hot={call.hot[s] ? true : undefined} onClick={() => setPicked(s)}>
                  <b>{nameOf(s)}</b>
                  <span>{r?.name ?? "Block"}</span>
                </button>
              );
            })}
          </div>
          <div className="jp-hotgrid" data-n={hotFor(slot).length}>
            {hotFor(slot).map((h) => {
              const on = call.hot[slot] ? call.hot[slot] === h.id : (routes[slot]?.name ?? "Block") === h.name;
              return (
                <button key={h.id} type="button" aria-pressed={on} onClick={() => put({ hot: { ...call.hot, [slot]: h.id } })}>
                  <RouteGlyph route={h.route} left={(man?.x ?? 0) < 20} className="h-6 w-6" />
                  {h.name}
                </button>
              );
            })}
          </div>
          {hotOn && (
            <button type="button" className="jp-undo" onClick={() => put({ hot: {} })}>
              Put every route back
            </button>
          )}
        </div>
      )}
      {tray === "motion" && (
        <div className="jp-tray">
          <p className="jp-hint">Send a man across before the snap. If a defender runs with him it&apos;s man coverage. If nobody does it&apos;s zone.</p>
          <div className="jp-row">
            {motions.map((m) => (
              <button
                key={m.id}
                type="button"
                className="jp-opt"
                disabled={moving}
                onClick={() => {
                  sim.sendMotion(m.id);
                  setTray(null);
                  onChange();
                }}
              >
                <b>{nameOf(m.motion?.slot as Slot)}</b>
                <span>{m.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {tray === "protect" && !run && (
        <div className="jp-tray">
          <div className="jp-row">
            {PROTECTS.map((p) => (
              <button key={p.id} type="button" className="jp-opt" aria-pressed={call.protect === p.id} onClick={() => put({ protect: p.id as Protect, hot: Object.fromEntries(Object.entries(call.hot).filter(([s]) => !(s === "RB" || (s === "TE" && p.id === "max")))) })}>
                <b>{p.name}</b>
                <span>{p.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="jp-bar">
        <button type="button" className="jp-now" onClick={onBook ?? (() => can("audible") && toggle("audible"))} aria-label={`${play.name}. Change the play`}>
          <span className="jp-now-name">{play.name}</span>
          <span className="jp-now-sub" data-k={key || undefined}>
            {key ? KEY_TEXT[key] : `${formOf(play).name}${play.flip ? ", flipped" : ""}`}
          </span>
        </button>
        {can("audible") && <BarButton icon={<Shuffle className="h-5 w-5" />} label="Audible" why="new play" on={tray === "audible"} onClick={() => toggle("audible")} />}
        {can("hot") && <BarButton icon={<RouteIcon className="h-5 w-5" />} label="Hot route" why="one man" on={tray === "hot"} dot={hotOn} disabled={run} onClick={() => toggle("hot")} />}
        {can("motion") && <BarButton icon={<ArrowRightLeft className="h-5 w-5" />} label="Motion" why="send one" on={tray === "motion" || moving} dot={!!sim.tell} disabled={!motions.length} onClick={() => toggle("motion")} />}
        {can("protect") && <BarButton icon={<Shield className="h-5 w-5" />} label="Protect" why="keep in" on={tray === "protect"} dot={call.protect !== "base"} disabled={run} onClick={() => toggle("protect")} />}
        {can("flip") && <BarButton icon={<ArrowLeftRight className="h-5 w-5" />} label="Flip" why="mirror" dot={!!play.flip} onClick={() => put({ play: flipPlay(play), motion: "none" })} />}
        <button type="button" className="jp-snap" onClick={onSnap}>
          SNAP
          {clock != null && <span>{clock}s</span>}
        </button>
      </div>
    </div>
  );
}

/** What the man in motion told you, for a few seconds after he gets set. */
export function MotionTell({ sim }: { sim: PlaySim | null | undefined }) {
  const tell = sim?.tell ?? null;
  const [gone, setGone] = useState<typeof tell>(null);
  useEffect(() => {
    if (!tell) return;
    const t = setTimeout(() => setGone(tell), 5200);
    return () => clearTimeout(t);
  }, [tell]);
  if (!sim || !tell || gone === tell) return null;
  const who = tell.who ? sim.byId.get(tell.who) : undefined;
  return (
    <span className="jp-tell" data-man={tell.man || undefined}>
      {tell.man ? (
        <>
          {lastOf(who?.p.n ?? "")} went with him: <b>man coverage</b>
        </>
      ) : (
        <>
          Nobody went with him: <b>zone</b>
        </>
      )}
    </span>
  );
}

/** Defense at the line: the coverage (tap to change it), who you are, and Ready. */
export function DefenseBar({ sim, tray, setTray, onChange, onWho, onReady, ready, readyLabel, clock }: { sim: PlaySim; tray: boolean; setTray: (o: boolean) => void; onChange: () => void; onWho: () => void; /** Leave out online, where the offense snaps it. */ onReady?: (() => void) | undefined; ready?: boolean | undefined; readyLabel?: string | undefined; clock?: number | undefined }) {
  const look = sim.o.look;
  const me = defJob(sim);
  return (
    <div className="jp-line-ui">
      {tray && (
        <div className="jp-tray">
          <div className="jp-looks">
            {ALL_LOOKS.map((l) => (
              <button
                key={l}
                type="button"
                className="jp-card"
                data-on={l === look || undefined}
                onClick={() => {
                  sim.coverage(l as DefLook);
                  setTray(false);
                  onChange();
                }}
              >
                <span className="jp-card-art">
                  <LookArt look={l} className="h-full w-full" />
                </span>
                <span className="jp-card-name">{LOOK_SHORT[l]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="jp-bar">
        <button type="button" className="jp-now jp-now-wide" disabled={ready} onClick={() => setTray(!tray)}>
          <span className="jp-now-name">{LOOK_SHORT[look]}</span>
          <span className="jp-now-sub">{tray ? <X className="h-3.5 w-3.5" /> : sim.o.front ? `${DEF_FORMS.find((f) => f.id === sim.o.front?.id)?.name} · Tap to change` : "Tap to change coverage"}</span>
        </button>
        <span className="jp-note">{LOOK_NOTE[look]}</span>
        <button type="button" className="jp-who" disabled={ready} onClick={onWho}>
          <span>You are (tap to change)</span>
          <b>{me ? `${me.who}: ${me.job}` : "…"}</b>
        </button>
        {onReady ? (
          <button type="button" className="jp-snap" disabled={ready} onClick={onReady}>
            {readyLabel ?? "READY"}
            {clock != null && <span>{clock}s</span>}
          </button>
        ) : null}
      </div>
    </div>
  );
}
