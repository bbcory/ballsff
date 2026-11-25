/**
 * Jump In — choosing the play before the snap: Pass / Run / Screen, the play,
 * a motion to add, and (after tapping a player on the field) a hot route for
 * him. Shared by the practice field and real games.
 *
 * Everything fits the panel with nothing cut off and nothing to scroll: plays
 * and hot routes are grids, and motion is one button that cycles.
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

/** A button that steps through a short list of choices (label on top, the choice under it). */
export function CycleButton({ label, value, onNext, disabled }: { label: string; value: string; onNext: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onNext} className="flex h-10 min-w-0 flex-col items-center justify-center rounded-xl border border-border bg-surface px-1 leading-none disabled:opacity-60">
      <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="mt-0.5 w-full truncate text-center text-xs font-semibold">{value}</span>
    </button>
  );
}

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
  /** Buttons that share the last row with Motion (defense choice in practice, sim buttons in a game). */
  extra: ReactNode;
}) {
  const { play } = call;
  const canChange = play.kind !== "run";
  const plays = GROUPS.find((g) => g.k === play.kind)?.plays ?? PASS_PLAYS;
  const motions = MOTIONS.filter((m) => !m.motion || !(play.run && play.run.carrier === m.motion.slot));
  const nextMotion = () => {
    const i = motions.findIndex((m) => m.id === call.motion);
    setCall({ ...call, motion: (motions[(i + 1) % motions.length] ?? motions[0])?.id ?? "none" });
  };
  const cell = (on: boolean) => `h-[34px] min-w-0 rounded-lg px-1 text-[13px] font-semibold leading-none ${on ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface"}`;
  return (
    <div className="flex h-full flex-col justify-center gap-1.5">
      <div className="grid grid-cols-3 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {GROUPS.map((g) => (
          <button key={g.k} type="button" onClick={() => setCall({ play: g.plays[0] as Play, motion: "none", hot: {} })} className={`h-8 rounded-lg text-xs font-semibold ${play.kind === g.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {g.label}
          </button>
        ))}
      </div>
      {picked && canChange ? (
        <div className="grid h-[74px] grid-cols-4 content-start gap-1.5">
          {HOT_ROUTES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                setCall({ ...call, hot: { ...call.hot, [picked]: h.route } });
                clearPicked();
              }}
              className={cell(false)}
            >
              {h.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid h-[74px] grid-cols-3 content-start gap-1.5">
          {plays.map((p) => (
            <button key={p.id} type="button" onClick={() => setCall({ play: p, motion: "none", hot: {} })} className={cell(play.id === p.id)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      <p className="h-8 text-[11px] leading-4 text-muted-foreground">
        {picked && canChange ? (
          <>
            Pick a route for {pickedName ?? "him"}.{" "}
            <button type="button" onClick={clearPicked} className="font-semibold text-foreground underline">
              Never mind
            </button>
          </>
        ) : (
          play.note
        )}
      </p>
      <div className="grid auto-cols-fr grid-flow-col gap-1.5">
        <CycleButton label="Motion" value={play.motion ? "Built in" : (MOTIONS.find((m) => m.id === call.motion)?.name ?? "None")} onNext={nextMotion} disabled={!!play.motion} />
        {extra}
      </div>
    </div>
  );
}
