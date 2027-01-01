/**
 * Park · the town, as a screen: Coral Street and the basketball part, walked. (lib/park/town.ts says why it is a page in a frame.)
 * Nothing of the town is fetched before this screen is open; Back takes the frame away, and with it everything the town held.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { TOWN_FRAME, TOWN_KEY, TOWN_PAGE, townPage, type CityAsk, type CitySpot } from "@/lib/park/town";
import { useAuth } from "@/lib/auth";
import type { Walking } from "@/lib/park/net/city-friends";
import { friendsOn } from "@/lib/park/net/city-friends-switch";

/** The City with a friend: behind its own switch, off (lib/park/net/city-friends.ts). Nothing of it is fetched while it is. */
const CityFriends = lazy(() => import("@/components/park/city-friends").then((m) => ({ default: m.CityFriends })));

/** Park with friends, come into from the City's gate: the same room and game as from Park. */
/** The wire a game from a gate goes over: fetched with the game, never with the town. */
const withWire = <P extends { makeWire?: unknown }>(load: () => Promise<ComponentType<P>>) =>
  lazy(() =>
    Promise.all([load(), import("@/lib/park/net/city-friends"), import("@/lib/park/net/supabase-wire")]).then(([Game, { testWire }, { supabaseWire }]) => {
      const gameWire = () => testWire(supabaseWire());
      return { default: (p: Omit<P, "makeWire">) => <Game {...(p as P)} makeWire={gameWire} /> };
    }),
  );
const ParkFriends = withWire(() => import("@/components/park/friends").then((m) => m.ParkFriends));
/** And football with a friend, from the Lot's gate: two on two, the two of them on one team. */
const FootFriends = withWire(() => import("@/components/park/foot-friends").then((m) => m.FootFriends));

/** What the town's page reads from this window while the town is open. */
interface Told {
  code: string;
  /** (Only held: the page calls it from its own copy. Without a use here the built app throws it away, and the town cannot start.) */
  start: () => Promise<unknown>;
  failed(why: string): void;
  /** Start over, from the page's "Try again": what has already arrived is in the browser's cache, so only the rest is fetched. */
  retry?: () => void;
  /** From a career: which one, what is next, and how to start it. */
  ask?: CityAsk;
  go?: (game?: boolean, back?: CitySpot) => void;
  /** He can walk: the cover comes off (town-page.ts). */
  walking?: () => void;
  /** While he is in a room with a friend. */
  friends?: Walking;
}

/** The last look at the place a career left, to stand in front while the town is put up again: it never looks like loading. (One small picture, in memory only.) */
let left: { of: string; url: string } | null = null;

export function TownScreen({ onBack, ask, onGo, back = "Back to Park" }: { onBack: () => void; ask?: CityAsk; onGo?: (game?: boolean, back?: CitySpot) => void; back?: string }) {
  /** Where the town's code is; then the frame is shown. (null: still asking. false: it could not be had.) */
  const [told, setTold] = useState<Told | null | false>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  /** How often he has asked to start over: a new frame each time. */
  const [tries, setTries] = useState(0);
  const retry = () => (setTold(null), setTries((n) => n + 1));
  const { isSiteAdmin, isBeta, profile } = useAuth();
  const friends = friendsOn(isSiteAdmin, typeof window === "undefined" ? "" : window.location.search, import.meta.env.DEV, undefined, isBeta);
  const walkWith = useCallback((w: Walking | undefined) => {
    const t = (window as unknown as Record<string, Told | undefined>)[TOWN_KEY];
    if (t && w) t.friends = w;
    else if (t) delete t.friends;
  }, []);
  /** In Park with the friend from the gate (the town is put away meanwhile: a phone holds one or the other), and back from it. */
  const [game, setGame] = useState<{ code: string; make: boolean; gate: "cage" | "lot"; versus?: boolean } | null>(null);
  const [played, setPlayed] = useState<"cage" | "lot" | null>(null);
  const done = () => (setPlayed(game?.gate ?? null), setGame(null), setWithin(false));
  const me = profile?.display_name || profile?.username || "Player";
  const of = ask ? `${ask.sport}:${ask.slot}` : "";
  const [cover] = useState(() => (of && left?.of === of ? left.url : ""));
  const [walks, setWalks] = useState(false);
  /** Before the town is taken away: what he was looking at. */
  const keepLook = () => {
    if (!of) return;
    try {
      const c = frame.current?.contentDocument?.getElementById("c") as HTMLCanvasElement | null;
      const url = c?.toDataURL("image/jpeg", 0.72);
      if (url && url.length > 2000) left = { of, url };
    } catch {
      // (No picture: the plain loading words next time.)
    }
  };
  useEffect(() => {
    let gone = false;
    const hold = window as unknown as Record<string, Told | undefined>;
    void import("@/components/park/town/code").then(
      (m) => {
        if (gone) return;
        const t: Told = { code: m.where, start: m.start, failed: () => !gone && setTold(false), retry, ...(ask ? { ask } : {}), ...(onGo ? { go: (game?: boolean, back?: CitySpot) => (keepLook(), onGo(game, back)) } : {}), walking: () => !gone && setWalks(true) };
        hold[TOWN_KEY] = t;
        setTold(t);
      },
      () => !gone && setTold(false),
    );
    return () => {
      gone = true;
      delete hold[TOWN_KEY];
    };
    // (Read once, as the town opens or he starts over: it is closed before anything here can change.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);
  /** He is in a room or a game of the town's, or somebody talks to him: its own way out sits where the arrow does, so the arrow stands aside. (The page says so: town.ts `within`, tale-talk.ts `told`.) */
  const [within, setWithin] = useState(false);
  const watch = (page: Document | null | undefined) => {
    if (!page) return;
    const root = page.documentElement;
    new MutationObserver(() => setWithin(root.dataset["within"] === "1" || root.dataset["told"] === "1")).observe(root, { attributeFilter: ["data-within", "data-told"] });
  };
  return (
    <>
    {/* (Outside the town's own layer: the room is a page over the page, and lay underneath it, all dark.) */}
    {game && (
      <Suspense fallback={null}>
        {game.gate === "lot" ? <FootFriends two city={game} name={me} onClose={done} /> : <ParkFriends city={game} versus={!!game.versus} name={me} onClose={done} />}
      </Suspense>
    )}
    {/* (Dark from the tap on, as the town's own loading cover is: in a light app it flashed white, then dark.) */}
    <div className={game ? "hidden" : "dark fixed inset-0 z-[60] bg-background text-foreground"}>
      {game ? null : told ? (
        <iframe key={tries} ref={frame} onLoad={(e) => watch(e.currentTarget.contentDocument)} title="The City" name={TOWN_FRAME} src={played === "cage" ? `${TOWN_PAGE}?at=cage` : played === "lot" ? `${TOWN_PAGE}?place=field&at=lot` : townPage(ask)} allow="autoplay; fullscreen" className="absolute inset-0 h-full w-full border-0" />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-sm font-bold">
          <p>{told === false ? "The City didn't load." : "Loading Banner Bay"}</p>
          {told === false && (
            <button type="button" onClick={retry} className="h-11 rounded-xl border border-border bg-background/80 px-6">
              Try again
            </button>
          )}
        </div>
      )}
      {cover && told !== false && (
        <img src={cover} alt="" aria-hidden className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${walks ? "pointer-events-none opacity-0" : "opacity-100"}`} />
      )}
      {friends && told && (
        <Suspense fallback={null}>
          <CityFriends name={me} walk={walkWith} hidden={within || !!game} goIn={setGame} />
        </Suspense>
      )}
      <button
        type="button"
        hidden={within || !!game}
        onClick={() => (keepLook(), onBack())}
        aria-label={back}
        className="absolute left-[calc(env(safe-area-inset-left)+12px)] top-[calc(var(--safe-top,0px)+12px)] grid h-11 w-11 place-items-center rounded-full border border-border bg-background/80 text-foreground"
      >
        ←
      </button>
    </div>
    </>
  );
}
