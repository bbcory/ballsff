/** Career — a scene, played. The phone, a place with people in it, microphones, the news, the talk show: each looks like what it is. */
import { showOf, type Show } from "@/lib/career/tale/feel";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Heart, MessageCircle, Mic, Phone, PhoneOff, X } from "lucide-react";
import { toast } from "sonner";
import type { CareerPlayer, CareerSave } from "@/lib/career/contract";
import type { Played } from "@/lib/career/story/types";
import { haptic } from "@/lib/haptics";
import { unlockGameSound } from "@/components/rebuild/gameday/sound";
import { sceneSound } from "@/components/rebuild/gameday/audio/rooms";
import { tunnelOn } from "@/lib/career/tunnel";
import { ArcadePlace, useArcade } from "./arcade-place";
import { Figure } from "./figure";
import { modelOf, someone, useStills } from "./tale/people";
import { tabOf } from "./tab-color";
import "./bubbles.css";

const initials = (n: string) => n.replace(/^Coach /, "").split(" ").map((x) => x[0]).slice(0, 2).join("");
/** A steady color for each person's circle. */
const hue = (n: string) => [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
export function Face({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span className="cr-face" aria-hidden style={{ width: size, height: size, fontSize: size * 0.38, "--h": hue(name) } as React.CSSProperties}>
      {initials(name)}
    </span>
  );
}

type Line = { who: string; name: string; t: string };
/** Everything said so far: the scene, then his answer, then what came back. */
function linesOf(p: Played, pick: string | null): Line[] {
  const c = p.choices?.find((x) => x.id === pick);
  return [...p.beats, ...(c ? [c.act ? { who: "narrator", name: "", t: c.act } : { who: "me", name: "", t: c.t }, ...(c.then ?? [])] : [])];
}

/** Where he'd be in uniform, so he can stand in the picture. */
const SUITED = new Set(["locker", "field", "gym", "tunnel", "training", "press"]);
const HANDLES = ["benchwarmer", "sect104_", "keepitreal", "fridaynights", "thefilmguy", "rowzee", "bigmike", "lateshift"];

export function StoryView({ scene, save, me, colors, onDone, onSkipAll, more }: { scene: Played; save: CareerSave; me: CareerPlayer; colors: { c: string; c2: string; word: string }; onDone: (pick?: string) => void; /** Reads everything waiting without showing it. */ onSkipAll: () => void; /** How many are waiting after this one. */ more: number }) {
  const [shown, setShown] = useState(1);
  const [pick, setPick] = useState<string | null>(null);
  const arcade = useArcade();
  const end = useRef<HTMLDivElement>(null);
  // (Arcade only: the phone buzzes, a door, the hum of a gym. rooms.ts.)
  useEffect(() => (arcade ? (unlockGameSound(), sceneSound(scene.kind, scene.place)) : undefined), [arcade, scene.id, scene.kind, scene.place]);
  const lines = linesOf(scene, pick);
  // (Arcade: a talk is read as a whole, not a line a tap: what he hears, what he answers, what comes back.)
  const talk = !!arcade && ["scene", "call", "show", "press", "interview"].includes(scene.kind);
  const all = talk || shown >= lines.length;
  const asking = all && !pick && !!scene.choices?.length;
  const phone = scene.kind === "text" || scene.kind === "group";
  const paper = scene.kind === "headline" || scene.kind === "feed" || scene.kind === "show";
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // (A note still up from the screen before sat on the close button.)
    toast.dismiss();
    return () => void (document.body.style.overflow = was);
  }, []);
  // Texts arrive on their own, one after another. Everything else waits for a tap.
  useEffect(() => {
    if (!phone || all) return;
    const t = window.setTimeout(() => (haptic("light"), setShown((n) => n + 1)), 420 + Math.min(1300, (lines[shown]?.t.length ?? 0) * 17));
    return () => window.clearTimeout(t);
  }, [phone, all, shown, lines]);
  useEffect(() => void end.current?.scrollIntoView({ block: "end", behavior: "smooth" }), [shown, pick]);
  // (Arcade: whoever he is talking with stands there with him, a still picture as in the new story. Only where he is in the picture himself.)
  // (The first Monday after: the words put his friend on the porch, so he is on it, on a set nobody else is drawn on.)
  const porch = arcade && tunnelOn() && scene.id === "all.retired.first-monday";
  const other = porch ? scene.beats.find((b) => b.who === "friend") : arcade && !phone && !paper && scene.kind !== "call" && scene.place && SUITED.has(scene.place) && scene.place !== "press" ? scene.beats.find((b) => b.who !== "me" && b.who !== "narrator") : undefined;
  const them = other ? modelOf(someone(save, other.who, other.name, colors.c), me, colors) : null;
  // (Their face goes with what is being said: theirs while they talk, a little of it back while he does.)
  const face = (l: Line | undefined) => showOf(l, l?.who !== "me");
  const faces = [...new Set(lines.concat((scene.choices ?? []).flatMap((c) => (c.then ?? []) as Line[])).map(face).filter((f): f is Show => !!f))];
  const pics = useStills(them ? [{ ...them, faces }] : []);
  const now = face(lines[Math.min(shown, lines.length) - 1]);
  const theirs = them ? ((now ? pics[`${them.id}#${now}`] : undefined) ?? pics[them.id]) : undefined;

  const tap = () => {
    if (!all) return paper ? setShown(lines.length) : setShown((n) => n + 1);
    if (!asking) onDone(pick ?? undefined);
  };
  const answer = (id: string) => {
    haptic("medium");
    setPick(id);
    // His own line shows at once; the reply follows.
    setShown(scene.beats.length + 1);
  };
  const done = all && !asking;
  const cta = more > 0 ? "Next" : "Done";
  const buttons = asking && (
    <div className="cr-answers">
      {scene.choices!.map((c) => (
        <button key={c.id} type="button" onClick={(e) => (e.stopPropagation(), answer(c.id))}>
          {c.t}
        </button>
      ))}
    </div>
  );
  const skip = (
    <button type="button" onClick={(e) => (e.stopPropagation(), onSkipAll())} aria-label="Skip the story for now" className="rx-round">
      <X className="h-5 w-5" aria-hidden />
    </button>
  );

  // Each post from someone different, and the same someone every time it's opened.
  const posts = scene.beats.map((b, i) => ({ b, at: `${HANDLES[(hue(scene.id) + i * 3) % HANDLES.length]}${(hue(b.t) % 89) + 10}` }));
  let body: React.ReactNode;
  if (phone)
    body = (
      <div className="cr-phone">
        <header>
          <Face name={scene.kind === "group" ? (scene.title ?? "Team") : scene.name} size={38} />
          <span className="min-w-0 flex-1">
            <b>{scene.kind === "group" ? (scene.title ?? "Team chat") : scene.name}</b>
            <span>{scene.when}</span>
          </span>
          {skip}
        </header>
        <div className="cr-thread">
          {lines.slice(0, shown).map((l, i) =>
            // (What happens is not something somebody texted him: it stands by itself in the middle.)
            l.who === "narrator" ? (
              <p key={i} className="cr-msg-note">
                {l.t}
              </p>
            ) : (
              <div key={i} className="cr-msg" data-me={l.who === "me" ? "1" : undefined} data-new={i === shown - 1 ? "1" : undefined}>
                {/* (A name over it when it isn't from whose thread this is.) */}
                {l.who !== "me" && (scene.kind === "group" ? lines[i - 1]?.name !== l.name : !!l.name && l.name !== scene.name && lines[i - 1]?.name !== l.name) && <small>{l.name}</small>}
                <p>{l.t}</p>
              </div>
            ),
          )}
          {!all && lines[shown]?.who !== "me" && (
            <div className="cr-msg cr-typing" aria-label="Typing">
              <p>
                <i />
                <i />
                <i />
              </p>
            </div>
          )}
          <div ref={end} />
        </div>
        <footer>{buttons || (done && <button type="button" className="rx-alt" onClick={() => onDone(pick ?? undefined)}>{cta}</button>)}</footer>
      </div>
    );
  else if (scene.kind === "feed")
    body = (
      <div className="cr-feed" onClick={tap}>
        <header>
          <b>About you</b>
          {skip}
        </header>
        {posts.map(({ b, at }, i) => (
          <article key={i} style={{ animationDelay: `${i * 90}ms` }}>
            <Face name={at} size={34} />
            <div>
              <small>@{at}</small>
              <p>{b.t}</p>
              <span>
                <Heart className="h-3.5 w-3.5" aria-hidden /> {((hue(b.t) * 7) % 900) + 12}
                <MessageCircle className="ml-3 h-3.5 w-3.5" aria-hidden /> {(hue(b.t) % 60) + 1}
              </span>
            </div>
          </article>
        ))}
        <footer>
          <button type="button" className="rx-alt" onClick={() => onDone()}>
            {cta}
          </button>
        </footer>
      </div>
    );
  else if (scene.kind === "headline")
    body = (
      <div className="cr-paper" data-arcade={arcade || undefined}>
        <div className="cr-paper-in">
          <div className="cr-paper-top">
            <span>{scene.when}</span>
            {skip}
          </div>
          <h2>{scene.title}</h2>
          {scene.name && <small>By {scene.name}</small>}
          {scene.beats.map((b, i) => (
            <p key={i}>{b.t}</p>
          ))}
        </div>
        <footer>
          <button type="button" className="rx-cta" onClick={() => onDone()}>
            {cta}
          </button>
        </footer>
      </div>
    );
  else {
    const l = lines[Math.min(shown, lines.length) - 1]!;
    const show = scene.kind === "show";
    const call = scene.kind === "call";
    const mic = scene.kind === "press" || scene.kind === "interview";
    // (A scene both sports share may name the field: in basketball that is the gym.)
    const place = show ? "show" : call ? "call" : mic && !scene.place ? "press" : me.sport === "nba" && scene.place === "field" ? "gym" : scene.place;
    body = (
      <div className="cr-stage" data-place={place} data-kind={scene.kind} data-arcade={arcade} data-bubbles={arcade && save.tale && !call ? "1" : undefined} data-porch={porch ? "1" : undefined} onClick={tap}>
        {arcade ? (
          <ArcadePlace place={place ?? "rays"} c={colors.c} c2={colors.c2} />
        ) : (
          <div className="cr-stage-bg" aria-hidden>
            <i />
            <i />
            <i />
          </div>
        )}
        {theirs && <img className="cr-stage-them" src={theirs} alt="" draggable={false} />}
        {place && SUITED.has(place) && <Figure player={me} colors={colors} lives="scene" className={theirs ? "cr-stage-fig cr-stage-fig-two" : "cr-stage-fig"} />}
        {place === "press" && (
          <div className="cr-stage-desk" aria-hidden style={{ "--tc": colors.c } as React.CSSProperties}>
            <i />
            <i />
            <i />
          </div>
        )}
        <header>
          <span>
            {call && <Phone className="h-4 w-4" aria-hidden />}
            {mic && <Mic className="h-4 w-4" aria-hidden />}
            {scene.title ?? scene.when}
          </span>
          {skip}
        </header>
        {call || show ? <Face name={scene.name} size={132} /> : <span className="flex-1" />}
        {talk ? (
          <div className="cr-talk" key={pick ?? ""}>
            {(pick ? lines.slice(scene.beats.length) : lines).map((x, i, said) => (
              <div key={i} className="cr-caption" data-who={x.who} style={{ ...tabOf(x), animationDelay: `${i * 260}ms` }}>
                {x.who !== "narrator" && (said[i - 1]?.who !== x.who || said[i - 1]?.name !== x.name) && <b>{x.who === "me" ? me.first : x.name}</b>}
                <p>{x.t}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="cr-caption" data-who={l.who} key={`${shown}${pick}`} style={tabOf(l)}>
            {l.who !== "narrator" && <b>{l.who === "me" ? me.first : l.name}</b>}
            <p>{l.t}</p>
          </div>
        )}
        {buttons}
        {!asking && (
          <span className="cr-tap" aria-hidden>
            {done ? (call ? <PhoneOff className="h-5 w-5" /> : null) : null}
            {done ? (more > 0 ? "Tap for what's next" : "Tap to go on") : "Tap"}
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    );
  }
  return createPortal(
    <div className="rebuild gmd cr-story" role="dialog" aria-modal="true" aria-label={scene.title ?? (scene.name || "Story")} data-no-pull data-no-swipe-back>
      {body}
    </div>,
    document.body,
  );
}
