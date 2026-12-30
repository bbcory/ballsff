/** Career — draft night, pick by pick, like it's on TV. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FastForward } from "lucide-react";
import type { CareerPlayer, CareerSave, DraftPick } from "@/lib/career/contract";
import { haptic } from "@/lib/haptics";
import { clean } from "./bits";
import { ArcadePlace, useArcade } from "./arcade-place";
import { DraftHallView } from "./draft-hall-view";
import { Figure } from "./figure";
import { HugNight } from "./draft-hug/hug-night";
import { held as heldBack } from "./draft-hug/held";

export function DraftNight({ picks, me, save, onDone }: { picks: DraftPick[]; me: CareerPlayer; /** For the parent who holds him when his name is read. */ save?: CareerSave; onDone: () => void }) {
  const mine = picks.findIndex((p) => p.me);
  const end = mine < 0 ? picks.length - 1 : mine;
  const [at, setAt] = useState(0);
  const [fast, setFast] = useState(false);
  /** The hug has been seen, skipped, or could not be had. */
  const [hugged, setHugged] = useState(false);
  /** The two of them are on the screen now. */
  const [hugging, setHugging] = useState(false);
  // The man on the stage is made while the two still hold each other, out of sight, so he is there when they are gone.
  const [dressed, setDressed] = useState(false);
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
  // Arcade, drafted: his parent holds him before he goes up. Nobody called: no hug.
  const wants = !!arcade && !!save && mine >= 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hugs = wants && !hugged;
  /** His name is read and the hug is still to be seen: nothing to go on with yet, or he'd tap past it. */
  const held = heldBack(hit, wants, hugged);
  return (
    <>
    {hugs && end - at <= 4 && <HugNight save={save} colors={{ c: clean(picks[end]!.c), c2: "#f4f4f2", word: picks[end]!.ab }} go={hit} line={{ team: picks[end]!.team, name: picks[end]!.name }} onPlay={() => (setHugging(true), window.setTimeout(() => setDressed(true), 1800))} onDone={() => (setHugging(false), setHugged(true))} />}
    {createPortal(
    <div className="rebuild gmd cr-draft" data-hit={hit ? "1" : undefined} data-arcade={arcade} data-hug={hugging ? "1" : undefined} role="dialog" aria-modal="true" aria-label="Draft night" style={{ "--cr-a": clean(now.c) } as React.CSSProperties} data-no-pull data-no-swipe-back>
      {arcade && <ArcadePlace key={hit ? "hit" : "wait"} place="stage" c={clean(now.c)} c2="#f4f4f2" />}
      {arcade && <DraftHallView color={clean(now.c)} mine={hit} close={hugging} />}
      <div className="cr-draft-top">
        <span>Round {now.round}</span>
        <b>{undrafted ? "The draft is over" : `Pick ${now.pick}`}</b>
        {!over && (
          <button type="button" onClick={() => setFast(true)} className="rx-round" aria-label="Skip ahead">
            <FastForward className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>
      {held && !hugging && (
        <button type="button" className="cr-hug-skip" onClick={() => setHugged(true)}>
          Skip
        </button>
      )}
      {hit && (!hugs || dressed) && <Figure player={me} colors={{ c: clean(now.c), c2: "#f4f4f2", word: now.ab }} {...(wide ? {} : { shot: "body" as const })} className="cr-draft-fig" />}
      {hit && hugs && !hugging && <Cheer colors={[clean(now.c), "#f4f4f2"]} />}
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
          <button type="button" onClick={onDone} className="rx-cta" style={held ? { visibility: "hidden" } : undefined}>
            {hit ? `Go shake hands, ${me.first}` : "Answer the phone"}
          </button>
        ) : (
          <p>Still waiting to hear your name.</p>
        )}
      </div>
    </div>,
    document.body,
    )}
    </>
  );
}

/** His name is read and the two aren't on the screen yet: the confetti falls until they are, so a slow phone never shows a still picture. */
function Cheer({ colors }: { colors: [string, string] }) {
  return Array.from({ length: 36 }, (_, i) => (
    <i key={i} className="g-confetti-bit" aria-hidden style={{ left: `${(i * 37) % 100}vw`, background: colors[i % 2], "--dx": `${((i * 13) % 17) - 8}vw`, "--rot": `${(((i * 97) % 9) - 4) * 180}deg`, "--dur": `${2 + ((i * 7) % 10) / 6}s`, animationDelay: `${((i * 11) % 20) / 10}s`, animationIterationCount: "infinite", animationFillMode: "both" } as React.CSSProperties} />
  ));
}
