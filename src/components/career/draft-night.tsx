/** Career — draft night, pick by pick, like it's on TV. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FastForward } from "lucide-react";
import type { CareerPlayer, DraftPick } from "@/lib/career/contract";
import { haptic } from "@/lib/haptics";
import { clean } from "./bits";
import { ArcadePlace, useArcade } from "./arcade-place";
import { DraftHallView } from "./draft-hall-view";
import { Figure } from "./figure";

export function DraftNight({ picks, me, onDone }: { picks: DraftPick[]; me: CareerPlayer; onDone: () => void }) {
  const mine = picks.findIndex((p) => p.me);
  const end = mine < 0 ? picks.length - 1 : mine;
  const [at, setAt] = useState(0);
  const [fast, setFast] = useState(false);
  const arcade = useArcade();
  const list = useRef<HTMLOListElement>(null);
  const over = at >= end;
  // Arcade, sideways: he has half the screen to himself, so all of him is in it.
  const wide = !!arcade && window.matchMedia("(orientation: landscape) and (max-height: 560px)").matches;
  const now = picks[at];
  useEffect(() => {
    if (over) {
      if (mine >= 0) haptic("success");
      return;
    }
    // The first ones take their time, the middle moves, and the last two before his name hang.
    const gap = end - at;
    const ms = fast ? 45 : gap <= 2 ? 2600 : at < 5 ? 1500 : at < 32 ? 620 : 190;
    const t = window.setTimeout(() => setAt((n) => n + 1), ms);
    return () => window.clearTimeout(t);
  }, [at, end, fast, mine, over]);
  useEffect(() => void list.current?.lastElementChild?.scrollIntoView({ block: "nearest" }), [at]);
  if (!now) return null;
  const hit = over && mine >= 0;
  const undrafted = over && mine < 0;
  return createPortal(
    <div className="rebuild gmd cr-draft" data-hit={hit ? "1" : undefined} data-arcade={arcade} role="dialog" aria-modal="true" aria-label="Draft night" style={{ "--cr-a": clean(now.c) } as React.CSSProperties} data-no-pull data-no-swipe-back>
      {arcade && <ArcadePlace key={hit ? "hit" : "wait"} place="stage" c={clean(now.c)} c2="#f4f4f2" />}
      {arcade && <DraftHallView color={clean(now.c)} mine={hit} />}
      <div className="cr-draft-top">
        <span>Round {now.round}</span>
        <b>{undrafted ? "The draft is over" : `Pick ${now.pick}`}</b>
        {!over && (
          <button type="button" onClick={() => setFast(true)} className="rx-round" aria-label="Skip ahead">
            <FastForward className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>
      {hit && <Figure player={me} colors={{ c: clean(now.c), c2: "#f4f4f2", word: now.ab }} {...(wide ? {} : { shot: "body" as const })} className="cr-draft-fig" />}
      <div className="cr-draft-card" key={at}>
        <small>{undrafted ? "Your phone is on the table" : `${now.team} select`}</small>
        <h2>{undrafted ? "Nobody called" : now.name}</h2>
        <p>{undrafted ? "Every team passed. The calls for undrafted players start in about a minute." : [now.pos, now.from].filter(Boolean).join(", ")}</p>
        {now.traded && !undrafted && <em>{now.traded}</em>}
        {hit && now.say && <p className="cr-draft-say">{now.say}</p>}
      </div>
      <ol ref={list} className="cr-ticker">
        {picks.slice(Math.max(0, at - 9), at).map((p) => (
          <li key={p.pick}>
            <b>{p.pick}</b>
            <i style={{ background: clean(p.c) }} />
            <span>{p.ab}</span>
            <span className="flex-1 truncate">{p.name}</span>
            <small>{p.pos}</small>
          </li>
        ))}
      </ol>
      <div className="cr-draft-foot">
        {over ? (
          <button type="button" onClick={onDone} className="rx-cta">
            {hit ? `Go shake hands, ${me.first}` : "Answer the phone"}
          </button>
        ) : (
          <p>Still waiting to hear your name.</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
