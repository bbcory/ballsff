/** Career — the last page: what it all came to, then the Hall of Fame vote coming in. */
import { HowHereLink } from "./how-here-page";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { CareerSave, Fact } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { eachTitleOnce, legacyOf } from "@/lib/career/math";
import { mainStats, readStat, STAT_NAME } from "@/lib/career/stats";
import { haptic } from "@/lib/haptics";
import { clean } from "./bits";
import { byYears, endingOn } from "@/lib/career/ending";
import { ArcadePlace, useArcade } from "./arcade-place";
import { Figure } from "./figure";

/** The share of the vote. The world says it when it has one; otherwise it follows his record, on the right side of 80. */
export function votePct(fact: Fact, score: number): number {
  const said = /(\d+) percent/.exec(fact.t ?? "")?.[1];
  if (said) return Number(said);
  return fact.v === "in" ? Math.min(100, Math.max(80, Math.round(74 + score / 6))) : Math.min(79, Math.max(4, Math.round(score * 0.8)));
}

export function Farewell({ kit, save, vote, colors, onDone }: { kit: Kit; save: CareerSave; vote: Fact; colors: { c: string; c2: string; word: string }; onDone: () => void }) {
  const p = save.player;
  const lines = kit.world.history(save.world).filter((l) => l.stage === "pro");
  const score = useMemo(() => legacyOf(save.facts, kit.world.history(save.world)).score, [kit, save]);
  const pct = votePct(vote, score);
  const inn = vote.v === "in";
  const arcade = useArcade();
  const [step, setStep] = useState<"career" | "vote">("career");
  const [n, setN] = useState(0);
  const done = step === "vote" && n >= pct;
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    if (step !== "vote") return;
    if (skip) return setN(pct);
    // About five seconds on any phone: quick at first, then slower and slower as it nears where it stops.
    const from = performance.now();
    let raf = requestAnimationFrame(function tick(t) {
      const x = Math.min(1, Math.max(0, (t - from) / 5200));
      setN(Math.round(pct * (1 - Math.pow(1 - x, 2.6))));
      if (x < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [step, pct, skip]);
  useEffect(() => {
    if (done) haptic(inn ? "success" : "light");
  }, [done, inn]);
  const gp = lines.reduce((a, l) => a + l.gp, 0);
  const sum = (k: string) => lines.reduce((a, l) => a + (l.stats[k] ?? 0), 0);
  const facts = eachTitleOnce(save.facts), count = (k: string, v?: string) => facts.filter((f) => f.k === k && (v === undefined || f.v === v)).length;
  const won = ([["mvp", "MVP award", "MVP awards"], ["title", "championship", "championships"], ["allpro", "all-pro season", "all-pro seasons"], ["allstar", "all-star season", "all-star seasons"]] as const)
    .map(([k, one, many]) => [count(k, k === "title" ? "pro" : undefined), one, many] as const)
    .filter(([x]) => x > 0)
    .slice(0, 3);
  const teams = endingOn() ? byYears(lines.map((l) => l.team)) : [...new Set(lines.map((l) => l.team))];
  return createPortal(
    <div className="rebuild gmd cr-draft cr-bye" data-arcade={arcade} data-in={done && inn ? "1" : undefined} role="dialog" aria-modal="true" aria-label={step === "career" ? "Your career" : "The Hall of Fame vote"} style={{ "--cr-a": clean(colors.c) } as React.CSSProperties} data-no-pull data-no-swipe-back>
      {arcade && <ArcadePlace place="rafters" c={colors.c} c2={colors.c2} />}
      <Figure player={p} colors={colors} shot="body" className="cr-bye-fig" />
      {step === "career" ? (
        <div className="cr-bye-text" key="career">
          <h1>
            {p.first}
            <br />
            {p.last}
          </h1>
          <p>
            {lines.length} {lines.length === 1 ? "season" : "seasons"}
            {teams.length ? `, ${teams.length < 3 ? teams.join(" and ") : `${teams[0]} and ${teams.length - 1} other teams`}` : ""}
          </p>
          <dl>
            {mainStats(save.sport, p.pos)
              .slice(0, 3)
              .map((k) => (
                <div key={k}>
                  <dt>{STAT_NAME[k] ?? k}</dt>
                  <dd>{readStat(save.sport, k, sum(k), gp)}</dd>
                </div>
              ))}
          </dl>
          {won.length > 0 && <p className="cr-bye-won">{won.map(([x, one, many]) => `${x} ${x === 1 ? one : many}`).join(", ")}</p>}
        </div>
      ) : (
        <div className="cr-bye-text" key="vote">
          <p>{done ? (inn ? "Voted in" : "Not enough") : "The votes are coming in"}</p>
          <b className="cr-bye-pct">{n}%</b>
          <span className="cr-bye-bar">
            <i style={{ width: `${n}%` }} />
            <em>80 to get in</em>
          </span>
          <h2>{done ? (inn ? "Hall of Famer" : "A career worth having") : "\u00a0"}</h2>
        </div>
      )}
      <div className="cr-draft-foot">
        {step === "career" && <HowHereLink save={save} over className="rx-alt mb-2 flex items-center justify-center gap-1.5" />}
        {step === "career" ? (
          <button type="button" onClick={() => (haptic("medium"), setStep("vote"))} className="rx-cta">
            See the Hall of Fame vote
          </button>
        ) : (
          <button type="button" onClick={done ? onDone : () => setSkip(true)} className={done ? "rx-cta" : "rx-alt"}>
            {done ? (inn ? "Take your place" : "Look back on it") : "Skip ahead"}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
