/**
 * Career, the new story, on screen: a talk (a place, two or three people, a camera that cuts to whoever speaks), a face-off before a game, and a
 * moment with nothing but a caption. Its texts and headlines are the phone and the paper that were already here (story-view.tsx).
 */
import { showOf, type Show } from "@/lib/career/tale/feel";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import type { CareerSave } from "@/lib/career/contract";
import { FAR, type Said, type TaleShow } from "@/lib/career/tale/engine";
import { haptic } from "@/lib/haptics";
import { ArcadePlace, useArcade } from "../arcade-place";
import { StoryView } from "../story-view";
import { tabOf } from "../tab-color";
import { Extra } from "./extra";
import { useLive } from "./live";
import { awayFromTheGame, mine, modelOf, someone, useStills, type Colors, type Near, type Someone } from "./people";
import { Set3Art } from "./sets";
import { whereIs } from "./where";
import "./tale.css";
import "./close.css";

export interface TaleProps {
  scene: TaleShow;
  save: CareerSave;
  colors: Colors;
  /** How many wait after this one. */
  more: number;
  /** Through with it; `pick` when it asked something. */
  onDone: (pick?: string) => void;
  /** Not now: what it asks stays waiting for him. */
  onLater: () => void;
  /** Past it with one tap, wherever he is in it: this one closes, whatever else waits goes on waiting (`pick`: he had answered already). */
  onSkip?: (pick?: string) => void;
}
const said = (b: TaleShow["beats"][number]) => b as Said;

export function TaleView(p: TaleProps) {
  const { scene } = p;
  if (scene.tale.kind === "phone" || scene.tale.kind === "headline") {
    const short = scene.tale.brief && scene.beats.length > 2 ? { ...scene, beats: scene.beats.slice(-2) } : scene;
    return <StoryView scene={short} save={p.save} me={p.save.player} colors={p.colors} more={p.more} onDone={p.onDone} onSkipAll={() => (p.onSkip ? p.onSkip() : p.onLater())} />;
  }
  return createPortal(
    <div className="rebuild gmd cr-story" role="dialog" aria-modal="true" aria-label={scene.title ?? (scene.name || "Story")} data-no-pull data-no-swipe-back>
      {scene.tale.kind === "faceoff" ? <FaceOff {...p} /> : <Talk {...p} />}
    </div>,
    document.body,
  );
}

const PLAYS = ["field", "gym", "locker", "tunnel", "training"];

/** How far somebody is turned to the one he talks with, and the name his other side goes by. */
const TURN = 0.6, BACK = "~";

/** What the narrator says of where they are. */
const placeOf = (scene: TaleShow) => whereIs(scene.beats.map(said).filter((b) => b.who === "narrator").slice(0, 2).map((b) => b.t).join(" "), scene.place, scene.title);

const saidBy = (b: { who: string; id?: string | undefined }, id: string) => (id === "me" ? b.who === "me" : b.who === "anon" && b.id === id);
/** His picture for this line: with the face it calls for, where there is one. */
const posedPic = (pics: Record<string, string | null>, key: string, show: Show | null) => (show ? (pics[`${key}#${show}`] ?? pics[key]) : pics[key]);
/** Everybody in it, with a picture each as it gets ready. */
function useCast({ scene, save, colors }: TaleProps, near: Near = "body") {
  const cast = useMemo(() => {
    const names = new Map<string, string>();
    for (const b of [...scene.beats, ...(scene.choices ?? []).flatMap((c) => c.then ?? [])].map(said)) if (b.who === "anon" && b.id && !FAR.test(b.id)) names.set(b.id, b.name);
    for (const w of [...scene.tale.with, ...(scene.tale.shows ?? [])]) if (!names.has(w)) names.set(w, save.tale?.people[w]?.name ?? w);
    // (Everybody who speaks has a figure: a fifth voice with nobody in the picture was a voice out of the air.)
    return [...names].slice(0, 6).map(([id, name]) => someone(save, id, name, colors.c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.id]);
  const me = save.player;
  const arcade = useArcade();
  // (In the arcade look he wears a uniform only for a game, practice and the locker room.)
  const street = arcade ? !PLAYS.includes(scene.place ?? "tunnel") || !!placeOf(scene) : awayFromTheGame({ id: scene.id, ...(scene.place ? { place: scene.place } : {}) });
  // (Close, dark glasses would hide half of what a scene is about: they are pushed up, unless he has something on his head.)
  const seen = (d: ReturnType<typeof modelOf>) => {
    const g = d.model.gear["home"];
    return near === "bust" && (g?.["clGlass"] === "shades" || g?.["clGlass"] === "visor") ? { ...d, model: { ...d.model, gear: { ...d.model.gear, home: { ...g, clGlassUp: "1" } } } } : d;
  };
  const list = [mine(me, colors, street, save.seed), ...cast.map((w) => modelOf(w, me, colors, street))].map(seen);
  // (Everybody stands turned to who they talk with: him to the left, they to the right. The one in the middle has both ways.)
  const all = list.map((x) => ({ ...x, near, turn: x.id === "me" ? -TURN : TURN }));
  const every = [...scene.beats, ...(scene.choices ?? []).flatMap((c) => c.then ?? [])].map(said);
  const faces = (id: string) => [...new Set(every.map((b) => showOf(b, saidBy(b, id))).concat((scene.choices ?? []).map((c) => showOf({ t: c.t }, id === "me"))).filter((f): f is Show => !!f))];
  // (And from behind, for the edge of the picture while somebody talks to him.)
  const posed = all.map((x) => ({ ...x, faces: near === "bust" ? [...faces(x.id), "back" as const] : faces(x.id) }));
  const pics = useStills([...posed, ...(near === "bust" ? [] : posed.slice(1).map((x) => ({ ...x, id: x.id + BACK, turn: -TURN })))]);
  return { cast, pics, list };
}
/** Close, only his shoulder at the edge, or everybody: left, middle, right. */
type Spot = "near" | "edge" | "l" | "m" | "r" | "off";
function Body({ w, pic, c, x, quiet, speaking, mood, back, spot }: { w: Someone | null; pic: string | null | undefined; c: string; x?: number; quiet?: boolean; speaking?: boolean; mood?: string | undefined; back?: boolean; /** Where he is in a talk that fills the screen (close.css). */ spot?: Spot | undefined }) {
  const flat = pic === null;
  return (
    <span className="ct-one" data-live={w?.id ?? "me"} data-kid={w?.flat === "kid" || (w?.who && w.who.face.ht < 62) ? "1" : undefined} data-quiet={quiet ? "1" : undefined} data-speaking={speaking ? "1" : undefined} data-back={back ? "1" : undefined} data-spot={spot} style={x === undefined || spot ? undefined : { left: `${x}%` }}>
      {flat ? <Extra w={w ?? { id: "me", name: "", seed: 1, skin: "#8d5524", mate: true, flat: "man" }} c={c} mood={mood} /> : pic ? <img src={pic} alt="" draggable={false} /> : null}
    </span>
  );
}
function Place({ place, colors }: { place: string; colors: Colors }) {
  return useArcade() ? (
    <ArcadePlace place={place} c={colors.c} c2={colors.c2} />
  ) : (
    <div className="cr-stage-bg" aria-hidden>
      <i />
      <i />
      <i />
    </div>
  );
}
/** No scrolling behind it, and Escape or the phone's back does what "not now" does. */
function useHeld() {
  useEffect(() => {
    // (A note still up from the screen before sat on the Skip button.)
    toast.dismiss();
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => void (document.body.style.overflow = was);
  }, []);
}
const Answers = ({ scene, onPick }: { scene: TaleShow; onPick: (id: string) => void }) => (
  <div className="cr-answers">
    {scene.choices!.map((c) => (
      <button key={c.id} type="button" onClick={(e) => (e.stopPropagation(), haptic("medium"), onPick(c.id))}>
        {c.t}
      </button>
    ))}
  </div>
);

function Talk(p: TaleProps) {
  const { scene, save, colors, more, onDone, onLater } = p;
  const { apart } = scene.tale;
  useHeld();
  const quiet = scene.tale.kind === "moment";
  const arcade = useArcade(), set = arcade ? placeOf(scene) : null;
  // (The arcade look: a talk fills the screen, whoever speaks is close.)
  const close = arcade && !quiet;
  const { cast: everyone, pics, list } = useCast(p, close ? "bust" : "body");
  const asks = !!scene.choices?.length;
  // A scene he skipped before starts at its last words, with the choice under them.
  const [at, setAt] = useState(scene.tale.brief && asks ? scene.beats.length - 1 : 0);
  const [pick, setPick] = useState<string | null>(null);
  const answer = scene.choices?.find((c) => c.id === pick);
  // (An answer nothing comes back to: his own choice is the last word.)
  const lines = (answer ? (answer.then ?? []) : scene.beats).map(said);
  // Who is in the picture: not somebody who only speaks in an answer he hasn't given, and where an answer takes him somewhere else, only who speaks there.
  const speaks = (bs: TaleShow["beats"] | undefined) => new Set((bs ?? []).map(said).filter((b) => b.who === "anon").map((b) => b.id));
  const now = speaks(scene.beats), there = speaks(answer?.then), later = new Set((scene.choices ?? []).flatMap((c) => [...speaks(c.then)]));
  const all = everyone.filter((w) => (answer?.away ? there.has(w.id) : now.has(w.id) || there.has(w.id) || !later.has(w.id)));
  const l = lines[Math.min(at, lines.length - 1)];
  const last = at >= lines.length - 1;
  const asking = asks && !pick && last;
  // (Two of them stand with him. A third who speaks takes the second one's place for as long as he does.)
  const third = l?.who === "anon" ? all.slice(2).find((w) => w.id === l.id) : undefined;
  const cast = third ? [all[0]!, third] : all.slice(0, 2);
  // (In the car two sit in front and a third behind them, smaller.)
  const car = set?.key === "car" && cast.length > 1;
  const x = car ? [23, 50] : cast.length > 1 ? [20, 48] : [27];
  const who = l?.who === "anon" ? cast.findIndex((w) => w.id === l.id) : -1;
  // (The closer spots are at a grown person's head: somebody short, or a voice with nobody in the picture, is seen with everybody.)
  const short = who >= 0 && (cast[who]!.flat === "kid" || (cast[who]!.who?.face.ht ?? 99) < 62);
  // (It opens on everybody. With one line and a question there is no time for that: whoever asks is close at once, and the answers clear of him.)
  const wide = quiet || !l || l.who === "narrator" || (short && !close) || (l.who === "anon" && who < 0) || (at === 0 && !pick && !scene.tale.brief && scene.beats.length > 1);
  // (On the phone, or on television: whoever isn't in the room is never in one picture with him. What is told without a voice is told over him, or over the host.)
  const alone = !apart ? null : l?.who === "me" || (l?.who !== "anon" && apart === "call") || !cast[0] ? "right" : "left";
  const cam = alone ?? (wide ? "wide" : l.who === "me" ? "right" : cast.length > 1 && who === 1 ? "mid" : "left");
  // (The one in the middle looks at the other while he speaks, and at him otherwise.)
  const toLeft = who === 0 && cast.length > 1 ? cast[1]!.id : null;
  const turns = Object.fromEntries(list.map((p) => [p.id, p.id === "me" || (p.id === toLeft && !close) ? -TURN : TURN]));
  // (Whoever speaks is live, in the same frame as his picture; the others stay pictures.)
  const live = useLive({ list, pics, turns, near: close ? "bust" : "body", line: quiet || !l ? null : { id: l.who === "me" ? "me" : l.who === "anon" ? (l.id ?? null) : null, t: l.t, mood: l.mood, who: l.who, key: `${pick ?? ""}${at}` }, order: [...lines, ...(scene.choices ?? []).flatMap((c) => (c.then ?? []).map(said))].map((b) => (b.who === "me" ? "me" : (b.id ?? ""))) });
  // Who is where: whoever speaks close, whoever he says it to at the edge, a third one not in the picture.
  const speaker = alone ? (alone === "right" ? "me" : (cast[who] ?? cast[0]!).id) : cam === "wide" ? null : l?.who === "me" ? "me" : (cast[who]?.id ?? null);
  const before = lines.slice(0, at).reverse().find((b) => b.who === "anon" && cast.some((w) => w.id === b.id))?.id;
  const hears = speaker === null || apart ? null : speaker !== "me" ? "me" : (before ?? cast[0]?.id ?? null);
  const spot = (id: string, wide: Spot): Spot | undefined => (!close ? undefined : speaker === null ? wide : id === speaker ? "near" : id === hears ? "edge" : "off");
  const side = speaker === null ? "wide" : speaker === "me" ? "right" : "left";
  const next = () => {
    if (asking) return;
    if (!last) return setAt(at + 1);
    onDone(pick ?? undefined);
  };
  const choose = (id: string) => {
    if (!scene.choices!.find((c) => c.id === id)?.then?.length) return onDone(id);
    setPick(id);
    setAt(0);
  };
  const skip = () => {
    if (p.onSkip) return p.onSkip(pick ?? undefined);
    if (pick) return onDone(pick);
    if (!asks) return onDone();
    if (asking) return onLater();
    setAt(scene.beats.length - 1);
  };
  return (
    <div className="ct" data-alone={scene.id === "before.night" ? "1" : undefined} data-close={close ? "1" : undefined} data-bubbles={arcade} data-kind={scene.tale.kind} data-place={scene.place ?? "tunnel"} data-set={set?.key} data-light={set?.light} data-time={set?.time} onClick={next}>
      <div className="ct-top">
        <span>{scene.title ?? scene.when}</span>
        <button type="button" className="ct-skip" onClick={(e) => (e.stopPropagation(), skip())}>
          {asking && !p.onSkip ? "Later" : "Skip"}
        </button>
      </div>
      <div className="ct-set" data-side={side}>
        <div className="ct-cam" data-cam={cam} data-side={side} data-beat={(at + (pick ? 1 : 0)) % 2} ref={live}>
          {set ? <Set3Art set={set} /> : <Place place={save.player.sport === "nba" && scene.place === "field" ? "gym" : (scene.place ?? "tunnel")} colors={colors} />}
          {cast.map((w, i) => (
            <Body key={w.id} w={w} pic={spot(w.id, "l") === "edge" ? pics[`${w.id}#back`] : posedPic(pics, w.id === toLeft && !close ? w.id + BACK : w.id, showOf(l, !!l && saidBy(l, w.id)))} c={colors.c} x={x[i]!} back={!close && car && i === 1} spot={spot(w.id, i ? "m" : "l")} quiet={l?.who === "me" || (l?.who === "anon" && l.id !== w.id)} speaking={l?.who === "anon" && l.id === w.id} mood={l?.id === w.id ? l.mood : undefined} />
          ))}
          <Body w={null} pic={spot("me", cast.length ? "r" : "m") === "edge" ? pics["me#back"] : posedPic(pics, "me", showOf(l, l?.who === "me"))} c={colors.c} x={cast.length ? 76 : 50} spot={spot("me", cast.length ? "r" : "m")} quiet={l?.who === "anon"} speaking={l?.who === "me"} />
          {set && <i className="ct-light" aria-hidden />}
        </div>
      </div>
      <div className="ct-say" data-who={l?.who} data-side={side} aria-live="polite">
        {l && (
          <div className="ct-bubble" style={tabOf(l)}>
            {l.who !== "narrator" && <b>{l.who === "me" ? save.player.first : l.name}</b>}
            <p>{l.t}</p>
          </div>
        )}
        {asking ? (
          <Answers scene={scene} onPick={choose} />
        ) : (
          <button type="button" className="ct-next" onClick={(e) => (e.stopPropagation(), next())}>
            {last ? (more > 0 ? "Tap for what's next" : "Tap to go on") : "Tap"}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

/** How long a face-off without a choice stands (ms). A tap ends it sooner. */
const HOLD = 7500;
function FaceOff(p: TaleProps) {
  const { scene, save, colors, onDone, onLater } = p;
  useHeld();
  const { cast, pics, list } = useCast(p);
  const [pick, setPick] = useState<string | null>(null);
  const asks = !!scene.choices?.length;
  const answer = scene.choices?.find((c) => c.id === pick);
  const lines = [...scene.beats, ...(answer?.then ?? [])].map(said);
  const theirs = lines.filter((l) => l.who !== "me").at(-1), mine = answer && !answer.then?.some((b) => b.who === "me") ? answer.t : lines.filter((l) => l.who === "me").at(-1)?.t;
  const w = cast[0];
  const last = answer ? (answer.then ?? []).map(said).at(-1) : theirs, mineNow = !!answer && (!last || last.who === "me");
  const live = useLive({ list, pics, line: mineNow ? { id: "me", t: mine ?? "", mood: undefined, key: "mine" } : theirs ? { id: w?.id ?? null, t: theirs.t, mood: theirs.mood ?? "tense", key: `theirs${pick ?? ""}` } : null, order: [w?.id ?? "", "me"] });
  const over = !asks || !!pick;
  useEffect(() => {
    if (!over) return;
    const t = window.setTimeout(() => onDone(pick ?? undefined), pick ? HOLD * 0.6 : HOLD);
    return () => window.clearTimeout(t);
    // (Once: everything else about it stands still.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const arcade = useArcade();
  const side = (me: boolean, body: ReactNode, name: string, t: string | undefined, fc: string) => (
    <section className="ct-face" data-me={me ? "1" : undefined} style={{ "--fc": fc, ...tabOf(me ? { who: "me" } : { who: "anon", id: w?.id, name }) } as React.CSSProperties}>
      {body}
      <div>
        <b>{name}</b>
        {t && <p key={t}>{t}</p>}
      </div>
    </section>
  );
  const them = w?.mate || w?.flat ? colors.c2 : "#4a5262";
  return (
    <div className="ct" data-bubbles={arcade} data-kind="faceoff" ref={live} onClick={() => over && onDone(pick ?? undefined)}>
      <div className="ct-top">
        <span>{scene.title ?? scene.when}</span>
        <button type="button" className="ct-skip" onClick={(e) => (e.stopPropagation(), p.onSkip ? p.onSkip(pick ?? undefined) : over ? onDone(pick ?? undefined) : onLater())}>
          {over || p.onSkip ? "Skip" : "Later"}
        </button>
      </div>
      {side(false, w ? <Body w={w} pic={posedPic(pics, w.id, showOf(theirs, true))} c={colors.c} mood={theirs?.mood} /> : null, theirs?.who === "narrator" ? "" : (w?.name ?? ""), theirs?.t, them)}
      {side(true, <Body w={null} pic={posedPic(pics, "me", showOf(mine ? { t: mine } : null, true))} c={colors.c} />, save.player.first, mine, colors.c)}
      <div className="ct-foot">
        {over ? (
          <div className="ct-time" style={{ "--for": `${pick ? HOLD * 0.6 : HOLD}ms` } as React.CSSProperties}>
            <i />
          </div>
        ) : (
          <Answers scene={scene} onPick={setPick} />
        )}
      </div>
    </div>
  );
}
