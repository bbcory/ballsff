/**
 * The winners' moment is seen to its end before the last card (NEVER-CUT-OFF.md): nothing lies over the floor for a few seconds, a tap skips, and then
 * the card slides in over the right third; the picture slides the men into the other two (court3d.ts `shift`). New look only; the old one is as it was.
 */
import { useEffect, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./after-show.css";

/** The three best of one side. New look: the name, then points, boards and assists in columns; the old one keeps its sentences. */
export function Lines({ lines }: { lines: readonly string[] }) {
  const rows = lines.map((l) => /^(.*) (\d+) pts, (\d+) reb, (\d+) ast$/.exec(l));
  if (!arcadeOn() || rows.some((r) => !r)) return <>{lines.map((l) => <div key={l} className="truncate">{l}</div>)}</>;
  return (
    <div className="after-lines">
      {["", "PTS", "REB", "AST"].map((h) => <b key={h}>{h}</b>)}
      {rows.flatMap((r) => r!.slice(1).map((v, k) => <span key={`${r![0]}-${k}`}>{v}</span>))}
    </div>
  );
}

/** Both teams and their points. On one line; in the side column one under the other, the name left and the points right (after-show.css), so a score never breaks. */
export function EndScore({ us, them, score }: { us: string; them: string; score: readonly [number, number] }) {
  if (!arcadeOn())
    return (
      <>
        {us} {score[0]} <span className="text-muted-foreground">· {them} {score[1]}</span>
      </>
    );
  return (
    <span className="after-score">
      <span>
        <span>{us}</span> <span>{score[0]}</span>
      </span>{" "}
      <span className="text-muted-foreground">
        <i>· </i>
        <span>{them}</span> <span>{score[1]}</span>
      </span>
    </span>
  );
}

/**
 * `bare`: there is no floor behind it (a finished game opened again, or one simmed to its end): no wait and no side column, the card stands in the middle as
 * wide as it always did, with the floor's gold for its button.
 * `plain`: only the wait; the card is its own screen (the Cage's, whose number is built around the man), not the side column. */
export function AfterShow({ ms = 3200, plain, bare, children }: { ms?: number; plain?: boolean; bare?: boolean; children: ReactNode }) {
  const [shows] = useState(arcadeOn);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!shows || bare) return;
    const t = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(t);
  }, [shows, bare, ms]);
  if (shows && bare) return <div className="nbp-arcade contents">{children}</div>;
  if (!shows || (done && plain)) return <>{children}</>;
  if (!done) return <button type="button" aria-label="Skip to the final score" onClick={() => setDone(true)} className="after-show absolute inset-0 z-30" />;
  return <div className="after-show after-side">{children}</div>;
}
