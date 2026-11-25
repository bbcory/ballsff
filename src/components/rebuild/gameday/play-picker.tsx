/**
 * Jump In — the call sheet. Six sections (short, medium and deep passes,
 * screens, inside and outside runs), each with its plays as cards with a
 * chalkboard diagram. After tapping a player on the field the cards become hot
 * routes for him. Motion is one button that cycles. Shared by the practice
 * field and real games; everything fits the panel with nothing cut off and
 * nothing to scroll.
 */
import type { ReactNode } from "react";
import { ALL_PLAYS, CATS, HOT_ROUTES, MOTIONS, type Cat, type Motion, type Play, type Route, type Slot } from "@/lib/rebuild/play/design";
import { PlayDiagram } from "./hud";

export type Hot = Partial<Record<Slot, Route | null>>;

export interface Call {
  play: Play;
  /** Id from MOTIONS. */
  motion: string;
  hot: Hot;
}
export const firstCall = (): Call => ({ play: ALL_PLAYS[0] as Play, motion: "none", hot: {} });
export const motionOf = (c: Call): Motion | null => MOTIONS.find((m) => m.id === c.motion)?.motion ?? null;
const playsIn = (cat: Cat) => ALL_PLAYS.filter((p) => p.cat === cat);
const SHORT: Record<Cat, string> = { short: "Short", medium: "Medium", deep: "Deep", screen: "Screen", inside: "Inside", outside: "Outside" };

/** A button with a small label on top and what it does (or its current choice) under it. */
export function CycleButton({ label, value, onNext, disabled, primary }: { label: string; value: string; onNext: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onNext} className={`flex h-11 min-w-0 flex-col items-center justify-center rounded-xl px-1 leading-none disabled:opacity-60 ${primary ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>
      <span className={`text-[9px] font-bold uppercase tracking-wider ${primary ? "opacity-80" : "text-muted-foreground"}`}>{label}</span>
      <span className="mt-1 w-full truncate text-center text-[13px] font-semibold">{value}</span>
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
  compact,
  open,
  setOpen,
}: {
  call: Call;
  setCall: (c: Call) => void;
  /** The player tapped on the field (hot route for him), if any. */
  picked: Slot | null;
  pickedName?: string | undefined;
  clearPicked: () => void;
  /** Buttons that share the last row with Motion (defense choice in practice, sim buttons in a game). */
  extra: ReactNode;
  /** Short phones: smaller cards. */
  compact?: boolean;
  /** The full sheet, or just a slim bar so the field is clear. */
  open: boolean;
  setOpen: (o: boolean) => void;
}) {
  const { play } = call;
  const canChange = play.kind !== "run";
  const plays = playsIn(play.cat);
  const motions = MOTIONS.filter((m) => !m.motion || !(play.run && play.run.carrier === m.motion.slot));
  const nextMotion = () => {
    const i = motions.findIndex((m) => m.id === call.motion);
    setCall({ ...call, motion: (motions[(i + 1) % motions.length] ?? motions[0])?.id ?? "none" });
  };
  const cardH = compact ? 44 : 56;
  const gridH = cardH * 2 + 6;
  const shell = "rounded-2xl border border-white/15 bg-background/85 p-2 backdrop-blur-md";
  const motionBtn = <CycleButton label="Motion" value={play.motion ? "Built in" : (MOTIONS.find((m) => m.id === call.motion)?.name ?? "None")} onNext={nextMotion} disabled={!!play.motion} />;

  // A player was tapped: just his routes.
  if (picked && canChange)
    return (
      <div className={`flex flex-col gap-1.5 ${shell}`}>
        <div className="flex items-center justify-between px-1 text-xs">
          <span>
            Route for <span className="font-semibold">{pickedName ?? "him"}</span>
          </span>
          <button type="button" onClick={clearPicked} className="font-semibold underline">
            Never mind
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {HOT_ROUTES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                setCall({ ...call, hot: { ...call.hot, [picked]: h.route } });
                clearPicked();
              }}
              className="h-10 rounded-xl border border-border bg-surface text-sm font-semibold"
            >
              {h.name}
            </button>
          ))}
        </div>
      </div>
    );

  // Slim bar: the field is clear, the play is one tap from changing.
  if (!open)
    return (
      <div className={`grid auto-cols-fr grid-flow-col gap-1.5 ${shell}`}>
        <CycleButton label="Play · change" value={play.name} onNext={() => setOpen(true)} primary />
        {motionBtn}
        {extra}
      </div>
    );

  return (
    <div className={`flex flex-col gap-1.5 ${shell}`}>
      <div className="grid grid-cols-6 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
        {CATS.map((c) => (
          <button key={c.k} type="button" onClick={() => setCall({ play: playsIn(c.k)[0] as Play, motion: "none", hot: {} })} className={`h-8 rounded-lg text-[11px] font-bold ${play.cat === c.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {SHORT[c.k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 content-start gap-1.5" style={{ height: gridH }}>
        {plays.map((p) => {
          const on = play.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setCall({ play: p, motion: "none", hot: {} });
                setOpen(false);
              }}
              className={`flex min-w-0 flex-col items-center justify-between overflow-hidden rounded-xl px-1 pb-1 pt-0.5 ${on ? "bg-secondary ring-2 ring-primary" : "border border-border bg-surface"}`}
              style={{ height: cardH }}
            >
              <PlayDiagram play={p} className="min-h-0 w-full flex-1" />
              <span className="w-full text-center text-[11px] font-bold leading-none">{p.name}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <p className="min-h-8 flex-1 text-[11px] leading-4 text-muted-foreground">
          <span className="font-semibold text-foreground">{play.name}.</span> {play.note}
        </p>
        <button type="button" onClick={() => setOpen(false)} className="h-9 shrink-0 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
          Ready
        </button>
      </div>
    </div>
  );
}

