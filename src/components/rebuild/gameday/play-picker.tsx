/**
 * Jump In — choosing the play before the snap: Pass / Run / Screen, the play,
 * a motion to add, and (after tapping a player on the field) a hot route for
 * him. Shared by the practice field and real games.
 */
import type { ReactNode } from "react";
import { HOT_ROUTES, MOTIONS, PASS_PLAYS, RUN_PLAYS, SCREEN_PLAYS, type Motion, type Play, type Route, type Slot } from "@/lib/rebuild/play/design";

export const GROUPS = [
  { k: "pass", label: "Pass", plays: PASS_PLAYS },
  { k: "run", label: "Run", plays: RUN_PLAYS },
  { k: "screen", label: "Screen", plays: SCREEN_PLAYS },
] as const;

export type Hot = Partial<Record<Slot, Route | null>>;

export interface Call {
  play: Play;
  /** Id from MOTIONS. */
  motion: string;
  hot: Hot;
}
export const firstCall = (): Call => ({ play: PASS_PLAYS[0] as Play, motion: "none", hot: {} });
export const motionOf = (c: Call): Motion | null => MOTIONS.find((m) => m.id === c.motion)?.motion ?? null;

const chip = (on: boolean) => `h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold ${on ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface text-muted-foreground"}`;

export function PlayPicker({
  call,
  setCall,
  picked,
  pickedName,
  clearPicked,
  extra,
}: {
  call: Call;
  setCall: (c: Call) => void;
  /** The player tapped on the field (hot route for him), if any. */
  picked: Slot | null;
  pickedName?: string | undefined;
  clearPicked: () => void;
  /** Last row (defense choice in practice, sim buttons in a game). */
  extra: ReactNode;
}) {
  const { play } = call;
  const canChange = play.kind !== "run";
  return (
    <div className="flex h-full flex-col justify-center gap-1.5">
      <div className="flex items-center gap-1.5">
        <div className="flex shrink-0 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
          {GROUPS.map((g) => (
            <button key={g.k} type="button" onClick={() => setCall({ play: g.plays[0] as Play, motion: "none", hot: {} })} className={`h-9 rounded-lg px-2.5 text-xs font-semibold ${play.kind === g.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {g.label}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto" data-no-pull>
          {(GROUPS.find((g) => g.k === play.kind)?.plays ?? PASS_PLAYS).map((p) => (
            <button key={p.id} type="button" onClick={() => setCall({ play: p, motion: "none", hot: {} })} className={`h-10 shrink-0 rounded-xl px-3 text-sm font-semibold ${play.id === p.id ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface"}`}>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <p className="truncate text-[11px] leading-4 text-muted-foreground">{picked && canChange ? `Hot route for ${pickedName ?? "him"}:` : `${play.note}${canChange ? " Tap a player to change his route." : ""}`}</p>
      {picked && canChange ? (
        <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
          {HOT_ROUTES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                setCall({ ...call, hot: { ...call.hot, [picked]: h.route } });
                clearPicked();
              }}
              className={chip(false)}
            >
              {h.name}
            </button>
          ))}
          <button type="button" onClick={clearPicked} className={chip(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
          {play.motion ? (
            <span className={chip(true)} style={{ display: "inline-flex", alignItems: "center" }}>
              Motion built in
            </span>
          ) : (
            MOTIONS.filter((m) => !m.motion || !(play.run && play.run.carrier === m.motion.slot)).map((m) => (
              <button key={m.id} type="button" onClick={() => setCall({ ...call, motion: m.id })} className={chip(call.motion === m.id)}>
                {m.name}
              </button>
            ))
          )}
        </div>
      )}
      {extra}
    </div>
  );
}
