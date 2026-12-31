/** Career's front door: your careers in each sport, or starting one. Admin only while it's being built (lib/career/access.ts). */
import { newSince, seenAt } from "@/lib/back-after";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Ellipsis, Plus, Trash2 } from "lucide-react";
import type { CareerSave, CareerSport } from "@/lib/career/contract";
import { CAREER_SPORTS } from "@/lib/career/contract";
import { SLOTS, type Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { deleteCareer, listCareers, spotFor, type CareerCard } from "@/lib/career/store";
import { forgetCopy, takeDown } from "./admin-link";
import { askConfirm } from "@/components/confirm-host";
import { SportRail } from "@/components/rebuild/app/frame";
import { Sheet } from "@/components/rebuild/app/sheet";
import { SPORTS, type SportKey } from "@/lib/rebuild/app";
import { teamVars } from "./bits";
import { beforeBeats, beforeOn, lastBefore } from "@/lib/career/before";
import { CreatePlayer } from "./create";
import { ShortCreate, shortMake } from "./short-create";
import { OpenCreate, writeDraft } from "./open-create";
import { ArcadePlace, useArcade } from "./arcade-place";
import { useAuth } from "@/lib/auth";
import { Figure, passOn } from "./figure";
import { endingOn } from "@/lib/career/ending";
import { CareerIntro, startIntro } from "./intro";
import { PLAIN_LOOK } from "./look-editor";
import { keepNew, slotParam } from "./use-career";

/** Whoever stands in the light before you've made anyone. */
const NOBODY = { id: "me-nobody", last: "You", num: "1", body: { ht: 77, wt: 212, arm: 82, hand: "right" as const }, look: { ...PLAIN_LOOK, skin: "#8f5f40", hair: { style: "twists", color: "#15110f" }, beard: { style: "circle", color: "#15110f" } }, gear: {} };
const GOLD = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
const LAST = "bb-career-sport";
export function CareerTab() {
  const navigate = useNavigate();
  const [sport, setSport] = useState<CareerSport>(() => {
    try {
      return localStorage.getItem(LAST) === "nba" ? "nba" : "nfl";
    } catch {
      return "nfl";
    }
  });
  const arcade = useArcade();
  const { user } = useAuth();
  // Copies of deleted careers that couldn't come down then.
  useEffect(() => {
    const go = () => void takeDown().catch(() => undefined);
    if (user) go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [user]);
  const [cards, setCards] = useState<(CareerCard | null)[] | null>(null);
  const [kit, setKit] = useState<Kit | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [making, setMaking] = useState<number | null>(null);
  const [menu, setMenu] = useState<CareerCard | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let gone = false;
    setCards(null);
    setKit(undefined);
    void listCareers(sport).then((c) => !gone && setCards(c));
    setFailed(false);
    void loadKit(sport).then((k) => !gone && setKit(k), () => !gone && (setFailed(true), setKit(null)));
    return () => void (gone = true);
  }, [sport, n]);
  useEffect(() => void startIntro(), []);
  const open = (slot: number) => void navigate({ to: "/rebuild/$slot", params: { slot: slotParam(sport, slot) }, search: { tab: "hub" } });
  /** Keeps a new player. The spots are read again first, so he never lands on somebody kept since this page opened. */
  const starting = useRef(false);
  const startHim = async (k: Kit, made: CareerSave) => {
    // (The man retired before him, if this phone has one: he hears of him, the first time at once.)
    const last = beforeOn() ? lastBefore(made.sport) : null;
    const s = last ? beforeBeats({ ...made, before: last }, { stage: k.world.now(made.world, made.player).stage, when: k.world.now(made.world, made.player).when, team: null }) : made;
    if (starting.current) return;
    starting.current = true;
    try {
      let slot = -1;
      // (Another tab can take the spot between the look and the write: then the next empty one.)
      for (let tries = 0; tries < 3; tries++) {
        slot = spotFor(await listCareers(s.sport), s.slot);
        if (slot < 0) return void toast.error("All three spots are full. Delete a career first, then start him.");
        if (await keepNew(k, { ...s, slot })) break;
        slot = -1;
      }
      if (slot < 0) return void toast.error("Couldn't save your player. Try again.");
      writeDraft(s.sport, null);
      setMaking(null);
      setN((x) => x + 1);
      open(slot);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save your player.");
    } finally {
      starting.current = false;
    }
  };
  const pick = (k: SportKey) => {
    setSport(k as CareerSport);
    try {
      localStorage.setItem(LAST, k);
    } catch {
      /* private mode */
    }
  };
  const mine = (cards ?? []).filter((c): c is CareerCard => !!c);
  // The open builder is part of the new look; with that off, making a player is what it was.
  const Make = arcade ? (shortMake() ? ShortCreate : OpenCreate) : CreatePlayer;
  const free = (cards ?? []).findIndex((c) => !c);
  const start = kit === undefined ? "Loading" : failed ? "Didn't load. Try again" : kit === null ? "Not ready yet" : mine.length ? "New career" : "Create your player";
  return (
    <div className="cr-front">
      <SportRail sport={sport} keys={CAREER_SPORTS as SportKey[]} teams={() => undefined} onPick={pick} />
      {cards && !mine.length && (
        <div className="cr-front-hero" data-arcade={arcade}>
          {arcade ? <ArcadePlace place="rays" c={GOLD.c} c2={GOLD.c2} /> : <span className="cr-beam" aria-hidden />}
          {/* New look: while he's being made this man steps off, so the builder takes him on instead of starting a second 3D view (2.5 to 9 s on a slow phone). */}
          {arcade && making !== null && kit ? <div className="cr-figure cr-front-fig" aria-hidden /> : <Figure player={{ ...NOBODY, sport }} colors={GOLD} className="cr-front-fig" />}
          <div className="cr-front-words">
            <h1>
              One player.
              <br />A whole career.
            </h1>
            <p>Senior year of high school to the Hall of Fame. Build him, earn a draft spot, and see how far he goes.</p>
          </div>
        </div>
      )}
      {mine.length > 0 && <h1 className="sr-only">{SPORTS[sport].name} careers</h1>}
      <div className="mt-4 grid gap-3">
        {!cards && <div className="cr-card animate-pulse" />}
        {mine.map((c) => (
          <div key={c.slot} className="cr-card" style={teamVars({ c: c.c, c2: c.c2 })}>
            <button type="button" onClick={() => open(c.slot)} aria-label={`Open ${c.name}`}>
              <span className="cr-card-num" aria-hidden>
                {c.num}
              </span>
              <span className="cr-card-ovr">
                <b>{c.ovr}</b> {c.pos}
              </span>
              <span className="cr-card-name">{c.name}</span>
              <span className="cr-card-when">
                {/* (A retired player's card could say "Retired" twice, and never said Hall of Fame in the new look.) */}
                {endingOn() && c.team === "Retired" && c.when.endsWith("Retired") ? c.when : `${c.team}, ${c.when}`}
                {c.line && !arcade ? `, ${c.line}` : ""}
                {arcade && endingOn() && c.line.includes("Hall of Fame") ? ", Hall of Famer" : ""}
              </span>
            </button>
            {(arcade ? newSince(c, seenAt(`${sport}:${c.slot}`)) : c.waiting) > 0 && <i className="cr-card-new">{arcade ? newSince(c, seenAt(`${sport}:${c.slot}`)) : c.waiting} new</i>}
            <button type="button" aria-label={`More for ${c.name}`} onClick={() => setMenu(c)} className="rx-round rx-save-more">
              <Ellipsis className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      {cards && free >= 0 && (
        <button type="button" disabled={!kit && !failed} onClick={() => (failed ? setN((x) => x + 1) : (arcade && !mine.length && passOn(), setMaking(free)))} className={`${mine.length ? "rx-alt" : "rx-cta"} mt-3`}>
          {kit && <Plus className="h-5 w-5" aria-hidden />}
          {start}
        </button>
      )}
      <p className="mt-3 text-center text-[12px] text-muted-foreground">{cards && (free < 0 ? "All three spots are full. Delete one to start another." : `${SLOTS - mine.length} of ${SLOTS} save spots free. Saved on this phone.`)}{cards && user && arcade && " A copy of your build goes to the site admin."}</p>
      <CareerIntro />
      {making !== null && kit && (
        <Make
          kit={kit}
          sport={sport}
          slot={making}
          onBack={() => setMaking(null)}
          onDone={(s) => void startHim(kit, s)}
        />
      )}
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <div className="grid gap-2.5">
            <button type="button" onClick={() => open(menu.slot)} className="rx-cta">
              Continue
            </button>
            <button
              type="button"
              className="rx-alt !text-destructive"
              onClick={async () => {
                const c = menu;
                setMenu(null);
                if (await askConfirm({ title: `Delete ${c.name}?`, description: "His whole career goes with him. This can't be undone.", confirmLabel: "Delete", destructive: true })) await forgetCopy(sport, c.slot).then(() => deleteCareer(sport, c.slot)).then(() => (setN((x) => x + 1), void takeDown().catch(() => undefined)));
              }}
            >
              <Trash2 className="h-[1.1rem] w-[1.1rem]" aria-hidden />
              Delete this career
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
