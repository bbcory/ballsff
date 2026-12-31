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
import { jersey, marks, tunnelOn, waiting } from "@/lib/career/tunnel";
import { castOf } from "@/lib/career/story/engine";
import { fiveYears, hallCallOn, speech, teammateCall } from "@/lib/career/hall-call";
import { beforeOn, keepBefore } from "@/lib/career/before";
import { ArcadePlace, useArcade } from "./arcade-place";
import { Figure } from "./figure";
import { Face } from "./story-view";
import { modelOf, older, someone, useStills } from "./tale/people";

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
  const [step, setStep] = useState<"career" | "waiting" | "numbers" | "jersey" | "later" | "vote" | "after">("career");
  const [thank, setThank] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const done = (step === "vote" && n >= pct) || step === "after";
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
  // (The first batch of the ending: who is waiting, his numbers beside the records, his jersey. lib/career/tunnel.ts.)
  const all = kit.world.history(save.world);
  const friends = tunnelOn() && save.storyMode !== "off" ? waiting(save.facts, all, Object.entries(castOf(save.story, { people: kit.world.people(save.world) })).flatMap(([role, name]) => (name ? [{ role, name }] : [])), { rel: save.story.rel, parent: save.story.cast.parent === "Dad" ? "Dad" : "Mom" }) : [];
  const beside = tunnelOn() && lines.length >= 4 ? marks(save.sport, p.pos, lines, save.facts) : [];
  const hung = tunnelOn() ? jersey(lines, save.facts, score, save.strictNumber) : null;
  const call = tunnelOn() && hallCallOn();
  // (Whoever is started next on this phone, in this sport, has heard of him.)
  useEffect(() => {
    if (beforeOn()) keepBefore(save.sport, { name: `${p.first} ${p.last}`, num: p.num, ...(hung ? { hung: hung.team } : {}), hof: inn });
  }, [save.sport, p.first, p.last, p.num, hung?.team, inn]);
  const cast = castOf(save.story, { people: kit.world.people(save.world) });
  const later = call ? fiveYears(save.sport, p.town, [...p.first + p.last].reduce((a, c) => a + c.charCodeAt(0), 0)) : null;
  const speeches = speech(save.story.cast.parent === "Dad" ? "Dad" : "Mom", cast.coach ?? null);
  const said = speeches.find((x) => x.id === thank);
  const phone = teammateCall(cast.teammate ?? cast.mentor ?? null);
  // (Years on he is out of uniform. Painted while the first pages are read, so it is there when it's wanted.)
  // (And everybody who's waiting, head and shoulders, each made once.)
  const faces = friends.map((w) => ({ ...modelOf(someone(save, w.role, w.who, colors.c), p, colors, true), near: "bust" as const }));
  // (Two lots, the faces first: they are wanted on the second page, he in his jacket only later.)
  const heads = useStills(faces);
  const stills = useStills(call ? [older(p)] : []);
  const away = step === "later" || step === "after" || (step === "vote" && call);
  const order = ["career", ...(friends.length ? ["waiting"] : []), ...(beside.length ? ["numbers"] : []), ...(hung ? ["jersey"] : []), ...(later ? ["later"] : []), "vote", ...(call ? ["after"] : [])] as (typeof step)[];
  const on = () => (haptic("medium"), setStep(order[order.indexOf(step) + 1]!));
  return createPortal(
    <div className="rebuild gmd cr-draft cr-bye" data-arcade={arcade} data-in={done && inn ? "1" : undefined} data-step={step} role="dialog" aria-modal="true" aria-label={step !== "vote" ? "Your career" : "The Hall of Fame vote"} style={{ "--cr-a": clean(colors.c) } as React.CSSProperties} data-no-pull data-no-swipe-back>
      {arcade && <ArcadePlace place="rafters" c={colors.c} c2={colors.c2} />}
      {away && stills["later"] ? <img src={stills["later"]} alt="" className="cr-bye-fig cr-bye-still" /> : <Figure player={p} colors={colors} shot="body" className="cr-bye-fig" />}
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
      ) : step === "waiting" ? (
        <div className="cr-bye-text" key="waiting">
          <p>Waiting for you</p>
          <ul className="cr-bye-wait">
            {friends.map((w) => (
              <li key={w.who}>
                {heads[w.role] ? <span aria-hidden className="cr-face cr-bye-face" style={{ backgroundImage: `url(${heads[w.role]})` }} /> : <Face name={w.who} size={44} />}
                <b>{w.who}</b>
                <span>{w.line}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : step === "numbers" ? (
        <div className="cr-bye-text" key="numbers">
          <p>Your numbers, beside the records</p>
          {beside.map((m) => (
            <div key={m.k} className="cr-bye-mark" data-holds={m.holds ? "1" : undefined}>
              <b>{m.total.toLocaleString("en-US")}</b>
              <span>{m.label}</span>
              <span className="cr-bye-bar">
                <i style={{ width: `${Math.max(2, m.pct)}%` }} />
                <em>Record {m.record.toLocaleString("en-US")}</em>
              </span>
              <small>{m.line}</small>
            </div>
          ))}
        </div>
      ) : step === "jersey" && hung ? (
        <div className="cr-bye-text" key="jersey">
          <p>Up in the rafters</p>
          <b className="cr-bye-pct">{p.num}</b>
          <h2>{p.last}</h2>
          <p>
            The {hung.team} hang it up. {hung.seasons} seasons. Nobody wears it there again.
          </p>
        </div>
      ) : step === "later" && later ? (
        <div className="cr-bye-text" key="later">
          <h2>Five years later</h2>
          <p>{later.line}</p>
          <p>{later.ring}</p>
        </div>
      ) : step === "after" ? (
        <div className="cr-bye-text" key="after">
          {inn ? (
            <>
              <p>{said ? "At the microphone" : "Your speech. Who do you start with?"}</p>
              {said ? (
                <>
                  <p>{said.says}</p>
                  <p>{said.back}</p>
                </>
              ) : (
                <div className="grid gap-2.5">
                  {speeches.map((x) => (
                    <button key={x.id} type="button" onClick={() => (haptic("medium"), setThank(x.id))} className="rx-alt">
                      {x.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <ul className="cr-bye-wait">
              <li>
                <b>{phone.who}</b>
                {phone.lines.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </li>
            </ul>
          )}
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
        {step === "career" && <HowHereLink save={save} over label="Your story" className="rx-alt mb-2 flex items-center justify-center gap-1.5" />}
        {step === "after" ? (
          inn && !said ? null : (
            <button type="button" onClick={onDone} className="rx-cta">
              {inn ? "Take your place" : "Look back on it"}
            </button>
          )
        ) : step !== "vote" ? (
          <button type="button" onClick={on} className="rx-cta">
            {order[order.indexOf(step) + 1] === "vote" ? (later ? "Pick up" : "See the Hall of Fame vote") : "Next"}
          </button>
        ) : (
          <button type="button" onClick={done ? (call ? on : onDone) : () => setSkip(true)} className={done ? "rx-cta" : "rx-alt"}>
            {done ? (call ? (inn ? "Give your speech" : "Your phone again") : inn ? "Take your place" : "Look back on it") : "Skip ahead"}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
